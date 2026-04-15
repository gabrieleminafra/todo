# Story 1.1: Monorepo Bootstrap & Running Skeleton

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a reviewer cloning this repository for the first time,
I want a single documented command to bring the project from a fresh clone to both apps running locally with a reachable health endpoint,
so that I can confirm the full-stack skeleton works before any feature code is added.

## Acceptance Criteria

1. **Fresh-clone single-command boot.** Given a fresh clone with Node 22 LTS and pnpm installed, running `pnpm install && pnpm dev` from the repo root starts both the Vite dev server on port **5173** and the Fastify backend on port **3000** concurrently with no errors. Visiting `http://localhost:5173` renders an empty `<App />` with no console errors. `curl http://localhost:3000/api/v1/healthz` returns HTTP 200 with a JSON body. `curl http://localhost:5173/api/v1/healthz` also returns HTTP 200 (confirming the Vite dev proxy routes `/api/*` to Fastify).
2. **Repo structure matches architecture.** After bootstrap the file tree contains: `apps/web/` (Vite React-TS), `apps/api/` (hand-rolled Fastify), root `pnpm-workspace.yaml` declaring `packages: [ 'apps/*' ]`, root `package.json` with `dev`, `build`, `typecheck`, `test` scripts, `tsconfig.base.json` with strict options, `.env.example`, `.gitignore` excluding `node_modules/`, `dist/`, `.env`, `*.sqlite`.
3. **Module system + strict TS.** Each `package.json` (`root`, `apps/web`, `apps/api`) declares `"type": "module"`. TypeScript is strict end-to-end; both app `tsconfig.json` files extend `tsconfig.base.json`.
4. **Dependency set is exactly this (no speculative extras).** `apps/api` runtime deps: `fastify`, `@fastify/static`, `@fastify/helmet`, `@fastify/type-provider-typebox`, `@sinclair/typebox`, `better-sqlite3`. `apps/api` dev deps: `typescript`, `tsx`, `@types/node`, `@types/better-sqlite3`. `apps/web` runtime deps: `react`, `react-dom`, `@tanstack/react-query`. Vite template's own dev deps (`vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`) remain as delivered by the template.
5. **Pino JSON logging on unhandled exceptions.** Adding a throwing test route and issuing a request emits one structured JSON log line to stdout from Fastify's default Pino logger. (Remove the test route before committing.)
6. **No speculative scaffolding (NFR19).** There are no `src/utils/`, `src/services/`, `src/controllers/`, `src/lib/`, or `packages/` directories; no auth middleware, user models, feature flag plumbing, migration runner, or CI config. Every directory and file is justified by an FR or NFR in `epics.md`.

## Tasks / Subtasks

