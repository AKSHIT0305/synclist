import { dueDateOf, dueTimeOf, makeDue, nextDue, toIsoDate } from '@/features/tasks/dates';
import type { Priority, Repeat } from '@/features/tasks/model';
import { byPosition, keyAtEnd, keyAtStart } from '@/features/tasks/ordering';

import { noteDocFromText, NOTE_MAX_CHARS } from './notes';
import type {
  LocalList,
  LocalStep,
  LocalTask,
  OutboxEntry,
  SyncedTable,
  SyncListDb,
} from './schema';

/**
 * The only way the app changes data. Each call updates the local tables and queues the matching
 * server write in the outbox, in one transaction. Phase 4's sync engine drains the outbox.
 */

// Columns clients may write, per table and operation (0006_rls.sql + 0008_tasks_v2.sql).
const WRITABLE: Record<SyncedTable, { insert: readonly string[]; update: readonly string[] }> = {
  lists: {
    insert: ['id', 'name', 'emoji', 'color', 'owner_id'],
    update: ['name', 'emoji', 'color', 'deleted_at'],
  },
  tasks: {
    insert: [
      'id',
      'list_id',
      'title',
      'is_done',
      'done_at',
      'position',
      'due_at',
      'due_has_time',
      'repeat',
      'priority',
      'deleted_at',
    ],
    update: [
      'list_id',
      'title',
      'is_done',
      'done_at',
      'position',
      'due_at',
      'due_has_time',
      'repeat',
      'priority',
      'deleted_at',
    ],
  },
  task_notes: {
    insert: ['task_id', 'list_id', 'content', 'deleted_at'],
    update: ['content', 'deleted_at'],
  },
  task_steps: {
    insert: ['id', 'task_id', 'list_id', 'title', 'is_done', 'position', 'deleted_at'],
    update: ['title', 'is_done', 'position', 'deleted_at'],
  },
};

const pick = (values: Record<string, unknown>, keys: readonly string[]) =>
  Object.fromEntries(Object.entries(values).filter(([k]) => keys.includes(k)));

export const LIST_COLORS = [
  '#FF6A13',
  '#84CC16',
  '#2E7CF6',
  '#7C5CFF',
  '#FF3D6E',
  '#14B8A6',
  '#F5B400',
  '#5B5B66',
];

export type NewTask = {
  list_id: string;
  title: string;
  due_at?: string | null;
  due_has_time?: boolean;
  repeat?: Repeat | null;
  priority?: Priority;
};

export type TaskPatch = Partial<
  Pick<LocalTask, 'title' | 'due_at' | 'due_has_time' | 'repeat' | 'priority' | 'position'>
>;

export type CompleteResult = { previous: LocalTask; nextId: string | null };

export type RepoDeps = {
  db: SyncListDb;
  userId: string;
  now?: () => Date;
  newId?: () => string;
};

