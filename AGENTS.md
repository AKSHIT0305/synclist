SyncList is a **Windows desktop app (Tauri v2) and a website (Vite + React)** sharing one React codebase, backed by Supabase. The main goal is lists that stay visible on the PC as pinned desktop widgets.

## Stack

- Vite + React 19 + TypeScript strict (no `any`) + React Router
- Tailwind CSS v4, TanStack Query (server state), Zustand (UI state), Zod (validation/env)
- supabase-js v2 with the PKCE auth flow (Google OAuth)
- Tauri v2 desktop shell in `src-tauri/` (plugins: deep-link, single-instance, opener, log)
- Vitest + React Testing Library; pgTAP for RLS

The old Expo/React Native app is archived on the `mobile-expo` branch. Don't bring Expo code back to `main`.

## Commands

```bash
npm run dev           # website at http://localhost:5173
npm run desktop       # Tauri desktop app (starts Vite itself; needs Rust + MSVC Build Tools)
npm run check         # typecheck + lint + vitest — run before declaring work done
npm run test:rls      # pgTAP RLS tests against SUPABASE_DB_URL
npm run db:push       # apply new migrations to the hosted project
npm run db:types      # regenerate src/lib/database.generated.ts
npm run build         # production web build into dist/
npm run desktop:build # Windows installer (NSIS)
```

## Layout

- `src/` — all app code (`@/` alias). Features live in `src/features/<feature>/`, shared UI in `src/ui/`, clients and env in `src/lib/`.
- `__tests__/` — Vitest tests named `*-test.ts(x)`.
- `src-tauri/` — Rust shell and `tauri.conf.json`. Keep Rust minimal; logic belongs in TypeScript.
- `supabase/` — migrations, pgTAP tests, config. `scripts/` — RLS runner, seed.

## Rules

- Check `currentPlatform()` (`src/lib/platform.ts`) before using Tauri APIs, and import Tauri plugins dynamically so the website bundle still works in a plain browser.
- Auth routing is driven by the pure `resolveAuthRoute()` / `redirectFor()` in `src/features/auth/`.
- Desktop sign-in returns through `synclist://auth/callback`. Web sign-in returns through `/auth/callback`. Both must be in Supabase's allowed redirect URLs.
- Client env vars must start with `VITE_` and be validated in `src/lib/env.ts`. Never put the service-role key in a `VITE_` variable.
- New Tauri permissions go in `src-tauri/capabilities/`. Grant only what's needed.
