# src/db

Local, offline-first storage (IndexedDB via Dexie), arriving in **Phase 2**:

- a schema that mirrors the server tables (`lists`, `list_members`, `tasks`, `task_notes`, `profiles`)
- an `outbox` store of pending writes
- a repository layer that the UI reads from (the UI never reads Supabase directly)