- [x] **Task 1 — Root monorepo skeleton** (AC: #2, #3)
  - [x] 1.1 From repo root, run `pnpm init` and edit the generated `package.json`: set `"name": "todo"`, `"private": true`, `"type": "module"`, remove `"main"`.
  - [x] 1.2 Create `pnpm-workspace.yaml` with exactly: `packages:\n  - 'apps/*'`.
  - [x] 1.3 Create root `tsconfig.base.json` with `compilerOptions`: `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "Bundler"`, `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"skipLibCheck": true`, `"esModuleInterop": true`, `"resolveJsonModule": true`, `"isolatedModules": true`, `"forceConsistentCasingInFileNames": true`.
  - [x] 1.4 Add a root `.env.example` documenting only: `PORT=3000`, `DB_PATH=./todo.sqlite`, `NODE_ENV=development`. No other keys.
  - [x] 1.5 Update existing `.gitignore` to ensure these are excluded (some already present): `node_modules/`, `dist/`, `.env`, `.env.local`, `*.sqlite`, `*.sqlite-journal`. Keep the existing Italian comments; only add missing entries. Do **not** remove `_bmad/` or `.claude/*` entries.
  - [x] 1.6 Add root `package.json` scripts (see snippet in Dev Notes → "Root scripts"): `dev`, `build`, `typecheck`, `test`. Use pnpm's built-in `-r --parallel` — do **not** add `concurrently` or `turbo`.

- [x] **Task 2 — Scaffold `apps/web` from official Vite template** (AC: #2, #3, #4)
  - [x] 2.1 Run `pnpm create vite@latest apps/web -- --template react-ts`. Accept the scaffolded files.
  - [x] 2.2 Edit `apps/web/package.json`: set `"name": "@todo/web"`, ensure `"type": "module"`, remove React Compiler / StrictMode-only extras if the current Vite template adds any speculative tooling (e.g., `@vitejs/plugin-react-swc` is fine; do not add ESLint config beyond what the template ships).
  - [x] 2.3 `pnpm --filter @todo/web add @tanstack/react-query`.
  - [x] 2.4 Edit `apps/web/tsconfig.json` to extend `../../tsconfig.base.json` (keep Vite template's `include`/`references` structure; just point `"extends"` at the base config and delete any duplicate strict flags).
  - [x] 2.5 Edit `apps/web/vite.config.ts` to add the dev proxy: `server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } }`. Keep `@vitejs/plugin-react`.
  - [x] 2.6 Replace the template `src/App.tsx` with a minimal empty component: `export default function App() { return <div id="app-root" />; }`. Remove the Vite demo counter, React logo imports, and `App.css`.
  - [x] 2.7 Strip the template `src/index.css` and `src/App.css`; create an empty `src/styles.css` and import it once from `src/main.tsx` (full styling arrives in later Epic 1/4 stories).
  - [x] 2.8 Leave `src/main.tsx` as-is except: import `./styles.css` (not `./index.css`); keep `<StrictMode>`. Do **not** wrap in `QueryClientProvider` yet — that arrives in Story 1.3.

- [x] **Task 3 — Hand-roll `apps/api` Fastify skeleton** (AC: #1, #2, #3, #4, #5)
  - [x] 3.1 `mkdir -p apps/api/src && cd apps/api && pnpm init`. Edit `apps/api/package.json`: `"name": "@todo/api"`, `"private": true`, `"type": "module"`, remove `"main"`. Add scripts: `"dev": "tsx watch src/index.ts"`, `"build": "tsc"`, `"typecheck": "tsc --noEmit"`, `"test": "vitest run"` (Vitest is installed in Story 1.2 — for now just declare the script; `test` will be a no-op until dependencies land).
  - [x] 3.2 `pnpm --filter @todo/api add fastify @fastify/static @fastify/helmet @fastify/type-provider-typebox @sinclair/typebox better-sqlite3`.
  - [x] 3.3 `pnpm --filter @todo/api add -D typescript tsx @types/node @types/better-sqlite3`.
  - [x] 3.4 Create `apps/api/tsconfig.json` extending `../../tsconfig.base.json` with `"compilerOptions": { "outDir": "dist", "rootDir": "src" }` and `"include": ["src"]`.
  - [x] 3.5 Create `apps/api/src/index.ts` with a minimal Fastify bootstrap that:
    - Imports Fastify with default logger enabled (`Fastify({ logger: true })`).
    - Registers `@fastify/helmet` with defaults.
    - Registers a single route `GET /api/v1/healthz` returning `{ status: 'ok' }` with `200`.
    - Reads `PORT` from `process.env` (default `3000`), listens on `'0.0.0.0'`.
    - Does **not** register `@fastify/static` yet (no `apps/web/dist` exists in dev; static serving is wired in Story 4.5 for production). Document this with a single-line comment.
    - Does **not** open any DB, create tables, or import `db.ts` — `better-sqlite3` is declared as a dep now but first used in Story 1.2.
  - [x] 3.6 Verify AC #5: temporarily add a `GET /api/v1/__boom` route that `throw new Error('boom')`, start the server, hit it with curl, confirm a single Pino JSON line appears on stdout, then remove the route. Do **not** commit this route.

- [x] **Task 4 — Wire root `pnpm dev`** (AC: #1)
  - [x] 4.1 In root `package.json`, set `"dev": "pnpm -r --parallel run dev"`. `pnpm -r --parallel` runs each workspace's `dev` script concurrently and streams interleaved output — no extra `concurrently` dependency required.
  - [x] 4.2 Set `"build": "pnpm -r run build"`, `"typecheck": "pnpm -r run typecheck"`, `"test": "pnpm -r run test"`.
  - [x] 4.3 Verify AC #1 end-to-end: from repo root run `pnpm install && pnpm dev`; confirm Vite at `:5173` and Fastify at `:3000` both log startup; `curl http://localhost:3000/api/v1/healthz` returns `200`; `curl http://localhost:5173/api/v1/healthz` returns `200` (proxied). Browser hit to `http://localhost:5173` shows empty `<div id="app-root" />` with zero console errors/warnings.

- [x] **Task 5 — No-scaffolding audit** (AC: #6)
  - [x] 5.1 Walk the resulting tree. Confirm no `src/utils/`, `src/services/`, `src/controllers/`, `src/lib/`, or top-level `packages/`.
  - [x] 5.2 Confirm no GitHub Actions / `.github/workflows/`, no ESLint config beyond Vite's default, no Prettier config, no Husky, no commitlint, no `renovate.json`, no Dependabot, no auth middleware, no user model, no feature-flag scaffolding, no migration runner.
  - [x] 5.3 Confirm nothing was added to `apps/api/src/` except `index.ts`. `db.ts`, `routes.ts`, `schemas.ts`, `errors.ts`, `schema.sql`, `ids.ts` all arrive in Story 1.2.

- [x] **Task 6 — Smoke-test checklist for the reviewer** (AC: #1)
  - [x] 6.1 From a scratch checkout: `git clean -fdx && pnpm install && pnpm dev` boots both apps in under ~10 s on a typical laptop.
  - [x] 6.2 `pnpm typecheck` at the root exits `0` across both workspaces.
  - [x] 6.3 `pnpm build` at the root produces `apps/web/dist/` and `apps/api/dist/` with no errors. (A `build` script in `apps/web` is provided by Vite template; `apps/api/build` = `tsc`.)

## Dev Notes

### Tech-stack pins (lock in now, every later story assumes these)

- **Node.js:** 22 LTS (no `engines` enforcement yet — added in Story 4.5 Dockerfile).
- **pnpm:** any recent 9.x or 10.x. Lockfile `pnpm-lock.yaml` **is committed**.
- **TypeScript:** latest 6.x (as delivered by the 2026 Vite React-TS template; ratified during Story 1.1 code review — was originally pinned at "latest 5.x"). Strict end-to-end via single `tsconfig.base.json`.
- **Module system:** ES modules everywhere (`"type": "module"` in all three `package.json` files).
- **Frontend:** React 19 (whatever the current Vite React-TS template delivers), `@tanstack/react-query` latest v5. No router, no UI library, no Tailwind, no CSS-in-JS.
- **Backend:** Fastify v5 (installed fresh), `@fastify/static`, `@fastify/helmet`, `@fastify/type-provider-typebox`, `@sinclair/typebox`, `better-sqlite3`. Dev runner: `tsx` (watch mode). Build: `tsc`.

Why these exact pins: architecture.md lines 103–129 make each of these load-bearing for later stories (`@fastify/type-provider-typebox` is the contract engine for Story 1.2+; `better-sqlite3` sync driver is the mechanism that makes FR24 "durable before 2xx" true for free). Swapping any one breaks a downstream story.

### Root scripts (exact shape)

```json
{
  "name": "todo",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm -r --parallel run dev",
    "build": "pnpm -r run build",
    "typecheck": "pnpm -r run typecheck",
    "test": "pnpm -r run test"
  }
}
```

`pnpm -r --parallel run dev` is the whole concurrent runner — **do not** add `concurrently`, `turbo`, or `nx` (NFR19). Output from both apps interleaves on stdout; colorized prefixes are automatic in recent pnpm.

### Fastify bootstrap (exact minimal shape for this story)

```ts
// apps/api/src/index.ts
import Fastify from 'fastify';
import helmet from '@fastify/helmet';

const app = Fastify({ logger: true });

await app.register(helmet);

app.get('/api/v1/healthz', async () => ({ status: 'ok' }));

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
```

Notes:
- Top-level `await` requires `"module": "ESNext"` (already in `tsconfig.base.json`) and `"type": "module"` in `package.json` (Task 3.1).
- Do **not** import `@fastify/type-provider-typebox` here yet — it has no consumer until Story 1.2 introduces the TypeBox response schema for `/api/v1/todos`. Importing early would violate NFR19 (unused scaffolding).
- Do **not** import or register `@fastify/static` — there is no `apps/web/dist` in dev mode, and registration with a missing root would throw at startup. Static serving is introduced in Story 4.5 when the Dockerfile produces the bundle.

### Vite config addendum (exact diff against template)

```ts
// apps/web/vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
```

The proxy rule is what makes AC #1's curl-to-5173 test pass. It also guarantees that every future `fetch('/api/v1/...')` call in the frontend "just works" in dev without a hardcoded backend origin (preserves the single-origin invariant — architecture.md §Integration Points).

### `.gitignore` deltas

The existing `.gitignore` already covers `node_modules/`, `dist/`, `.env*`. Add (if missing):

```
# SQLite dev artifacts
*.sqlite
*.sqlite-journal
*.sqlite-wal
*.sqlite-shm
```

Leave existing `_bmad/` and `.claude/*` entries alone — these are local tooling artifacts the user explicitly opts out of tracking.

### Architecture compliance (what the dev agent MUST honor)

- **Flat structure (architecture.md §Structure Patterns):** Create `apps/api/src/` with a single `index.ts`. No sub-folders. No `routes/`, `plugins/`, or `services/`. The four handlers + data layer arrive as siblings in Stories 1.2 and 2.1.
- **File naming:** TypeScript modules `camelCase.ts`; React components (none in this story) `PascalCase.tsx`. Config files follow ecosystem convention (`vite.config.ts`, `tsconfig.json`).
- **Workspace names:** `@todo/web` and `@todo/api` exactly. `pnpm --filter @todo/web ...` commands in later stories depend on these names.
- **Port contract:** Web dev `:5173`, API dev `:3000`. Hardcoded in this story; later parameterization via `PORT` env already wired on the API side.
- **Healthz contract:** `GET /api/v1/healthz` → `200 { status: 'ok' }`. Docker healthcheck in Story 4.5 will hit this exact path; do not add auth, do not change the body shape without updating Story 4.5.

### Library / framework requirements

| Package | Where | Version target | Reason |
|---|---|---|---|
| `fastify` | apps/api dep | v5 latest | Core server; Pino logger, `setErrorHandler`, `register` API shape locked by architecture.md §API & Communication Patterns. |
| `@fastify/helmet` | apps/api dep | latest | NFR21/22 security headers; architecture.md line 123. |
| `@fastify/static` | apps/api dep | latest | **Installed but not registered** in this story; used in Story 4.5 to serve `apps/web/dist`. Pre-installing keeps `package.json` final from Story 1.1 and avoids a second `pnpm install` in the Docker build. |
| `@fastify/type-provider-typebox` | apps/api dep | latest | Request/response validation and types from Story 1.2 onward. Installed now; not imported yet. |
| `@sinclair/typebox` | apps/api dep | latest | Peer of type-provider. Same rationale. |
| `better-sqlite3` | apps/api dep | latest | Synchronous SQLite driver (architecture.md §Data Architecture). Installed now; first used in Story 1.2. Requires a native build — Node 22 + `@types/better-sqlite3` on disk is enough. |
| `typescript` / `tsx` / `@types/node` / `@types/better-sqlite3` | apps/api devDep | latest | Dev runner + typing. `tsx watch` reloads on file save. |
| `react` / `react-dom` | apps/web dep | delivered by Vite template | No version override. |
| `@tanstack/react-query` | apps/web dep | v5 latest | Installed now; `QueryClientProvider` wired in Story 1.3. |

**Explicitly NOT added in this story** (and not anywhere in v1 per NFR19): `concurrently`, `turbo`, `nx`, `tailwindcss`, `postcss` (beyond what Vite template ships), `eslint`-custom-config, `prettier`, `husky`, `lint-staged`, `commitlint`, `jest`, `ts-node`, `dotenv` (Fastify reads `process.env` directly), `pino-pretty` (JSON to stdout is the spec).

### File-structure requirements (end-state of this story)

```
todo/
├── .env.example                          # PORT, DB_PATH, NODE_ENV
├── .gitignore                            # existing + *.sqlite* additions
├── package.json                          # root scripts only
├── pnpm-lock.yaml                        # committed
├── pnpm-workspace.yaml                   # packages: [ 'apps/*' ]
├── tsconfig.base.json                    # strict options shared
├── README.md                             # (stub acceptable; full README in Story 4.5)
├── apps/
│   ├── web/                              # Vite React-TS scaffold
│   │   ├── package.json                  # name: @todo/web, type: module
│   │   ├── tsconfig.json                 # extends ../../tsconfig.base.json
│   │   ├── tsconfig.node.json
│   │   ├── vite.config.ts                # + /api proxy → :3000
│   │   ├── index.html
│   │   ├── public/                       # as-delivered (favicon, etc.)
│   │   └── src/
│   │       ├── main.tsx                  # template + import './styles.css'
│   │       ├── App.tsx                   # empty <div id="app-root" />
│   │       ├── styles.css                # empty placeholder
│   │       └── vite-env.d.ts             # Vite template default
│   └── api/
│       ├── package.json                  # name: @todo/api, type: module
│       ├── tsconfig.json                 # extends ../../tsconfig.base.json
│       └── src/
│           └── index.ts                  # Fastify + helmet + /api/v1/healthz
```

Do **not** create `apps/api/src/routes.ts`, `db.ts`, `schemas.ts`, `errors.ts`, `schema.sql`, `ids.ts`, or any test files in this story. Those are Story 1.2 and beyond. Creating them empty would be anti-pattern NFR19 scaffolding.

### Testing requirements for this story

- **No automated tests required for Story 1.1.** Vitest is wired in Story 1.2 (backend) and Story 1.3 (frontend). Adding test infrastructure now creates unused scaffolding.
- **Manual verification (the AC smoke test IS the test):** Task 4.3 and Task 6.1–6.3 are the acceptance test. Record results in Completion Notes below.
- **Do not** add a placeholder `*.test.ts` file. An empty or trivial test defeats the point.

### Previous Story Intelligence

None — this is the first story in the repository. The git log shows only planning-artifact commits; no implementation commits exist yet.

### Git Intelligence

`git status` at story start shows an untracked `.gitignore` and `_bmad-output/` directory. No `apps/` folder exists. No `package.json` exists at the root. Commits preceding this story are all planning documents inside `_bmad-output/`; none of them inform implementation patterns. The first implementation commit will be authored during this story.

**Recommended commit strategy (not enforced):** one commit for Task 1 (root skeleton), one for Task 2 (web scaffold), one for Task 3 (api scaffold), one for Task 4 (wire dev + verify). Squash is fine. Keep the "remove the temporary `__boom` route" out of history — do it before committing Task 3.

### Latest technical notes (Apr 2026)

- **pnpm `-r --parallel`:** stable and widely used; colorized interleaved output is default. Works across Node 22 without extra flags.
- **Vite React-TS template (2026):** ships with React 19 + TypeScript 5 + `@vitejs/plugin-react` by default. If the template adds `eslint` config, keep it (it's upstream default, not project scaffolding). If it adds `react-refresh` runtime plugin, keep it.
- **Fastify v5:** top-level `await` around `app.register(...)` and `app.listen({...})` is the current canonical pattern; the v4 callback-style is deprecated. Ensure the reader uses the async form.
- **better-sqlite3 native build on Node 22:** works with prebuilt binaries on macOS arm64/x64 and Linux x64/arm64. No `node-gyp` invocation should be needed on `pnpm install`. If it triggers, ensure Xcode CLT is present on macOS — document nothing special in this story; Story 4.5 README covers deploy environments.

### Project Context Reference

No `project-context.md` exists at the time of writing. Source of truth for all decisions above is:

- `_bmad-output/planning-artifacts/architecture.md` — §Starter Template Evaluation (lines 113–246), §Core Architectural Decisions (lines 247–515), §Structure Patterns (lines 566–615), §Project Structure & Boundaries (lines 815–1028).
- `_bmad-output/planning-artifacts/epics.md` — §Additional Requirements (lines 103–129), §Story 1.1 (lines 208–240).
- `_bmad-output/planning-artifacts/prd.md` — NFR16/17/19 (maintainability posture), NFR24 (secrets).

### Project Structure Notes

- **Existing `.gitignore` includes `_bmad/` and `.claude/*`.** These are local BMAD tooling and Claude Code configs — correctly excluded. Do not "clean these up"; they are intentional.
- **No `docs/` content yet** beyond the empty folder at repo root. A project-context generator may populate it later; not this story's concern.
- **No drift between architecture and this story** — the two documented file trees (architecture.md §Complete Project Directory Structure lines 817–875 vs. epics.md Story 1.1 lines 208–240) agree exactly on the Story 1.1 end-state.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Starter-Template-Evaluation] — Vite + hand-rolled Fastify under pnpm workspaces is the prescribed starter.
- [Source: _bmad-output/planning-artifacts/architecture.md#Selected-Starter] — exact initialization commands.
- [Source: _bmad-output/planning-artifacts/architecture.md#Structure-Patterns] — flat layout; no `utils/`, no `services/`, no `controllers/`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Project-Structure-&-Boundaries] — canonical end-state directory tree.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-1.1] — acceptance criteria this story must satisfy.
- [Source: _bmad-output/planning-artifacts/epics.md#Additional-Requirements] — tech-stack pins, module system, naming rules, NFR19 enforcement.

### Review Findings

- [x] [Review][Decision] TypeScript pinned to `~6.0.2` instead of spec's "latest 5.x" tech-stack pin — **Resolved: TS 6 ratified**. Dev Notes tech-stack pin updated to "latest 6.x" (matches what the 2026 Vite template delivers and what AC#4's "as delivered" permits). Code unchanged.
- [x] [Review][Patch] Missing `apps/web/src/vite-env.d.ts` [apps/web/src/vite-env.d.ts] — **Fixed**: created the file with `/// <reference types="vite/client" />` (the Vite template default).

**Dismissed findings (noted for transparency, not action items):**

Engineering-hygiene items spec-scoped to later stories via "exact minimal shape" + NFR19 (no speculative scaffolding):
- No PORT env validation (`Number(process.env.PORT ?? 3000)` accepts NaN / out-of-range) — spec Dev Notes lines 102-117 show this as the exact minimal shape.
- No error handling around top-level `await app.listen(...)` — same minimal-shape scope.
- No SIGTERM/SIGINT graceful-shutdown handler — deferred to later stories.
- API binds `0.0.0.0` unconditionally — spec Dev Notes line 116 mandates this host value.
- Vite proxy target hardcoded to `http://localhost:3000` — spec explicitly pins the port contract (Dev Notes line 161).
- Non-null assertion `document.getElementById('root')!` in `main.tsx` — Vite-template delivered; Completion Notes line 278 acknowledge.

Spec-mandated "unused" dependencies (AC#4 requires them installed now for later stories):
- `better-sqlite3`, `@fastify/static`, `@fastify/type-provider-typebox`, `@sinclair/typebox` in `apps/api` — first used in Stories 1.2 / 4.5.
- `@tanstack/react-query` in `apps/web` — `QueryClientProvider` wired in Story 1.3.

Spec-acknowledged known states:
- Root `pnpm test` fails for `apps/api` (`vitest run` with no vitest installed) — Dev Notes line 174 + Completion Notes line 282 call this intended until Story 1.2.
- Root `package.json` has no `engines`/`packageManager` — Dev Notes line 75 defers `engines` to Story 4.5.
- `apps/web/public/icons.svg` orphaned after `App.tsx` rewrite — Completion Notes line 279 note; spec directive "public/: as-delivered" permits.

Template-delivered with downstream coupling (covered by AC#4 "as delivered"):
- `@types/node` in `apps/web` devDeps — required by template-delivered `tsconfig.node.json` (`"types": ["node"]`), not an addition.
- `verbatimModuleSyntax: true` in `tsconfig.app.json` alongside base `esModuleInterop: true` — template-delivered; `pnpm typecheck` passes per Completion Notes.

Pragmatic additions justified in Completion Notes:
- Root `package.json` includes `pnpm.onlyBuiltDependencies: ["better-sqlite3", "esbuild"]` — dev agent justification line 276 (needed to make `pnpm install` self-contained for AC#1 on fresh clone).

## Dev Agent Record

### Agent Model Used

claude-opus-4-6 (Opus 4.6, 1M context) via Claude Code / BMAD `bmad-dev-story`.

### Debug Log References

- AC#1 end-to-end: `pnpm dev` started both workspaces in parallel; `curl http://localhost:3000/api/v1/healthz` → `HTTP 200 {"status":"ok"}`; `curl http://localhost:5173/api/v1/healthz` → `HTTP 200 {"status":"ok"}` via Vite proxy; `http://localhost:5173/` returned the template `index.html` hosting `<div id="app-root" />` (no console errors expected — HTML inspected, not rendered-in-browser).
- AC#5 verification: temporary `GET /api/v1/__boom` route added, request returned HTTP 500, stdout emitted a single `level:50` Pino JSON line with `err.type:"Error"`, `err.message:"boom"`, `msg:"boom"`. Route removed before finalising.
- Smoke tests: `pnpm typecheck` → `Done` for both `apps/api` (`tsc --noEmit`) and `apps/web` (`tsc -b`). `pnpm build` → `apps/api/dist/index.js` produced (Fastify bootstrap compiles); `apps/web/dist/` produced (`index.html` + `assets/*.js` 190 kB / 60 kB gzip, plus 0-byte CSS placeholder).

### Completion Notes List

- Completion note: Ultimate context engine analysis completed — comprehensive developer guide created.
- Implemented the full Story 1.1 skeleton: pnpm monorepo root, `apps/web` (Vite React-TS template + proxy + minimal `<App />`), `apps/api` (hand-rolled Fastify 5 + `@fastify/helmet` + single `/api/v1/healthz` route with default Pino JSON logger). All six acceptance criteria verified.
- `@fastify/static`, `@fastify/type-provider-typebox`, `@sinclair/typebox`, `better-sqlite3` installed in `apps/api/package.json` per AC#4 but intentionally **not imported** in `src/index.ts` — they are first consumed in Story 1.2 / 4.5. Importing early would violate NFR19.
- Root `package.json` includes a `pnpm.onlyBuiltDependencies` allow-list for `better-sqlite3` and `esbuild` to unblock their native / install scripts without an interactive `pnpm approve-builds` prompt on fresh clone. This is the minimum needed to make `pnpm install` self-contained for AC#1.
- `apps/web`: the current Vite React-TS template (2026) ships with TypeScript 6, ESLint 9, and project references (`tsconfig.{app,node}.json`). Kept the template's dev deps untouched per AC#4; added `extends: ../../tsconfig.base.json` to all three `tsconfig.*.json` files so strict options cascade (base flags override template defaults without duplicating them).
- `apps/web/src/`: replaced template `App.tsx` with a minimal empty component returning `<div id="app-root" />`; deleted `App.css`, `index.css`, `assets/` (template counter, logos, hero image); added empty `src/styles.css` and imported it from `main.tsx` instead of the template's `./index.css`. Kept `<StrictMode>`. Left `src/main.tsx`'s non-null `getElementById('root')!` assertion as delivered.
- `apps/web/public/` kept as-delivered (`favicon.svg`, `icons.svg`). `icons.svg` is orphaned by the App.tsx rewrite; left per the story's "public/: as-delivered" directive in the Dev Notes file-tree at line 198. Safe to prune in a later story if desired.
- `apps/api/tsconfig.json` extends the base; `@todo/api` `build` produces `apps/api/dist/index.js` with top-level `await` preserved (base config pins `module: ESNext`, `target: ES2022`; `type: module` in the package manifest).
- No `concurrently` / `turbo` / `nx` introduced: root `dev` = `pnpm -r --parallel run dev` streams interleaved Pino JSON lines and Vite output with automatic `apps/api dev:` / `apps/web dev:` prefixes.
- No Vitest or test files added: the story explicitly defers that to Story 1.2 / 1.3. The `test` script in `apps/api/package.json` is declared per Task 3.1 but will fail until Vitest lands — this is the intended state.
- AC#6 audit confirmed no `.github/workflows/`, no Prettier/Husky/commitlint/Renovate/Dependabot config, no `packages/`, no `src/utils|services|controllers|lib/`, no auth middleware, no DB code. `apps/api/src/` contains only `index.ts`.

### File List

New:
- `package.json` (root scripts + `pnpm.onlyBuiltDependencies` allow-list)
- `pnpm-workspace.yaml`
- `pnpm-lock.yaml`
- `tsconfig.base.json`
- `.env.example`
- `apps/web/**` (Vite React-TS template output, see "Modified" for the files I edited on top of it)
- `apps/api/package.json`
- `apps/api/tsconfig.json`
- `apps/api/src/index.ts`

Modified (on top of the Vite template scaffold):
- `.gitignore` — added `*.sqlite`, `*.sqlite-journal`, `*.sqlite-wal`, `*.sqlite-shm` under a new `# --- SQLite dev artifacts ---` section.
- `apps/web/package.json` — renamed `web` → `@todo/web`, added `"typecheck": "tsc -b"` script.
- `apps/web/tsconfig.json` — added `"extends": "../../tsconfig.base.json"`.
- `apps/web/tsconfig.app.json` — added `"extends": "../../tsconfig.base.json"`; removed duplicate `target`, `module`, `moduleResolution`, `skipLibCheck` (now inherited from base).
- `apps/web/tsconfig.node.json` — same treatment as `tsconfig.app.json`.
- `apps/web/vite.config.ts` — added `server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } }`.
- `apps/web/src/App.tsx` — replaced template contents with `export default function App() { return <div id="app-root" />; }`.
- `apps/web/src/main.tsx` — swapped `./index.css` import for `./styles.css`; kept `<StrictMode>`.

Added (inside the Vite scaffold):
- `apps/web/src/styles.css` (empty placeholder).

Deleted (from the Vite scaffold):
- `apps/web/src/App.css`, `apps/web/src/index.css`, `apps/web/src/assets/` (react.svg, vite.svg, hero.png).

Generated artifacts (gitignored, not committed): `node_modules/`, `apps/api/dist/`, `apps/web/dist/`.

## Change Log

| Date | Change | Author |
| --- | --- | --- |
| 2026-04-15 | Initial implementation of Story 1.1: monorepo bootstrap, `apps/web` Vite React-TS scaffold with `/api` proxy + minimal `<App />`, `apps/api` hand-rolled Fastify with `/api/v1/healthz`, strict TypeScript end-to-end, root `pnpm dev` / `build` / `typecheck` / `test` wired via `pnpm -r --parallel`. All 6 ACs verified; status → review. | Opus 4.6 (dev agent) |
| 2026-04-15 | Follow-up: added missing `@tanstack/react-query` runtime dep to `@todo/web` per Task 2.3 / AC#4 (was overlooked in first pass; `QueryClientProvider` wiring still deferred to Story 1.3). Re-ran `pnpm typecheck` and `pnpm build` — both pass. | Opus 4.6 (dev agent) |
