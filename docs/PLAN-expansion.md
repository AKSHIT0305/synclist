# SyncList expansion plan: desktop widgets, design system, motion

Status: **proposal, for Krishna and Akshit to agree on.** Written 1 Dec 2026, on top of `feat/web-desktop-foundation`. Library facts were checked against current docs that day (sources at the end).

## What is already decided

- **Platforms:** website (Vite + React 19) and a Windows desktop app (Tauri v2). Native phone apps are out of scope (README, "Decisions"). That makes the original mobile questions moot: Expo, Reanimated, Skia, Jetpack Glance and WidgetKit. If phones come back, this plan needs a new widgets section.
- **Local data:** IndexedDB through Dexie, the same code in the browser and in the desktop webview. There's no SQLite.
- **Backend:** the Supabase schema `0001`–`0007` is live and its RLS tests pass.
- **Reference build:** the Claude Artifact prototype in `prototype/artifact-widget/` (PR open). It is the agreed look and feel for themes, motion and widget behaviour. Port its ideas, not its code.

## 1. Desktop: what Tauri gives us, and what must change

### 1.1 Capability check

| Need                              | How                                                                           | Verified notes                                                                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pinned widget window per list     | `new WebviewWindow('widget-<listId>', {...})` from JS                         | `transparent`, `decorations:false`, `alwaysOnTop`, **`alwaysOnBottom`** (pinned to the desktop), `skipTaskbar` all exist. Use `shadow:false` (`true` draws a 1px white border on Windows) and `noRedirectionBitmap` (no white flash). |
| Widgets on every virtual desktop  | n/a                                                                           | `visibleOnAllWorkspaces` is **unsupported on Windows**. Widgets stay on one desktop.                                                                                                                                                  |
| Tray icon + mini menu             | core, Cargo feature `tray-icon`; JS `TrayIcon.new` + `Menu.new`               | Permissions come with `core:default`.                                                                                                                                                                                                 |
| Quick add from anywhere           | `tauri-plugin-global-shortcut`                                                | Nothing is granted by default. If another app already holds the shortcut, the handler **silently doesn't fire**, so the shortcut must be rebindable. Needs **Rust ≥ 1.94** (we pin 1.92).                                             |
| Start at login                    | `tauri-plugin-autostart`                                                      | `enable` / `disable` / `isEnabled`.                                                                                                                                                                                                   |
| Remember widget size and position | `tauri-plugin-window-state`                                                   | Restoring windows created at runtime is implied, not documented. **Test early.** Create widgets with `visible:false`, then show them after restoring.                                                                                 |
| Reminders                         | `tauri-plugin-notification`                                                   | Works only in **installed** builds on Windows.                                                                                                                                                                                        |
| Auto-update                       | `tauri-plugin-updater` + `tauri-plugin-process`                               | Signing is mandatory. `createUpdaterArtifacts: true` reuses the NSIS `.exe` + `.sig`. `latest.json` comes from GitHub Releases via `tauri-action`. **Losing the private key strands every install.**                                  |
| Google sign-in                    | already built (PKCE, `synclist://auth/callback`, single-instance + deep-link) | Keep as is.                                                                                                                                                                                                                           |
| Shared data between windows       | same origin and data directory, so the same IndexedDB and localStorage        | Sharing was fixed in wry 2.0.0-rc.14. Never give a widget its own `dataDirectory`, and **never change `identifier` or `useHttpsScheme`**, or the local database is orphaned.                                                          |

### 1.2 Decision: one owner window, many dumb widgets

- **The main window owns the Supabase session, the outbox worker and Realtime.** Closing it hides it to the tray instead of quitting, so sync keeps running.
- **Widgets never talk to Supabase.** They read Dexie with `useLiveQuery`, which already updates across same-origin windows. Their writes go into the same Dexie tables and the `outbox`. For actions like "open this task in the main window" they send Tauri events (`emitTo('main', ...)`).
- Why: it avoids refresh-token rotation races between windows, keeps one Realtime connection, and lets widgets get a tiny capability set.

