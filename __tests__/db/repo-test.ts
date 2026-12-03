import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { noteDocFromText, noteTextFromDoc } from '@/db/notes';
import { createRepo, type Repo } from '@/db/repo';
import { SyncListDb } from '@/db/schema';
import { dueDateOf, makeDue } from '@/features/tasks/dates';

const USER = 'u-me';
let db: SyncListDb;
let repo: Repo;
let clock: Date;
let seq: number;

beforeEach(async () => {
  db = new SyncListDb(`test-${Math.random()}`);
  clock = new Date(2026, 11, 1, 10, 0); // Tue 1 Dec 2026, 10:00
  seq = 0;
  repo = createRepo({ db, userId: USER, now: () => clock, newId: () => `id${++seq}` });
});

afterEach(async () => {
  await db.delete();
});

const outbox = () => db.outbox.toArray();

describe('lists', () => {
  it('creates one local Inbox that is never queued for the server', async () => {
    const a = await repo.ensureInbox();
    const b = await repo.ensureInbox();
    expect(a).toBe(b);
    expect((await db.lists.get(a))?.is_inbox).toBe(true);
    expect(await outbox()).toEqual([]);
  });

  it('queues a new list with only the columns clients may insert', async () => {
    const id = await repo.createList({ name: '  Groceries  ' });
    const [entry] = await outbox();
    expect(entry).toMatchObject({ table: 'lists', op: 'insert', row_id: id });
    expect(Object.keys(entry!.values).sort()).toEqual(['color', 'emoji', 'id', 'name', 'owner_id']);
    expect(entry!.values.name).toBe('Groceries');
  });

  it('refuses to delete the Inbox', async () => {
    const inbox = await repo.ensureInbox();
    expect(await repo.deleteList(inbox)).toBe(false);
    expect((await db.lists.get(inbox))?.deleted_at).toBeNull();
  });

  it('drops an unsent list from the outbox when it is deleted, and re-queues it on undo', async () => {
    const id = await repo.createList({ name: 'Trip' });
    await repo.deleteList(id);
    expect(await outbox()).toEqual([]);
    await repo.restoreList(id);
    expect(await outbox()).toMatchObject([{ table: 'lists', op: 'insert', row_id: id }]);
  });
});

describe('tasks', () => {
  it('adds new tasks to the top of their list and merges later edits into the pending insert', async () => {
    const list = await repo.createList({ name: 'Home' });
    const first = await repo.addTask({ list_id: list, title: 'First' });
    const second = await repo.addTask({ list_id: list, title: 'Second' });
    const [a, b] = [await db.tasks.get(first), await db.tasks.get(second)];
    expect(b!.position < a!.position).toBe(true);

    await repo.updateTask(first, { title: 'First, renamed', priority: 'high' });
    const entries = (await outbox()).filter((e) => e.row_id === first);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      op: 'insert',
      values: { title: 'First, renamed', priority: 'high' },
    });
  });

  it('never queues server-owned columns', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({ list_id: list, title: 'Milk' });
    const [entry] = (await outbox()).filter((e) => e.row_id === id);
    for (const col of ['created_by', 'created_at', 'updated_at', 'done_by', 'version']) {
      expect(entry!.values).not.toHaveProperty(col);
    }
  });

  it('drops the repeat when the due date is cleared', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({
      list_id: list,
      title: 'Gym',
      ...makeDue('2026-12-01'),
      repeat: 'daily',
    });
    await repo.updateTask(id, { due_at: null, due_has_time: false });
    expect((await db.tasks.get(id))?.repeat).toBeNull();
  });

  it('completing a repeating task creates the next occurrence with fresh steps and a copied note', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({
      list_id: list,
      title: 'Stand-up',
      ...makeDue('2026-12-01', '09:30'),
      repeat: 'weekdays',
    });
    const step = await repo.addStep(id, 'Share blockers');
    await repo.updateStep(step, { is_done: true });
    await repo.setNote(id, 'Agenda in the doc');

    const result = await repo.setDone(id, true);
    const done = await db.tasks.get(id);
    const next = await db.tasks.get(result.nextId!);
    expect(done).toMatchObject({ is_done: true, done_by: USER, repeat: null });
    expect(next).toMatchObject({ is_done: false, repeat: 'weekdays', due_has_time: true });
    expect(dueDateOf(next!)).toBe('2026-12-02');
    const nextSteps = await db.task_steps.where('task_id').equals(result.nextId!).toArray();
    expect(nextSteps.map((s) => [s.title, s.is_done])).toEqual([['Share blockers', false]]);
    expect((await db.task_notes.get(result.nextId!))?.text).toBe('Agenda in the doc');

    await repo.undoComplete(result);
    expect(await db.tasks.get(result.nextId!)).toBeUndefined();
    expect(await db.task_steps.where('task_id').equals(result.nextId!).count()).toBe(0);
    expect(await db.tasks.get(id)).toMatchObject({
      is_done: false,
      repeat: 'weekdays',
      done_at: null,
    });
  });

  it('moves a task with its steps and note to the top of another list', async () => {
    const a = await repo.createList({ name: 'A' });
    const b = await repo.createList({ name: 'B' });
    await repo.addTask({ list_id: b, title: 'Already in B' });
    const id = await repo.addTask({ list_id: a, title: 'Mover' });
    await repo.addStep(id, 'step');
    await repo.setNote(id, 'note');
    await repo.moveTask(id, b);
    const moved = await db.tasks.get(id);
    expect(moved?.list_id).toBe(b);
    const inB = (await db.tasks.where('list_id').equals(b).toArray()).sort((x, y) =>
      x.position < y.position ? -1 : 1,
    );
    expect(inB[0]?.id).toBe(id);
    expect((await db.task_steps.where('task_id').equals(id).first())?.list_id).toBe(b);
    expect((await db.task_notes.get(id))?.list_id).toBe(b);
  });

  it('soft-deletes and restores tasks', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({ list_id: list, title: 'Oops' });
    await repo.deleteTask(id);
    expect((await db.tasks.get(id))?.deleted_at).not.toBeNull();
    await repo.restoreTask(id);
    expect((await db.tasks.get(id))?.deleted_at).toBeNull();
  });

  it('rejects empty titles', async () => {
    const list = await repo.ensureInbox();
    await expect(repo.addTask({ list_id: list, title: '   ' })).rejects.toThrow();
  });
});

describe('steps and notes', () => {
  it('removes an unsent step entirely when it is deleted', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({ list_id: list, title: 'Pack' });
    const step = await repo.addStep(id, 'Charger');
    await repo.deleteStep(step);
    expect(await db.task_steps.get(step)).toBeUndefined();
    expect((await outbox()).some((e) => e.row_id === step)).toBe(false);
  });

  it('queues notes as the server rich-text document', async () => {
    const list = await repo.ensureInbox();
    const id = await repo.addTask({ list_id: list, title: 'Call' });
    await repo.setNote(id, 'line one\nline two');
    const entry = (await outbox()).find((e) => e.table === 'task_notes');
    expect(entry?.values.content).toEqual(noteDocFromText('line one\nline two'));
    expect(noteTextFromDoc(entry?.values.content)).toBe('line one\nline two');
  });
});