export function createRepo({
  db,
  userId,
  now = () => new Date(),
  newId = () => crypto.randomUUID(),
}: RepoDeps) {
  const stamp = () => now().toISOString();

  async function queue(
    table: SyncedTable,
    op: 'insert' | 'update',
    rowId: string,
    values: Record<string, unknown>,
  ) {
    const existing = await db.outbox.where('[table+row_id]').equals([table, rowId]).first();
    const keys = WRITABLE[table][existing?.op ?? op];
    const clean = pick(values, keys);
    if (existing?.seq !== undefined) {
      await db.outbox.update(existing.seq, {
        values: { ...existing.values, ...clean },
        queued_at: stamp(),
      });
    } else {
      const entry: OutboxEntry = { table, op, row_id: rowId, values: clean, queued_at: stamp() };
      await db.outbox.add(entry);
    }
  }

  /** A row that never reached the server can simply disappear; otherwise it is soft-deleted. */
  async function dropPendingInsert(table: SyncedTable, rowId: string): Promise<boolean> {
    const pending = await db.outbox.where('[table+row_id]').equals([table, rowId]).first();
    if (pending?.op !== 'insert' || pending.seq === undefined) return false;
    await db.outbox.delete(pending.seq);
    return true;
  }

  async function liveTask(id: string): Promise<LocalTask> {
    const t = await db.tasks.get(id);
    if (!t || t.deleted_at) throw new Error(`Task ${id} not found`);
    return t;
  }

  async function openPositions(listId: string): Promise<string[]> {
    const tasks = await db.tasks.where('list_id').equals(listId).toArray();
    return tasks
      .filter((t) => !t.is_done && !t.deleted_at)
      .sort(byPosition)
      .map((t) => t.position);
  }

  async function insertTask(row: LocalTask) {
    await db.tasks.add(row);
    await queue('tasks', 'insert', row.id, row);
  }

  async function patchTask(id: string, patch: Partial<LocalTask>) {
    await db.tasks.update(id, { ...patch, updated_at: stamp() });
    await queue('tasks', 'update', id, patch);
  }

  const tx = <T>(fn: () => Promise<T>) =>
    db.transaction('rw', [db.lists, db.tasks, db.task_notes, db.task_steps, db.outbox], fn);

  return {
    /**
     * The server creates each user's Inbox (0008). Before the first sync, a local Inbox stands in
     * for it; it is never queued, and Phase 4 adopts the server's Inbox id when it arrives.
     */
    ensureInbox: () =>
      tx(async () => {
        const lists = await db.lists.where('owner_id').equals(userId).toArray();
        const inbox = lists.find((l) => l.is_inbox && !l.deleted_at);
        if (inbox) return inbox.id;
        const id = newId();
        const keys = (await db.lists.orderBy('sort_key').keys()) as string[];
        await db.lists.add({
          id,
          name: 'Inbox',
          emoji: '📥',
          color: '#5B5B66',
          owner_id: userId,
          is_inbox: true,
          created_at: stamp(),
          updated_at: stamp(),
          deleted_at: null,
          sort_key: keyAtStart(keys),
        });
        return id;
      }),

    createList: (input: { name: string; color?: string }) =>
      tx(async () => {
        const id = newId();
        const all = await db.lists.toArray();
        const keys = all.map((l) => l.sort_key).sort();
        const used = new Set(all.filter((l) => !l.deleted_at).map((l) => l.color));
        const row: LocalList = {
          id,
          name: input.name.trim().slice(0, 80) || 'New list',
          emoji: '📝',
          color: input.color ?? LIST_COLORS.find((c) => !used.has(c)) ?? LIST_COLORS[0]!,
          owner_id: userId,
          is_inbox: false,
          created_at: stamp(),
          updated_at: stamp(),
          deleted_at: null,
          sort_key: keyAtEnd(keys),
          unsent: true,
        };
        await db.lists.add(row);
        await queue('lists', 'insert', id, row);
        return id;
      }),

    updateList: (id: string, patch: Partial<Pick<LocalList, 'name' | 'color' | 'emoji'>>) =>
      tx(async () => {
        const clean = {
          ...patch,
          ...(patch.name !== undefined
            ? { name: patch.name.trim().slice(0, 80) || 'Untitled' }
            : {}),
        };
        await db.lists.update(id, { ...clean, updated_at: stamp() });
        const list = await db.lists.get(id);
        if (list && !list.is_inbox) await queue('lists', 'update', id, clean);
      }),

    reorderList: (id: string, sortKey: string) => db.lists.update(id, { sort_key: sortKey }),

    /** Soft-deletes a list. The Inbox can't be deleted. Returns false if refused. */
    deleteList: (id: string) =>
      tx(async () => {
        const list = await db.lists.get(id);
        if (!list || list.is_inbox) return false;
        const deleted_at = stamp();
        await db.lists.update(id, { deleted_at, updated_at: deleted_at });
        // The server can't create a list that is already deleted, so an unsent list just isn't sent.
        if (list.unsent) await dropPendingInsert('lists', id);
        else await queue('lists', 'update', id, { deleted_at });
        return true;
      }),

    restoreList: (id: string) =>
      tx(async () => {
        await db.lists.update(id, { deleted_at: null, updated_at: stamp() });
        const list = await db.lists.get(id);
        if (list?.unsent) await queue('lists', 'insert', id, list);
        else await queue('lists', 'update', id, { deleted_at: null });
      }),

    /** New tasks go to the top of their list. */
    addTask: (input: NewTask) =>
      tx(async () => {
        const id = newId();
        const title = input.title.trim().slice(0, 500);
        if (!title) throw new Error('A task needs a title');
        await insertTask({
          id,
          list_id: input.list_id,
          title,
          is_done: false,
          done_at: null,
          done_by: null,
          position: keyAtStart(await openPositions(input.list_id)),
          due_at: input.due_at ?? null,
          due_has_time: input.due_has_time ?? false,
          repeat: input.due_at ? (input.repeat ?? null) : null,
          priority: input.priority ?? 'none',
          created_by: userId,
          created_at: stamp(),
          updated_at: stamp(),
          deleted_at: null,
        });
        return id;
      }),

    updateTask: (id: string, patch: TaskPatch) =>
      tx(async () => {
        const t = await liveTask(id);
        const next = { ...patch };
        if (next.title !== undefined) {
          next.title = next.title.trim().slice(0, 500);
          if (!next.title) delete next.title;
        }
        // A repeat needs a date (server check tasks_repeat_needs_due).
        const due = next.due_at !== undefined ? next.due_at : t.due_at;
        if (!due) next.repeat = null;
        await patchTask(id, next);
      }),

    /**
     * Ticks or unticks a task. Ticking a repeating task also creates its next occurrence (with
     * fresh steps) and clears the repeat from the finished one. `previous` is for undo.
     */
    setDone: (id: string, done: boolean): Promise<CompleteResult> =>
      tx(async () => {
        const t = await liveTask(id);
        const previous = { ...t };
        if (!done) {
          await patchTask(id, { is_done: false, done_at: null, done_by: null });
          return { previous, nextId: null };
        }
        let nextId: string | null = null;
        if (t.repeat) {
          nextId = newId();
          const date = nextDue(dueDateOf(t), t.repeat, toIsoDate(now()));
          await insertTask({
            ...t,
            id: nextId,
            ...makeDue(date, dueTimeOf(t)),
            is_done: false,
            done_at: null,
            done_by: null,
            position: keyAtStart(await openPositions(t.list_id)),
            created_by: userId,
            created_at: stamp(),
            updated_at: stamp(),
          });
          const steps = await db.task_steps.where('task_id').equals(id).toArray();
          for (const s of steps.filter((x) => !x.deleted_at)) {
            const step: LocalStep = {
              ...s,
              id: newId(),
              task_id: nextId,
              is_done: false,
              created_at: stamp(),
              updated_at: stamp(),
            };
            await db.task_steps.add(step);
            await queue('task_steps', 'insert', step.id, step);
          }
          const note = await db.task_notes.get(id);
          if (note && !note.deleted_at && note.text) {
            await db.task_notes.add({ ...note, task_id: nextId, updated_at: stamp() });
            await queue('task_notes', 'insert', nextId, {
              task_id: nextId,
              list_id: note.list_id,
              content: noteDocFromText(note.text),
            });
          }
        }
        await patchTask(id, {
          is_done: true,
          done_at: stamp(),
          done_by: userId,
          ...(t.repeat ? { repeat: null } : {}),
        });
        return { previous, nextId };
      }),

    /** Reverses setDone(true): restores the task and removes the occurrence it created. */
    undoComplete: ({ previous, nextId }: CompleteResult) =>
      tx(async () => {
        await patchTask(previous.id, {
          is_done: previous.is_done,
          done_at: previous.done_at,
          done_by: previous.done_by,
          repeat: previous.repeat,
        });
        if (!nextId) return;
        const steps = await db.task_steps.where('task_id').equals(nextId).toArray();
        for (const s of steps) {
          if (await dropPendingInsert('task_steps', s.id)) await db.task_steps.delete(s.id);
        }
        if (await dropPendingInsert('task_notes', nextId)) await db.task_notes.delete(nextId);
        if (await dropPendingInsert('tasks', nextId)) await db.tasks.delete(nextId);
        else await patchTask(nextId, { deleted_at: stamp() });
      }),

    /** Moves a task to the top of another list; its note and steps follow (as on the server). */
    moveTask: (id: string, toListId: string) =>
      tx(async () => {
        const t = await liveTask(id);
        if (t.list_id === toListId) return;
        await patchTask(id, {
          list_id: toListId,
          position: keyAtStart(await openPositions(toListId)),
        });
        await db.task_steps.where('task_id').equals(id).modify({ list_id: toListId });
        await db.task_notes.where('task_id').equals(id).modify({ list_id: toListId });
      }),

    deleteTask: (id: string) => tx(() => patchTask(id, { deleted_at: stamp() })),
    restoreTask: (id: string) => tx(() => patchTask(id, { deleted_at: null })),

    addStep: (taskId: string, title: string) =>
      tx(async () => {
        const t = await liveTask(taskId);
        const clean = title.trim().slice(0, 200);
        if (!clean) throw new Error('A step needs a title');
        const steps = (await db.task_steps.where('task_id').equals(taskId).toArray()).filter(
          (s) => !s.deleted_at,
        );
        if (steps.length >= 100) throw new Error('A task can have at most 100 steps');
        const step: LocalStep = {
          id: newId(),
          task_id: taskId,
          list_id: t.list_id,
          title: clean,
          is_done: false,
          position: keyAtEnd(steps.map((s) => s.position).sort()),
          created_at: stamp(),
          updated_at: stamp(),
          deleted_at: null,
        };
        await db.task_steps.add(step);
        await queue('task_steps', 'insert', step.id, step);
        return step.id;
      }),

    updateStep: (id: string, patch: Partial<Pick<LocalStep, 'title' | 'is_done' | 'position'>>) =>
      tx(async () => {
        const next = { ...patch };
        if (next.title !== undefined) next.title = next.title.trim().slice(0, 200);
        if (next.title === '') delete next.title;
        await db.task_steps.update(id, { ...next, updated_at: stamp() });
        await queue('task_steps', 'update', id, next);
      }),

    deleteStep: (id: string) =>
      tx(async () => {
        if (await dropPendingInsert('task_steps', id)) return db.task_steps.delete(id);
        const deleted_at = stamp();
        await db.task_steps.update(id, { deleted_at, updated_at: deleted_at });
        await queue('task_steps', 'update', id, { deleted_at });
      }),

    setNote: (taskId: string, text: string) =>
      tx(async () => {
        const t = await liveTask(taskId);
        const clean = text.slice(0, NOTE_MAX_CHARS);
        const existing = await db.task_notes.get(taskId);
        await db.task_notes.put({
          task_id: taskId,
          list_id: t.list_id,
          text: clean,
          updated_at: stamp(),
          deleted_at: null,
        });
        await queue('task_notes', existing ? 'update' : 'insert', taskId, {
          task_id: taskId,
          list_id: t.list_id,
          content: noteDocFromText(clean),
          deleted_at: null,
        });
      }),
  };
}

export type Repo = ReturnType<typeof createRepo>;
