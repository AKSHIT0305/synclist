import Dexie, { type EntityTable } from 'dexie';

import type { Priority, Repeat, TaskFields } from '@/features/tasks/model';

/**
 * Local, offline-first copy of the server tables (IndexedDB via Dexie). Column names match the
 * server so the Phase 4 sync engine can move rows across unchanged. The UI only reads from here.
 *
 * One database per signed-in user (`synclist-<userId>`), so signing in as someone else on the
 * same device never mixes data.
 */

export type LocalList = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  owner_id: string;
  is_inbox: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  /** Sidebar order. Local only for now: the server has no list order yet. */
  sort_key: string;
  /** True until the server has the list (Phase 4 clears it after the insert succeeds). */
  unsent?: boolean;
};

export type LocalTask = TaskFields & {
  done_by: string | null;
  created_by: string | null;
  updated_at: string;
  priority: Priority;
  repeat: Repeat | null;
};

export type LocalNote = {
  task_id: string;
  list_id: string;
  /** Plain text in the app; converted to the server's rich-text JSON when it syncs. */
  text: string;
  updated_at: string;
  deleted_at: string | null;
};

export type LocalStep = {
  id: string;
  task_id: string;
  list_id: string;
  title: string;
  is_done: boolean;
  position: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SyncedTable = 'lists' | 'tasks' | 'task_notes' | 'task_steps';

/** A pending write for the server. Several local edits to one row are merged into one entry. */
export type OutboxEntry = {
  seq?: number;
  table: SyncedTable;
  op: 'insert' | 'update';
  row_id: string;
  /** Only columns the server lets clients write (see 0006_rls.sql and 0008_tasks_v2.sql). */
  values: Record<string, unknown>;
  queued_at: string;
};

export type Pref = { key: string; value: unknown };

export class SyncListDb extends Dexie {
  lists!: EntityTable<LocalList, 'id'>;
  tasks!: EntityTable<LocalTask, 'id'>;
  task_notes!: EntityTable<LocalNote, 'task_id'>;
  task_steps!: EntityTable<LocalStep, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  prefs!: EntityTable<Pref, 'key'>;

  constructor(name: string) {
    super(name);
    // Booleans can't be IndexedDB keys, so done/open filtering happens in memory (lists are small).
    this.version(1).stores({
      lists: 'id, owner_id, sort_key',
      tasks: 'id, list_id, updated_at',
      task_notes: 'task_id, list_id',
      task_steps: 'id, task_id, list_id',
      outbox: '++seq, [table+row_id]',
      prefs: 'key',
    });
  }
}

export const dbNameFor = (userId: string) => `synclist-${userId}`;
