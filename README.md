# SyncList

SyncList is a shared to-do app built so your lists **stay visible on your PC**. It runs as a Windows desktop app with **pinned desktop widgets** (small borderless windows, one per list, like Sticky Notes) and as a **website** you can open from any browser, including on a phone. Lists sync in real time with everyone they're shared with, and every task can have its own notes.

- **Platforms:** Windows desktop app (Tauri v2) + website. Mac and native phone apps are out of scope for now.
- **Stack:** Vite + React 19 + TypeScript strict, Tailwind CSS v4, Supabase (Postgres, Auth, Realtime, Storage).
- **Repository:** <https://github.com/AKSHIT0305/synclist>

> **The project changed direction in Nov 2026.** It started as an Android-first Expo app. That code is archived on the [`mobile-expo`](https://github.com/AKSHIT0305/synclist/tree/mobile-expo) branch. The Supabase backend (migrations, RLS, tests) carried over unchanged.

> **New to the project?** Read [Current status](#current-status), then follow [Getting started](#getting-started) from top to bottom. [Working on the project](#working-on-the-project) covers the rules every change must follow.

---

## Contents

1. [Current status](#current-status)
2. [Getting started](#getting-started)
3. [Environment variables](#environment-variables)
4. [Supabase: database, migrations, RLS tests](#supabase-database-migrations-rls-tests)
5. [Google sign-in](#google-sign-in)
6. [Architecture](#architecture)
7. [Working on the project](#working-on-the-project)
8. [Roadmap](#roadmap)
9. [Troubleshooting](#troubleshooting)
10. [Decisions and assumptions](#decisions-and-assumptions)

---

## Current status

| Phase | Scope                                                                  | State                 |
| ----- | ---------------------------------------------------------------------- | --------------------- |
| 1     | Foundation: web + desktop shell, schema + RLS, Google sign-in, profile | 🟡 code done, testing |
| 2     | Lists and tasks for a single user, offline-first (IndexedDB + outbox)  | 🟡 code done, testing |
| 3     | Pinned desktop widgets, tray icon, start at login                      | —                     |
| 4     | Sync, sharing, invites, conflict handling                              | —                     |
| 5     | Distribution: Windows installer builds, auto-update, installable PWA   | —                     |
| 6     | v1.5 features (assignees, activity feed, …)                            | —                     |

### Phase 1: what's done and what's left

- [x] Database migrations `0001`–`0007` applied to the hosted Supabase project; `npm run test:rls` passes (85 assertions)
- [x] Web app: Google sign-in (PKCE), profile setup (name + photo), empty Lists home, settings with sign-out, setup/error screens
- [x] Desktop shell (Tauri v2) with the `synclist://` deep link for sign-in
- [x] `npm run check` (typecheck, lint, Vitest) and `npm run build` pass
- [ ] Supabase redirect URLs configured ([Google sign-in](#google-sign-in))
- [ ] **Phase 1 check:** sign in with Google on the website (`npm run dev`) and in the desktop app (`npm run desktop`), set up the profile, land on Today (empty). Restart: still signed in.
- [ ] Website deployed to Vercel

### Phase 2: what's done and what's left

- [x] Task logic as pure, tested functions in `src/features/tasks/`: quick-add parser (`tomorrow`, `fri 5pm`, `12 dec`, `in 3 days`, `every weekday`, `!1`, `#list`), repeat rules, date-only dues, ordering keys, views (Today, Upcoming, Anytime, Logbook, lists, search) and screen sections
- [x] Local database (`src/db/`, Dexie): lists, tasks, notes and steps, with an outbox of pending server writes (sent in Phase 4). Each signed-in user gets their own database.
- [x] Migration `0008_tasks_v2.sql`: personal Inbox, repeat, date-only dues, moving tasks between lists, `task_steps`. pgTAP: 114 assertions pass (pending migrations are applied inside each rolled-back test transaction).
- [x] Design system: tokens in `src/ui/tokens.css`, Studio skin, light/dark/system, Motion with reduced-motion support, Dialog/Sheet primitives (shadcn/ui pattern on Radix). Contrast is tested.
- [x] Screens: sidebar, quick add with preview chips, task rows (animated complete, swipe to delete, drag and Alt+↑/↓ to reorder, Undo), detail drawer (list, date, time, repeat, priority, steps, notes), new/rename/delete list, search, keyboard shortcuts (`n`, `/`).
- [ ] Merge `feat/web-desktop-foundation` into `main`, then from `main`: `npm run db:push` (applies `0008`), `npm run db:types`, and add the new columns and `task_steps` to `src/lib/database.types.ts`
- [ ] **Phase 2 check:** with `npm run dev`, add tasks with quick add, complete and undo, reorder, edit in the drawer, reload: everything is still there (offline, nothing goes to Supabase yet)

---

## Getting started

### Prerequisites

| Tool                              | Needed for  | Install (Windows)                                                                                                                                 |
| --------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Node.js LTS**                   | everything  | `winget install OpenJS.NodeJS.LTS`                                                                                                                |
| **Git**                           | everything  | `winget install Git.Git`                                                                                                                          |
| **Rust** (stable, MSVC toolchain) | desktop app | `winget install Rustlang.Rustup`, then `rustup default stable-msvc`                                                                               |
| **Microsoft C++ Build Tools**     | desktop app | `winget install Microsoft.VisualStudio.2022.BuildTools --override "--passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"` |
| **WebView2**                      | desktop app | Already built into Windows 11                                                                                                                     |

Web-only work doesn't need Rust or the Build Tools.

### Access to ask the project owner for

| Service      | What you need                                                     | Why                              |
| ------------ | ----------------------------------------------------------------- | -------------------------------- |
| **GitHub**   | Collaborator access to `AKSHIT0305/synclist`                      | To push branches and open PRs    |
| **Supabase** | An invite to the SyncList project (or the values for your `.env`) | Database, auth and storage       |
| **Vercel**   | Access to the SyncList project (optional)                         | Website deploys and preview URLs |

> 🔒 Secrets (the Supabase secret / service-role key and the database password) must be shared through a private channel, **never** in the repo, an issue, a PR or a public chat.

### First-time setup

```sh
git clone https://github.com/AKSHIT0305/synclist.git
cd synclist
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Fill in `.env` (see [Environment variables](#environment-variables)), then:

```sh
npm run check               # typecheck + lint + unit tests — should be all green
npm run dev                 # website at http://localhost:5173
npm run desktop             # desktop app (first run compiles Rust, takes a few minutes)
```

If `.env` values are missing, the app doesn't crash. It shows a **"Setup needed"** screen listing what's missing.

---

## Environment variables

`.env` is git-ignored. `.env.example` is the committed template. **When you add a variable, add it to `.env.example` in the same commit.**

| Variable                    | Secret? | Where to get it                                                                 | Used by                    |
| --------------------------- | ------- | ------------------------------------------------------------------------------- | -------------------------- |
| `VITE_SUPABASE_URL`         | no      | Supabase → Project Settings → API → Project URL                                 | app                        |
| `VITE_SUPABASE_ANON_KEY`    | no      | Supabase → API keys → **publishable** key (`sb_publishable_…`)                  | app                        |
| `VITE_ENABLE_PHONE_OTP`     | no      | Keep `false` until an SMS provider is set up                                    | app                        |
| `GOOGLE_WEB_CLIENT_ID`      | no      | Reference only: the Google **Web application** client ID configured in Supabase | —                          |
| `SUPABASE_SERVICE_ROLE_KEY` | **yes** | Supabase → API keys → **secret** key (`sb_secret_…`)                            | `scripts/seed.ts`          |
| `SUPABASE_DB_URL`           | **yes** | Supabase → **Connect** → **Session pooler** URI, with the DB password filled in | `scripts/run-sql-tests.ts` |

Anything prefixed `VITE_` is bundled into the website and the desktop app, so anyone can read it. **Never put a secret in a `VITE_` variable.**

`SUPABASE_DB_URL` looks like this, with no brackets around the password:

```
postgresql://postgres.<project-ref>:<password>@aws-1-<region>.pooler.supabase.com:5432/postgres
```

---

## Supabase: database, migrations, RLS tests

**The schema is only ever changed through numbered SQL files in `supabase/migrations/`.** Never change tables, policies or functions by hand in the dashboard. Auth settings (providers, redirect URLs) are dashboard configuration, not schema, so those are fine.

### Link the CLI and apply migrations

The Supabase CLI is a dev dependency, so `npx supabase` works without a global install.

```sh
npx supabase login                                  # opens a browser, one time
npx supabase link --project-ref <project-ref>       # the ref is the subdomain of the project URL
npx supabase migration list --remote               # what's applied on the hosted project
npx supabase db push --remote --dry-run             # review what would be applied
npm run db:push                                     # apply new migrations (= supabase db push --remote)
```

> Supabase CLI v3 targets a **local** Docker database by default. Every command aimed at the hosted project needs `--remote`. Without it you get `ECONNREFUSED 127.0.0.1:54322`.

### Run the RLS tests

```sh
npm run test:rls                 # all files in supabase/tests/
npm run test:rls -- 02_task      # only files whose name contains "02_task"
```

The runner (`scripts/run-sql-tests.ts`) connects with `SUPABASE_DB_URL` and runs each test file inside `BEGIN … ROLLBACK` with its own fixtures (`supabase/tests/_fixtures.sql`), so **it leaves no data behind**, even on the hosted database. Inside a test, switch identity with `select pg_temp.login_as('<uuid>')`, `pg_temp.login_anon()` and `pg_temp.logout()`.

### Seed demo data (dev project only)

```sh
npm run db:seed                                  # demo users, two lists, tasks, a note
npm run db:seed -- --member you@gmail.com        # also add your account to the demo lists (sign in once first)
```

### Regenerate DB types after a schema change

```sh
npm run db:types        # writes src/lib/database.generated.ts from the hosted schema
npm run typecheck
```

- `src/lib/database.generated.ts` is the raw `supabase gen types` output. Never edit it by hand; regenerate and commit it with each migration.
- `src/lib/database.types.ts` is what the app imports. It keeps only the columns clients are granted in `0006_rls.sql` (e.g. `profiles.push_tokens` is hidden, `tasks.version` can't be written). **If a migration changes a `GRANT`, update the matching column list there in the same PR.** `__tests__/lib/database-types-test.ts` guards this.

---

## Google sign-in

Sign-in uses Supabase OAuth with the **PKCE** flow and the Google **Web application** OAuth client (already enabled in Supabase → Authentication → Sign In / Providers → Google).

| Where       | How it works                                                                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Website** | Redirects to Google, then back to `/auth/callback?code=…`, where the app calls `exchangeCodeForSession`.                                                                                                            |
| **Desktop** | Opens Google in your **default browser**. Supabase then redirects to `synclist://auth/callback?code=…`; Windows hands that link to the running app (deep-link + single-instance plugins), which exchanges the code. |

**Supabase → Authentication → URL Configuration** must list:

- Site URL: `http://localhost:5173` (switch to the Vercel URL once it's live)
- Redirect URLs: `http://localhost:5173/**`, `synclist://auth/callback`, and the Vercel URL `https://<project>.vercel.app/**`

> **Phone OTP** is built but hidden with `VITE_ENABLE_PHONE_OTP=false`. To turn it on, configure an SMS provider (Twilio or MSG91) in Supabase → Authentication → Phone, then set the flag to `true`.

---

## Architecture

### Tech stack

| Concern       | Choice                                                                            |
| ------------- | --------------------------------------------------------------------------------- |
| App           | Vite 8 + React 19 + React Router                                                  |
| Language      | TypeScript strict, plus `noUncheckedIndexedAccess`. No `any` (lint error).        |
| Desktop shell | Tauri v2 (Rust + WebView2): small installer, low memory, fits always-on widgets   |
| Styling       | Tailwind CSS v4 with design tokens and skins (`src/ui/tokens.css`), light/dark    |
| Motion        | Motion (`motion/react`): LazyMotion, Reorder, drag; honours reduce motion         |
| UI primitives | Radix (`radix-ui`) in the shadcn/ui pattern, Lucide icons, Geist (self-hosted)    |
| Server state  | TanStack Query (`networkMode: offlineFirst`)                                      |
| Client state  | Zustand                                                                           |
| Backend       | Supabase: Postgres with RLS, Auth, Realtime, Storage                              |
| Local DB      | IndexedDB (Dexie), with an outbox for offline writes                              |
| Ordering      | Fractional indexing (`tasks.position`, `text collate "C"`)                        |
| Validation    | Zod v4                                                                            |
| Tests         | Vitest + React Testing Library (jsdom); pgTAP for SQL. Playwright E2E is planned. |
| Web hosting   | Vercel                                                                            |

### Project layout

```
index.html              Vite entry
src/                    All app code, imported as "@/…"
  main.tsx, App.tsx     Env check, providers, router and auth-gated routes
  features/
    auth/               resolveAuthRoute (pure), OAuth helpers, deep-link handler, auth store, phone OTP
    profile/            profile API, avatar resize + upload, name validation
    tasks/              pure task logic (dates, quick add, ordering, views, screens) and ui/ (screens)
    settings/           Settings (appearance, sign out)
    system/             config-error and profile-error pages
  lib/                  env (zod), Supabase client, query client, platform detection, DB types
  ui/                   design tokens, skins, Motion setup, primitives (Dialog, Sheet), Checkbox, toasts
  db/                   IndexedDB schema, repository + outbox, live hooks (see src/db/README.md)
  sync/                 Phase 4: outbox worker, delta sync, realtime, conflict rules (placeholder)
src-tauri/              Desktop shell: Rust entry, tauri.conf.json, capabilities, icons
supabase/
  migrations/           numbered SQL migrations — the only way the schema changes
  tests/                pgTAP RLS tests and _fixtures.sql
  functions/            Edge Functions (Phase 4+)
scripts/                SQL test runner, TAP parser, seed script
__tests__/              Vitest tests, named *-test.ts / *-test.tsx
public/                 static assets (icon)
```

### App flow

The pure functions `resolveAuthRoute()` and `redirectFor()` in `src/features/auth/resolveAuthRoute.ts` decide which page is shown. They're unit tested.

```
not signed in ─────────────▶ /sign-in
signed in, no profile yet ─▶ /welcome     name + photo (resized to 512 px, uploaded to the avatars bucket)
otherwise ─────────────────▶ /today       tasks (/inbox, /upcoming, /anytime, /logbook, /list/:id, /search; ?task=<id> opens a task)
```

The session is stored in the browser's (or the desktop webview's) local storage and refreshed automatically.

### Data model

Tables: `profiles`, `lists`, `list_members`, `invites`, `tasks`, `task_notes`, and from `0008` `task_steps`. `0008` also adds each user's Inbox (`lists.is_inbox`, can't be deleted or shared), `tasks.repeat` and `tasks.due_has_time` (date-only dues are stored at UTC midnight).

- **Sync columns:** every table has `updated_at`, `updated_by` and `deleted_at`. `tasks` and `task_notes` also have a server-owned `version` that bumps on every write.
- **No hard deletes:** clients only soft-delete by setting `deleted_at`, including removing a list member, so removals sync like any other change.
- **Triggers:** a profile is created on sign-up (prefilled from Google); a list's creator becomes its owner; `done_by`/`done_at` follow `is_done`; `task_notes.list_id` is filled from the task.
- **Limits** raise custom SQLSTATEs the client can match on:

  | Limit                              | SQLSTATE |
  | ---------------------------------- | -------- |
  | 50 members per list                | `SL413`  |
  | 2,000 open tasks per list          | `SL413`  |
  | 20 invites per user per 24 h       | `SL429`  |
  | Forbidden ownership or role change | `SL403`  |

- **Realtime** is enabled on `lists`, `list_members`, `tasks` and `task_notes`.
- **Storage:** a public `avatars` bucket; each user can write only to their own `<uid>/` folder.

### Security model (RLS)

| Rule    | Detail                                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------------------- |
| Read    | Only members of a list can see the list, its members, tasks and notes.                                              |
| Viewer  | Read-only.                                                                                                          |
| Editor  | Can create and edit tasks and notes.                                                                                |
| Owner   | Everything, plus renaming or deleting the list, changing roles, managing invites and removing members.              |
| Joining | Clients can't insert `list_members` rows. Joining happens only through an Edge Function (Phase 4).                  |
| Grants  | Column-level. `profiles.push_tokens` is never readable or writable by clients, and `DELETE`/`TRUNCATE` are revoked. |

Policies use the `SECURITY DEFINER` helpers `list_role()`, `is_list_member()`, `can_edit_list()` and `shares_list_with()`, so they don't recurse.

---

## Working on the project

### Rules

These are also in `CLAUDE.md` and `AGENTS.md` for AI coding assistants.

1. **TypeScript strict, no `any`.**
2. **Business logic is pure and unit-tested** (sync, conflict merge, ordering, outbox, routing). Pure functions in `src/`, tests in `__tests__/`. Components stay thin.
3. **Every database change is a new numbered migration:** `supabase/migrations/NNNN_short_name.sql`. Never edit an applied migration; never change the database by hand.
4. **RLS changes need pgTAP coverage** in `supabase/tests/`, and `npm run test:rls` must pass.
5. **Secrets only in `.env`.** Keep `.env.example` up to date.
6. **Tauri code must not break the website.** Check `currentPlatform()` and import `@tauri-apps/*` plugins dynamically.
7. **Work phase by phase.** Write a short plan, agree on it, then build it with tests. Update this README at the end of each phase.

### Git workflow

> ⚠️ **Always pull before you push.** Two developers push to this repo, so every push (by a person or an AI assistant) must be preceded by:
>
> ```sh
> git fetch origin
> git status -sb                     # "behind N" means there are commits to pull
> git pull --rebase                  # bring them in; resolve conflicts, never drop the other person's work
> npm run check                      # re-run if anything was pulled
> git push
> ```
>
> **Never force-push** to `main` or to someone else's branch. This rule is also in `CLAUDE.md`, so Claude Code follows it automatically.

- `main` should always build and pass `npm run check`.
- Work on a branch and open a pull request into `main`. Branch prefixes: `feat/`, `fix/`, `chore/`, `docs/`, `test/`.
- **Small, focused commits** in [Conventional Commits](https://www.conventionalcommits.org) style, e.g. `feat(widgets): remember widget position per list`.
- **Migration numbers:** pull `main` before adding a migration and take the next free number. If two branches both add `0008_…`, the one merged second renumbers. Run `npm run db:push` only from up-to-date `main`.

### Scripts

| Command                           | What it does                                                   |
| --------------------------------- | -------------------------------------------------------------- |
| `npm run dev`                     | Website dev server at http://localhost:5173                    |
| `npm run desktop`                 | Desktop app in dev mode (starts Vite itself)                   |
| `npm run build`                   | Typecheck + production web build into `dist/`                  |
| `npm run desktop:build`           | Windows installer (NSIS) in `src-tauri/target/release/bundle/` |
| `npm run check`                   | Typecheck, lint and Vitest                                     |
| `npm run typecheck`               | `tsc --noEmit`                                                 |
| `npm run lint`                    | ESLint                                                         |
| `npm test` / `npm run test:watch` | Vitest unit and component tests                                |
| `npm run test:rls`                | pgTAP RLS tests against `SUPABASE_DB_URL`, rolled back         |
| `npm run db:push`                 | Apply new migrations to the hosted project                     |
| `npm run db:seed`                 | Seed demo users, lists and tasks (dev only)                    |
| `npm run db:types`                | Regenerate `src/lib/database.generated.ts`                     |
| `npm run format` / `format:check` | Prettier write / check                                         |

### Before you push

```sh
npm run check          # required
npm run format         # required
npm run test:rls       # required if you touched supabase/
```

---

## Roadmap

**Phase 2: lists and tasks for one user, offline-first** (code done, see [status](#phase-2-whats-done-and-whats-left))

- IndexedDB (Dexie) store in `src/db/` mirroring the server tables, with an outbox for pending writes.
- Smart views, quick add, steps, repeat, notes, reorder; Studio design system and motion.

**Phase 3: desktop widgets**

- One borderless, transparent widget window per list, pinned to the desktop or always-on-top (toggle). Position and size remembered.
- Tick tasks and quick-add from the widget. Tray icon and start at login.

**Phase 4: sync and sharing** — outbox worker, delta pull, Realtime live updates, conflict rules, invite links with a join Edge Function, roles and members UI.

**Phase 5: distribution** — GitHub Actions builds the Windows installer per release, Tauri auto-updater, installable PWA.

**Phase 6:** v1.5 features (assignees, activity feed and others).

---

## Troubleshooting

| Problem                                                         | Fix                                                                                                                                                              |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App shows **"Setup needed"**                                    | A required `VITE_*` value is missing from `.env`. Fill it in and restart `npm run dev`.                                                                          |
| Google sign-in returns to the wrong place or errors             | The redirect URL isn't in Supabase → Authentication → URL Configuration. See [Google sign-in](#google-sign-in).                                                  |
| Desktop: browser finishes sign-in but the app doesn't react     | Make sure `npm run desktop` is running (dev builds register `synclist://` at startup). If the browser asks to open SyncList, allow it.                           |
| `npm run desktop` fails with `link.exe not found` / MSVC errors | Install the C++ Build Tools (see [Prerequisites](#prerequisites)) and run `rustup default stable-msvc`.                                                          |
| `password authentication failed` (28P01) from `test:rls`        | The password in `SUPABASE_DB_URL` is wrong. Reset it in Supabase → Project Settings → Database and paste it with no brackets.                                    |
| `getaddrinfo ENOTFOUND db.<ref>.supabase.co`                    | You used the IPv6-only **Direct** connection. Use the **Session pooler** URI (user `postgres.<ref>`, host `aws-1-<region>.pooler.supabase.com`, port 5432).      |
| `Invalid URL` with a correct password                           | Special characters (`% @ : / # ?`) in the password must be URL-encoded.                                                                                          |
| `npm run x -- --flag` drops the flag in PowerShell              | Quote it: `npm run test:rls "--" 02_task`.                                                                                                                       |
| npm warns that install scripts were blocked                     | npm 11 blocks dependency install scripts by default. Approved ones are under `allowScripts` in `package.json`; only add a package if it really needs its script. |

---

## Decisions and assumptions

**Decided**

- Windows desktop app + website first. Native phone apps are out of scope; the website works on phones.
- Tauri v2 over Electron, for a small installer and low memory with always-on widgets.
- Google sign-in only for v1. Phone OTP is built but flagged off.
- App identifier `com.akshit.synclist`, deep-link scheme `synclist://`.
- Hosted Supabase backend; no local Docker stack.

**Assumptions** (confirm or change)

- **Notes:** the 10,000-character limit applies to the visible text and is enforced in the app; the DB caps the serialised JSON at 50,000 bytes.
- **Invites:** only owners can create invites.
- **Owners:** an owner can't leave a list without first transferring ownership (a later server-side feature).