### 1.3 Decision: where the session token lives

- **Web:** keep `localStorage` (the supabase-js default).
- **Desktop:** Phase 3. A small Rust command using the `keyring` crate (Windows Credential Manager) behind a custom permission, plugged into supabase-js `auth.storage` (async `getItem` / `setItem` / `removeItem` is supported).
  - There is no official keychain plugin.
  - Stronghold is not recommended by its maintainers and is slated for removal in v3.
  - Until then, the webview's `localStorage` is acceptable for a dev-only app.

### 1.4 Files that change

| File                                       | Change                                                                                                                                                                                                                                                                                               | Phase |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `src-tauri/tauri.conf.json`                | **Set a CSP now** instead of `"csp": null`: `connect-src 'self' ipc: http://ipc.localhost https://dkfxqheqxisfggcllhxb.supabase.co wss://dkfxqheqxisfggcllhxb.supabase.co`, `img-src` adds Google avatars and the Supabase storage host. Later: `plugins.updater` + `bundle.createUpdaterArtifacts`. | 1 / 5 |
| `src-tauri/Cargo.toml`                     | Add the `tray-icon` feature and the plugins `global-shortcut`, `autostart`, `window-state`, `notification`, then `updater` + `process`. Raise `rust-version` to 1.94.                                                                                                                                | 3 / 5 |
| `src-tauri/src/lib.rs`                     | Register those plugins. Main window: hide on close instead of quitting. Add the `keyring` token commands.                                                                                                                                                                                            | 3     |
| `src-tauri/capabilities/default.json`      | Main window only: add `core:webview:allow-create-webview-window` plus the setters it uses.                                                                                                                                                                                                           | 3     |
| `src-tauri/capabilities/widget.json` (new) | `"windows": ["widget-*"]`: only `core:event` emit/listen, `start-dragging`, `set-always-on-top`, `set-always-on-bottom`, `set-size`, `set-position`. No window creation, no opener.                                                                                                                  | 3     |
| `src/lib/platform.ts`                      | Add a `surface()` check (`'web' \| 'desktop-main' \| 'desktop-widget'`) based on the window label, so routes and providers can branch.                                                                                                                                                               | 3     |
| `src/lib/supabase.ts`                      | Take a `storage` adapter (web `localStorage`, desktop keyring). Never create the client in widget windows.                                                                                                                                                                                           | 3     |
| `src/db/*` (new)                           | Dexie schema mirroring the server tables, plus `outbox`, `widgets` (local config) and `prefs`. Repositories are the only data access for the UI. The code is identical on web and desktop.                                                                                                           | 2     |
| `src/sync/*` (new)                         | Outbox worker, delta pull, Realtime. Runs only in `web` and `desktop-main`.                                                                                                                                                                                                                          | 4     |
| `src/main.tsx`, `src/App.tsx`              | A `/widget/:listId` route with a minimal provider tree (no auth gate, no Supabase).                                                                                                                                                                                                                  | 3     |

## 2. Data model changes the prototype exposed

The prototype has features the server schema can't hold yet. Proposed migration **`0008_tasks_v2.sql`**, with pgTAP coverage:

| Prototype feature           | Schema today                                  | Change                                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inbox                       | every task needs a `list_id`                  | `lists.is_inbox boolean`, with one per user, created by the sign-up trigger. Unique partial index on `(owner_id) where is_inbox`.                                                                       |
| Steps (subtasks)            | none                                          | A new `task_steps` table (`id, task_id, list_id, title, is_done, position, version, sync cols`) with RLS copied from `tasks`. A separate table means two people ticking different steps never conflict. |
| Repeat                      | none                                          | `tasks.repeat text check (repeat in ('daily','weekdays','weekly','monthly'))`. The next occurrence is created by the client that completes the task (pure function, already proven in the prototype).   |
| Date-only vs. time          | `due_at timestamptz` only                     | Add `tasks.due_has_time boolean not null default false`, so all-day tasks don't drift across time zones.                                                                                                |
| Move a task to another list | **blocked** by `guard_task_write` (`SL403`)   | Allow it when the caller can edit both lists. The trigger also moves `task_notes.list_id` and `task_steps.list_id`.                                                                                     |
| Reorder                     | `position text collate "C"` (fractional keys) | No change. Use the `fractional-indexing` package (the prototype used floats).                                                                                                                           |
| Reminders                   | n/a                                           | Local only (Dexie + notification plugin). Nothing on the server in v1.                                                                                                                                  |

