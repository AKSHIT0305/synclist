# src/db

Local, offline-first storage (IndexedDB via Dexie). The UI reads and writes only through this folder, never Supabase directly.

| File             | What it does                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema.ts`      | Tables mirroring the server (`lists`, `tasks`, `task_notes`, `task_steps`) plus `outbox` and `prefs`. One database per user: `synclist-<userId>`. |
| `repo.ts`        | Every write. Each call updates local rows and queues the server write in `outbox`, in one transaction.                                            |
| `hooks.ts`       | Live reads (`useLists`, `useTasks`, `useTask`, `useSteps`, `useNote`) that update across windows.                                                 |
| `DbProvider.tsx` | Opens the signed-in user's database and makes sure their Inbox exists.                                                                            |
| `notes.ts`       | Plain-text notes ⇄ the server's rich-text JSON.                                                                                                   |

## Outbox rules (for the Phase 4 sync engine)

- One entry per row: later edits merge into the pending entry, and an `insert` stays an `insert`.
- `values` holds only the columns clients may write (`WRITABLE` in `repo.ts`, from `0006_rls.sql` and `0008_tasks_v2.sql`).
- Rows deleted before they were ever sent are dropped instead of being sent as deletes.
- The local Inbox is never queued. The server creates each user's Inbox. On the first sync, adopt the server Inbox id and move the local Inbox's tasks onto it.
- `lists.unsent` is true until the server confirms the insert.
