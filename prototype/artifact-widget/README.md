# SyncList widget prototype (Claude Artifact)

A working prototype of the SyncList desktop widget, built as a [Claude Artifact](https://claude.ai) so we can try the design, themes and interactions before building them in the Tauri app. It is **not part of the app build**: Vite, ESLint and the tests ignore this folder.

- **Live version:** <https://claude.ai/artifact/MpHRMY4JgcfE3Md5zH2WEy> (private; ask Krishna to share it with you)
- **Source:** `index.html` here is the exact file that is published. Edit it, then republish it to the same artifact so the link stays the same.

## What it does

- Task manager views: Inbox, Today (with Overdue and "Finished today"), Upcoming (by day), Anytime (by list), Logbook, custom lists with colours, search.
- Tasks: due date, reminder time, repeat (daily, weekdays, weekly, monthly), priority, steps (subtasks) with progress, notes, undo after complete or delete.
- Quick add understands `tomorrow`, `fri 5pm`, `12 dec`, `next week`, `in 3 days`, `daily`, `every weekday`, `!1`–`!3` and `#list`.
- Drag to reorder inside a list (on touch screens, **press and hold** a task to pick it up; dragging to the top or bottom edge auto-scrolls), swipe left to delete, `N` new task, `/` search, `Esc` close. Task rows never select text: open the task to select or copy it.
- **Who made it**: each row shows who added the task (only the other person's name on phones), notes start with their writer ("Krishna: …"), and the task panel shows "last edited by" and "Added by". Notes store `notesBy` and `notesAt` when saved.
- **@mentions** in the quick-add box, a task's title and its notes: type `@` and pick a person. They get a notification when the task is added or the panel is saved.
- **Notifications panel** (bell in the top bar) with an unread badge, "mark all read", and a click that opens the task. New mentions also show a toast and, in the installed app, a desktop notification.
- **Task panel edits are drafts until Done** (or `Ctrl+Enter`). Closing without Done offers a short-lived "Save".
- **Waiting on** view: tasks where you @mentioned someone who hasn't finished them, grouped by person, with "✓ seen 5 min ago" marks (set when they open the task; "Mark all read" doesn't count) and a **👋 Nudge** (once per task per day).
- **Reply** from the bell: appends `@Name reply` to the task notes and notifies the sender. New notifications arriving together are grouped into one toast.
- **Reactions** 👍 🔥 ✅ on tasks, stored per person (`rx: { uid: { emoji: true|false } }`), with one notification per emoji per day.
- **Paste a link** into quick add: it becomes a readable title (Google Docs/Sheets/Drive, YouTube, Figma and others get proper names) and the link goes in the notes.
- **End-of-day wrap-up** at a chosen time (default 18:00): finished vs still open, with "Move unfinished to tomorrow" and undo.
- **Cleared-list celebration** for both people when the last open task in a list is ticked (not when it's deleted).
- Installed app: **quick add** (tray or `Ctrl+Shift+Space`) shrinks the window to a small card and restores it after.
- **Phones**: 16px inputs (no iOS zoom), a sticky Done bar that the focused field scrolls clear of, larger touch targets, compact notifications, no keyboard-only tips.
- **SyncList logo** (inline SVG mark + "SYNC LIST" wordmark) in the sidebar and, on phones, the top bar; the same mark is the desktop/tray icon and favicon, and `thumb.png` is the gallery image.
- Removed on purpose: voice input / mic (and with it the `full-access` permission) and corner snapping of the floating widget.
- Seven themes that change the background art, fonts, colours, wording, completion effect and progress display: Studio, Arcade, Matchday, Zen, Cosmos, Trainer, Gym. Respects reduced motion.
- Installed from the Claude desktop app it becomes a desktop app that can switch between a normal window and a **floating, always-on-top widget**, with a tray icon, a global `Ctrl+Shift+Space` quick add and reminder notifications.

## How it works

| Piece          | Artifact capability                                     | Real app equivalent (Phase 2–3)               |
| -------------- | ------------------------------------------------------- | --------------------------------------------- |
| Shared data    | `db`: collections `lists` and `tasks`, live snapshots   | Supabase tables + IndexedDB outbox + Realtime |
| Who did what   | `user`: opaque ids, avatars                             | Supabase Auth user ids, `profiles`            |
| Desktop widget | `desktop`: frameless transparent window, tray, shortcut | Tauri windows, tray and global-shortcut       |
| Mentions       | `user.search()` picker; `db` collection `notifications` | `notifications` table + Realtime, push        |

Task documents look like `{ listId, title, done, doneBy, doneAt, due: "YYYY-MM-DD", time: "HH:MM", repeat, priority: 0-3, notes, subtasks: [{ id, t, d }], order, createdBy, createdAt }`. Notification documents look like `{ to, from, kind: "mention" | "reply" | "nudge" | "reaction", where: "task" | "note", emoji?, taskId, title, snippet, createdAt, read, seenAt? }`; each viewer subscribes to the ones where `to` is their own id. Theme, sound and window preferences are kept per device in `localStorage`.

Data stored here lives in the artifact, not in our Supabase project.