Then run `npm run db:types` and narrow the new grants in `database.types.ts`.

## 3. Design system and motion

### 3.1 Tokens (`src/ui/tokens.css`, replacing the two colours in `index.css`)

Tailwind v4 rules: `@theme` must sit at the top level. So skins set plain CSS variables on `[data-skin=…]`, and `@theme inline` maps them to utilities. Dark mode: `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))`.

| Group     | Tokens                                                                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Colour    | `bg, panel, panel-2, ink, soft, line, accent, on-accent, accent-2, danger, pri-low, pri-med, pri-high`. Every skin defines all of them; contrast for `ink` on `panel` and `on-accent` on `accent` is checked at ≥ 4.5:1.                   |
| Type      | `font-display`, `font-text`; sizes `display (clamp 30–64)`, `title 21`, `body 15.5`, `meta 12.5`; per-skin `display-case` and `display-tracking`.                                                                                          |
| Space     | 4px base: `1,2,3,4,6,8,10,12,16` (multiples of 4px).                                                                                                                                                                                       |
| Radius    | `r-sm 8`, `r 14`, `r-lg 22`; a skin can override (Arcade 4, Zen 20).                                                                                                                                                                       |
| Elevation | `shadow-1` (cards), `shadow-2` (popovers), `shadow-3` (drawers), `glow` (Arcade/Cosmos only).                                                                                                                                              |
| Motion    | durations `fast 120`, `base 200`, `slow 320`, `settle 480`; easings `ease-out cubic-bezier(.2,.7,.2,1)`, `spring cubic-bezier(.2,.9,.25,1.18)`; Motion springs `snappy {stiffness 500, damping 32}`, `gentle {stiffness 220, damping 26}`. |

### 3.2 Skins

A skin is a folder `src/ui/skins/<name>/` containing `tokens.css`, `Scene.tsx` (background art, lazy-loaded), `copy.ts` (view names, cheers), `celebrate.ts` (particle shape and sound) and `Progress.tsx` (ring, XP bar, scoreboard, barbell).

- **Phase 2:** ship Studio.
- **Phase 3:** Arcade, Matchday, Zen, Cosmos, Trainer and Gym.
- **Rule:** skins change look and words only, never behaviour.
- **Trainer must stay original.** No Pokémon names, characters or Poké Ball design.

### 3.3 Signature interactions

| Interaction     | Implementation                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete a task | Check draws in, title strike-through grows, particles burst from a canvas overlay in the skin's shape, a skin word floats up, optional Web Audio sound; Undo toast. Finishing a view triggers a full-screen finale. |
| Quick add       | Natural-language parser (`tomorrow`, `fri 5pm`, `12 dec`, `daily`, `!1`, `#list`) with live preview chips. A **pure, unit-tested function**, ported from the prototype.                                             |
| Reorder         | Motion `Reorder` inside a list, which has keyboard reordering built in. Use `@dnd-kit/react` (0.x) only if dragging between lists is needed.                                                                        |
| Swipe to delete | Motion drag on the x axis with a threshold, collapse animation and Undo.                                                                                                                                            |
| List → detail   | `layoutId` shared transition from row to drawer. The drawer springs in from the right, or from the bottom on a narrow widget.                                                                                       |
| Theme switch    | View Transitions API crossfade, with a burst on the chosen theme card.                                                                                                                                              |

**Reduced motion everywhere:** wrap the app in `<MotionConfig reducedMotion="user">`, which drops transforms but keeps fades. The particle engine and sounds check `prefers-reduced-motion` and the mute setting.

### 3.4 Libraries

| Library                       | Version checked | Use                                                                                           | Note                                                                                                 |
| ----------------------------- | --------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `motion` (`motion/react`)     | 14.14.0, MIT    | Layout, `AnimatePresence`, `Reorder`, gestures                                                | Use `LazyMotion` + `m`, lazy-loading `domMax` (about 5kb at first render; `domMax` adds about 38kb). |
| shadcn/ui CLI                 | 4.23.1, MIT     | Accessible primitives: Dialog, Popover, Select, Calendar, Tooltip, styled with our tokens     | Officially supports Tailwind v4 and React 19.                                                        |
| 21st.dev                      | n/a             | A few showpiece components (empty states, animated buttons), installed through the shadcn CLI | **The licence differs per component.** Record the source and licence in `src/ui/THIRD_PARTY.md`.     |
| `dexie` + `dexie-react-hooks` | 4.4.7 / 4.4.0   | Local DB, `useLiveQuery`                                                                      | React 19 isn't stated in the docs but is allowed by the package's peer range. Cover it with a test.  |
| `fractional-indexing`         | not checked     | Order keys                                                                                    | Matches the `collate "C"` column.                                                                    |
| Web Audio API                 | built in        | UI sounds                                                                                     | Skip `use-sound` / `howler` (howler has had little maintenance).                                     |

Not needed on web: Skia, Rive and Reanimated. Canvas plus Motion cover the prototype's effects.

## 4. Widgets (desktop only)

| Widget           | What it shows                                                                                                      | Reads                                           | Writes           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------- |
| List widget      | One list's open tasks, progress, quick add. Modes: on top, on desktop (`alwaysOnBottom`), normal. Skin per widget. | Dexie `tasks`, `lists`, `task_steps`, `widgets` | Dexie + `outbox` |
| Tray mini-menu   | Due-today count in the tooltip; Today, Quick add, open a widget, Pause widgets, Quit                               | Dexie counts                                    | none             |
| Quick-add window | Small centred input opened by the global shortcut (default Ctrl+Shift+Space, rebindable)                           | Dexie `lists` (for `#list`)                     | Dexie + `outbox` |

**Keeping widgets in sync:**

- Every window shares one IndexedDB.
- `useLiveQuery` refreshes widgets when the main window's sync engine or another widget writes.
- No widget needs a network connection.
- With no sync engine running (main window not yet started), widgets still work offline, and the outbox drains later.

## 5. Revised phases

| Phase                   | Scope                                                                                                                                                                                         | Owner (proposed)                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **1. Finish**           | Supabase redirect URLs; Phase 1 check on web + desktop; **set the CSP**; Vercel deploy; merge `feat/web-desktop-foundation` and the prototype PR.                                             | Akshit (platform), Krishna (check)          |
| **2. Local-first core** | Migration `0008` + pgTAP; Dexie schema, repositories and outbox (queued, not sent); all views, detail drawer, steps, repeat, quick-add parser; **design tokens + Studio skin + core motion**. | Akshit: data. Krishna: UI system and motion |
| **3. Desktop widgets**  | Widget windows, tray, global shortcut, autostart, window-state, reminders; main window hides to tray; keyring token storage; widget capability; the other six skins.                          | Akshit: Tauri. Krishna: skins               |
| **4. Sync and sharing** | Outbox worker, delta pull, Realtime (one channel, `in` filter of up to 100 list ids per subscription), conflict rules, invites Edge Function, members UI.                                     | Both                                        |
| **5. Distribution**     | Updater signing keys (stored in GitHub secrets **and** an offline backup), `tauri-action` releases + `latest.json`, installer, installable PWA.                                               | Akshit                                      |
| **6. v1.5**             | Assignees, activity feed, server-side reminders, more skins.                                                                                                                                  | n/a                                         |

**Why skins and design come early:** they don't depend on sync, and they're what makes the app feel premium. They run as a parallel track so neither developer blocks the other.

## 6. Risks

| Risk                                                                                  | Mitigation                                                                                             |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Refresh-token race if several windows each hold a Supabase client                     | Only the main window has a client (1.2).                                                               |
| Local database lost if the app identifier, data directory or `useHttpsScheme` changes | Treat them as frozen; add a comment in `tauri.conf.json`.                                              |
| Updater private key lost                                                              | Two backups and a written key-rotation procedure before the first public release.                      |
| Global shortcut held by another app (fails silently)                                  | Rebindable in settings; show "shortcut unavailable" when `isRegistered()` returns false.               |
| window-state with runtime-created windows not documented                              | Spike in the first week of Phase 3; fallback is saving bounds in Dexie `widgets`.                      |
| Rust 1.94 required by the global-shortcut plugin                                      | Raise `rust-version` and the contributor docs in Phase 3.                                              |
| `csp: null` today                                                                     | Set the CSP in Phase 1 (1.4).                                                                          |
| Realtime `in` filter limited to 100 values; RLS not applied to DELETE events          | We only soft-delete; chunk channels above 100 lists.                                                   |
| Animation weight and jank on low-end PCs                                              | `LazyMotion`; animate only `transform`/`opacity`; particles on one canvas; a "reduce effects" setting. |
| 21st.dev licences                                                                     | Check each component before adding it; record it in `THIRD_PARTY.md`.                                  |
| Trademark                                                                             | Skins are original; no franchise names or art.                                                         |
| Prototype data lives in the artifact, not Supabase                                    | It's a throwaway; no migration.                                                                        |

## 7. Decisions needed from both of us

1. Agree on "main window owns sync; widgets are Dexie-only" (1.2).
2. Agree on migration `0008` as specified, especially **allowing tasks to move between lists** and the **per-user Inbox list**.
3. Keyring token storage in Phase 3: yes or no.
4. Skin timing: ship all seven in Phase 3, or Studio only until after sync?
5. Owners per track (5).

## Sources (checked 1 Dec 2026)

- Tauri:
  - window and webview API: <https://v2.tauri.app/reference/javascript/api/namespacewindow/>, <https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/>
  - capabilities and permissions: <https://v2.tauri.app/security/capabilities/>, <https://v2.tauri.app/reference/acl/core-permissions/>
  - system tray: <https://v2.tauri.app/learn/system-tray/>
  - plugins: <https://v2.tauri.app/plugin/global-shortcut/>, <https://v2.tauri.app/plugin/updater/>, <https://v2.tauri.app/plugin/autostart/>, <https://v2.tauri.app/plugin/window-state/>, <https://v2.tauri.app/plugin/notification/>, <https://v2.tauri.app/plugin/stronghold/>
  - CSP: <https://v2.tauri.app/security/csp/>
  - shared storage fix: <https://v2.tauri.app/release/tauri-runtime-wry/v2.0.0-rc.14/>
  - Stronghold status discussion: <https://github.com/orgs/tauri-apps/discussions/7846>
- Motion: <https://motion.dev/docs/react-reduce-bundle-size>, <https://motion.dev/docs/react-reorder>, <https://motion.dev/docs/react-accessibility>
- Dexie: <https://dexie.org/docs/dexie-react-hooks/useLiveQuery()>, <https://dexie.org/docs/Tutorial/Design#database-versioning>
- Supabase: <https://supabase.com/docs/reference/javascript/initializing>, <https://supabase.com/docs/guides/realtime/postgres-changes>
- shadcn/ui and Tailwind: <https://ui.shadcn.com/docs/tailwind-v4>, <https://ui.shadcn.com/docs/registry/namespace>, <https://tailwindcss.com/docs/theme>, <https://tailwindcss.com/docs/dark-mode>
- 21st.dev terms: <https://21st.dev/terms>
- dnd-kit: <https://dndkit.com/react/quickstart>
