---
stepsCompleted:
  - step-01-init
  - step-02-context
  - step-03-starter
  - step-04-decisions
  - step-05-patterns
  - step-06-structure
  - step-07-validation
  - step-08-complete
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/product-brief.md
workflowType: 'architecture'
project_name: 'todo'
user_name: 'Gabrieleminafra'
date: '2026-04-15'
lastStep: 8
status: 'complete'
completedAt: '2026-04-15'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
28 FRs across 7 categories define a small, synchronous CRUD surface over a single
resource (`todo`) with four user-facing verbs (create, list, toggle-complete,
delete). The most architecturally consequential FRs are:

- **FR12 / FR24:** backend is authoritative; mutations are durable before 2xx.
  Rules out async write-behind persistence strategies.
- **FR14–FR18:** optimistic UI with per-item reconciliation and input
  preservation on failure. The only non-trivial client correctness concern.
- **FR20–FR25:** REST-shaped API with create / list / toggle / delete and a
  structured error contract (code + user-safe message).

**Non-Functional Requirements:**
24 NFRs. The ones that actively constrain stack and structure:

- **Performance:** NFR3 (<1.5 s FMP on 4G, 100-todo payload) and NFR4
  (<150 KB gz bundle) constrain frontend framework choice toward lean options.
  NFR1 (<100 ms feedback) mandates optimistic UI.
- **Reliability:** NFR5–NFR9 codify durability-before-success, isolation of
  per-item failures, and input preservation through transient errors.
- **Maintainability:** NFR16 (30-min comprehension) and NFR19 (no speculative
  scaffolding) actively gate against over-engineered layering. NFR17/NFR18
  require trivial local setup and deploy. NFR20 requires auth-ready API shapes
  without shipping auth.
- **Accessibility:** NFR10–NFR15 mandate WCAG 2.1 AA across the full v1 surface,
  forcing semantic HTML, keyboard operability, visible focus, and color-
  independent state indication.
- **Security:** HTTPS in hosted environments (NFR21), no raw errors leaking
  (NFR22), input validation + safe rendering (NFR23), no secrets in repo/bundle
  (NFR24). No auth in v1.

**Scale & Complexity:**
Low. Greenfield web_app, general domain, single-user, single-tenant, no
regulated data.

- Primary domain: full-stack web (SPA + HTTP JSON API + durable store)
- Complexity level: low
- Estimated architectural components: 3 (frontend SPA, backend API,
  persistence store), optionally collapsed to a single deployable surface.

### Technical Constraints & Dependencies

- **Rendering model locked to SPA.** No SSR, no hydration, no per-route HTML
  generation. Frameworks may be used but their SSR modes are not.
- **Browser support:** latest two majors of Chrome/Firefox/Safari/Edge,
  ES2022+, modern CSS (Grid, Flexbox, custom properties). No IE. No polyfills
  beyond framework defaults.
- **No real-time tier.** No websockets, no SSE, no cross-tab/cross-device sync.
- **No authentication surface in v1** — but API paths and response shapes must
  not leak or assume anonymous identity, so auth can be added later without
  changing endpoints (NFR20).
- **Deployment envelope:** single full-stack developer, single documented
  command for local, single command or minimal hosted-platform config for
  deploy. Biases toward single-process deployables over containerized
  multi-service topologies.
- **No external integrations.** No third-party APIs, no analytics, no auth
  providers, no email/notification services.

### Cross-Cutting Concerns Identified

- **Optimistic UI + reconciliation:** the frontend's state model must represent
  per-item sync status (idle / pending / failed) and preserve in-flight user
  input through failures. Rollback vs. sync-flag is a decision to make
  explicitly, not implicitly.
- **Error contract:** structured JSON errors (code + user-safe message, FR25)
  cross the wire and are surfaced inline by the client (FR16, FR19). Both
  tiers must agree on the shape, and the client must never expose raw server
  errors.
- **Accessibility conformance:** WCAG 2.1 AA is a whole-surface NFR (NFR10),
  not a per-component checklist. Pushes toward semantic-HTML-first component
  choices and away from heavy design-system libraries that ship inaccessible
  primitives.
- **Build / bundle discipline:** the 150 KB gz budget (NFR4) is a standing
  constraint on every frontend dependency added. Framework choice, component
  library, and client-side routing all trade against it.
- **Local dev + deploy ergonomics:** every architectural layer must justify
  itself against NFR17/NFR18 — each additional service or tool increases
  onboarding and deploy cost.
- **Forward-compatibility for auth/multi-user (NFR20):** API paths and
  response envelopes must be shape-compatible with a future authenticated,
  multi-user version without breaking changes.

## Starter Template Evaluation

### Primary Technology Domain

Full-stack web application: SPA frontend + HTTP JSON API + embedded durable
store, deployed as a single containerized service via docker-compose.

### Technical Preferences (user-provided)

- Language: TypeScript (frontend and backend)
- Frontend: React
- Backend: Fastify (Node.js)
- Persistence: SQLite
- Deployment: self-hosted, docker-compose
- Repo layout: monorepo

### Starter Options Considered

**Rejected — opinionated full-stack starters:**

- `create-t3-app` — couples to Next.js (violates SPA-only posture per PRD),
  ships NextAuth (violates NFR19: no auth scaffolding in v1), Prisma is
  disproportionate for a 1-table schema.
- Community "Fastify fullstack" starters (e.g., DriftOS fastify-starter) —
  ship Prometheus/Grafana/ORM/orchestrator layers that are Phase 2/3
  scaffolding in our framing.
- `fastify-cli generate-typescript` — imposes `routes/ / plugins/ / services/`
  autoloading conventions sized for large apps; for 4 endpoints this adds
  navigation and indirection cost against NFR16 (30-min comprehension) and
  NFR19 (no unused scaffolding).

**Rejected — deployment variants:**

- Two-service compose (nginx + api): adds nginx configuration, an extra
  container, and cross-origin plumbing for no measurable benefit at this
  scope. Revisit only if static asset traffic ever warrants a CDN/edge
  separation.

**Selected — compose two minimal canonical starters under pnpm workspaces:**

- `pnpm create vite@latest web -- --template react-ts` for the frontend
- Hand-rolled minimal Fastify + TypeScript app for the backend
- `pnpm-workspace.yaml` at the root defines the workspace; no Turborepo/Nx

### Selected Starter: Vite React-TS + hand-rolled Fastify under pnpm workspaces

**Rationale for Selection:**

Two canonical, minimally opinionated scaffolds wired together with a ~15-line
pnpm workspace configuration. This ships *less* scaffolding than any prebuilt
full-stack starter, directly honoring NFR19 ("no scaffolding not exercised by
an FR"). Every file in the repo is justifiable against an FR or NFR.

**Initialization Commands:**

```bash
# 1. Create monorepo root
mkdir todo && cd todo
pnpm init

# 2. Add workspace manifest (pnpm-workspace.yaml)
#    packages:
#      - 'apps/*'

# 3. Scaffold frontend (React + TS via official Vite template)
pnpm create vite@latest apps/web -- --template react-ts

# 4. Scaffold backend (hand-rolled — no generator)
mkdir -p apps/api/src
cd apps/api
pnpm init
pnpm add fastify @fastify/static better-sqlite3
pnpm add -D typescript tsx @types/node @types/better-sqlite3

# 5. Add root Dockerfile (multi-stage: build web, copy dist into api image)
#    and docker-compose.yml (single service + named volume for sqlite db file)
```

**Architectural Decisions Provided by Starter / Locked at Init:**

**Language & Runtime:**
- TypeScript strict mode (Vite template ships strict-ish tsconfig; api tsconfig
  should also be strict).
- Node.js LTS (current: Node 22 LTS).
- ES modules end-to-end (`"type": "module"` in each package.json).

**Styling Solution:**
- Deferred to architecture decisions step. Vite template ships plain CSS;
  Tailwind / CSS Modules / vanilla-extract are all live candidates under the
  NFR4 bundle budget.

**Build Tooling:**
- **Frontend:** Vite (Rollup underneath) for dev server + prod build.
  Tree-shaking and code-splitting on by default; critical to hit NFR4.
- **Backend:** `tsx` for dev (watch mode), `tsc --noEmit` for typecheck,
  and either `tsc` emit or `esbuild` for production build. Decided later.

**Testing Framework:**
- Deferred. Likely **Vitest** (frontend — shares Vite config, fast) and
  **Node test runner** or **Vitest** for backend. Chosen in a later step.

**Code Organization:**
- Monorepo root: `pnpm-workspace.yaml`, root `package.json` with shared
  scripts, root `Dockerfile` + `docker-compose.yml`.
- `apps/web/` — Vite-standard layout (`src/`, `index.html`, `vite.config.ts`).
- `apps/api/` — minimal layout: `src/index.ts` (Fastify bootstrap),
  `src/routes.ts` (4 handlers), `src/db.ts` (SQLite setup + queries).
  Flat rather than layered because 4 endpoints don't justify layering.
- No shared `packages/` in v1. If the API contract types later need to be
  shared with the frontend, introduce `packages/shared-types/` at that time
  — not preemptively.

**Development Experience:**
- `pnpm dev` at root runs both web (Vite dev server) and api (tsx watch)
  concurrently.
- Vite's HMR for the frontend; `tsx watch` for backend reload.
- Single-command onboarding (NFR17): `pnpm install && pnpm dev` after
  `git clone`.

### Deployment Shape (locked by starter choice)

- **Single Docker image** built from a multi-stage Dockerfile:
  - Stage 1: install + `pnpm build` in `apps/web` → produces `dist/`.
  - Stage 2: install + `pnpm build` in `apps/api`, copy `apps/web/dist` into
    the image at a known path.
  - Runtime: `node apps/api/dist/index.js` starts Fastify, which serves the
    API under `/api/*` and the static bundle under `/*` via `@fastify/static`.
- **docker-compose.yml** defines one service + one named volume mounted at
  the SQLite file path. Single command deploy: `docker compose up -d`.
- Single origin removes CORS; frontend calls `/api/todos` with relative URLs.

**Note:** Project initialization using the commands above should be the first
implementation story.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (block implementation):**
- Data schema and ID strategy
- API shape (paths, verbs, response/error envelopes)
- State management approach (optimistic UI reconciliation)
- Container topology and volume/persistence layout

**Important Decisions (shape architecture):**
- Validation library (TypeBox) — couples API types and runtime validation
- Styling approach (plain CSS) — governs bundle budget + component story
- Absence of ORM — governs how DB access looks throughout the backend

**Deferred Decisions (post-MVP):**
- Authentication mechanism (not in v1 per PRD; API shape kept auth-ready)
- Rate limiting (no NFR; single-user v1)
- OpenAPI/Swagger documentation (API is not a public surface in v1)
- Automated backup strategy (manual SQLite `.backup` documented for v1)
- CI/CD pipeline (not an NFR; post-v1 add)
- Migration framework (not needed for 1-table schema; added when schema evolves)

### Data Architecture

**Database:** SQLite (user preference), accessed via `better-sqlite3` (synchronous
native driver; current 2026 production choice over the still-experimental
`node:sqlite`).

**Schema (embedded at `apps/api/src/schema.sql`, executed on startup):**

```sql
CREATE TABLE IF NOT EXISTS todos (
  id          TEXT    PRIMARY KEY,
  text        TEXT    NOT NULL,
  completed   INTEGER NOT NULL DEFAULT 0,  -- 0 = active, 1 = completed
  created_at  INTEGER NOT NULL              -- unix ms
);
CREATE INDEX IF NOT EXISTS idx_todos_created_at ON todos(created_at DESC);
```

**ID strategy:** UUIDv7 generated in the API layer. Sortable by creation time,
forward-compatible with future multi-user merge scenarios. No auto-increment
integers — avoids leaking enumerable IDs when/if the API becomes public.

**Migrations:** Single embedded `schema.sql` executed on startup via
`CREATE TABLE IF NOT EXISTS`. No migration framework in v1 (NFR19). Upgrade
path: introduce numbered SQL files + a tiny runner when the first real schema
change lands.

**Query layer:** Raw parameterized SQL via `db.prepare('...').run(...)` and
`.all(...)`. No ORM, no query builder. Four queries total; types authored by
hand in `apps/api/src/types.ts`.

**Input validation:** TypeBox via `@fastify/type-provider-typebox`. Schemas are
authored once per endpoint and serve three roles simultaneously: request
validation, response validation (in dev), and TypeScript types via
`Static<typeof Schema>`. NFR23 satisfied by schema-level bounds on `text`
length and shape enforcement.

**Caching:** None.

### Authentication & Security

**Authentication:** Not in v1 (PRD). API paths and response envelopes avoid any
assumption of identity so auth can be added without URL changes (NFR20).

**CORS:** Not configured. Single-origin deploy (Fastify serves both the static
bundle and `/api/v1/*`). In dev, Vite proxies `/api/*` → Fastify dev server
(`vite.config.ts` `server.proxy`), preserving the single-origin invariant.

**Security headers:** `@fastify/helmet` with defaults.

**HTTPS:** Terminated at an external reverse proxy (user's choice — Caddy /
nginx / Cloudflare). The compose service itself speaks plain HTTP on an
internal port. Documented in README.

**XSS:** React's JSX auto-escaping is the only rendering path; no
`dangerouslySetInnerHTML` anywhere. TypeBox bounds on `text` length guard
against storage abuse.

**Rate limiting:** Skipped in v1.

**Secrets:** No runtime secrets in v1 (no external services). Env vars are
operational only (`PORT`, `DB_PATH`, `NODE_ENV`). `.env.example` committed,
`.env` gitignored (NFR24).

### API & Communication Patterns

**Style:** REST JSON over HTTPS (HTTPS provided by external reverse proxy in
deploy; HTTP in dev).

**Base path:** `/api/v1/` — versioning shipped from day one to honor NFR20's
forward-compatibility requirement without future rename churn.

**Endpoints:**

| Verb   | Path                     | Purpose                       | FR      |
|--------|--------------------------|-------------------------------|---------|
| GET    | `/api/v1/todos`          | List todos (created_at DESC)  | FR21, FR6 |
| POST   | `/api/v1/todos`          | Create todo                   | FR20    |
| PATCH  | `/api/v1/todos/:id`      | Update completion status      | FR22    |
| DELETE | `/api/v1/todos/:id`      | Delete todo                   | FR23    |
| GET    | `/api/v1/healthz`        | Liveness (docker healthcheck) | —       |

`PATCH` chosen over `PUT` because toggle is a partial update. Shape supports
future partial updates (e.g., edit text) without a breaking change.

**Response envelopes:**

- **Success (single todo):** `{ "id": "...", "text": "...", "completed": false, "createdAt": 1723948800000 }`
- **Success (list):** `{ "todos": [ ... ] }`
- **Error (all failures):** `{ "error": { "code": "VALIDATION_ERROR", "message": "Text must be between 1 and 500 characters." } }`

Bare objects on success keep payloads small and obvious. Only errors are
wrapped, so the client's error-detection branch is `response.error != null`
— unambiguous.

**Error code enumeration (v1):**

- `VALIDATION_ERROR` — request failed schema validation (400)
- `NOT_FOUND` — referenced todo does not exist (404)
- `INTERNAL_ERROR` — unexpected server failure (500)

`message` is always user-safe (no stack traces, no internal identifiers,
NFR22). Expanded only when a new client-observable failure mode arises.

**Durability contract:** `POST` / `PATCH` / `DELETE` return `2xx` only after
the SQLite write has committed (FR24, NFR5). `better-sqlite3` is synchronous,
so "return 2xx after successful `.run()`" is the default — no explicit
transaction gymnastics required for single-row mutations.

**Logging:** Fastify default (Pino) at `info`, JSON to stdout. Captured by
Docker.

**Documentation:** No OpenAPI/Swagger in v1 (PRD: API is an implementation
detail, not a public surface). Endpoint contract lives in the TypeBox schemas
and in this document.

### Frontend Architecture

**React:** Latest stable (React 19 line).

**Routing:** None. Single view.

**State management:**

- **Server state:** `@tanstack/react-query` for all todo reads and mutations.
  Handles loading/error states (FR9, FR16), optimistic mutation with rollback
  (FR14, FR16, Journey 3), per-mutation isolation (FR18), and cache
  invalidation after success. This library is selected specifically because
  the PRD flags optimistic-UI reconciliation as the project's one non-trivial
  correctness risk.
- **Local input state:** plain `useState` for the "new todo" text field.
  Preserves typed text through create failures (FR17) by clearing the input
  only in the `onSuccess` callback of the create mutation.

**Optimistic UI pattern (per mutation):**

1. `onMutate`: snapshot current cache, apply optimistic update, return
   snapshot as rollback context.
2. `mutationFn`: issues the HTTP call.
3. `onError`: restores the snapshot, surfaces an inline toast/inline message
   identifying which todo and which operation failed (FR16, FR19). Input text
   is preserved (not cleared).
4. `onSuccess`: for create, clear the input field; for all, invalidate the
   todos query to reconcile with the server (optional — optimistic state is
   already correct on success).
5. `onSettled`: no-op by default.

**Styling:** Plain CSS + CSS variables in a single `apps/web/src/styles.css`.
No Tailwind, no CSS-in-JS, no component library. Budget-friendly (NFR4),
WCAG-friendly (semantic HTML is not fighting a component library's defaults).

**Components:** Hand-rolled semantic HTML — `<form>` with a labeled `<input>`,
`<ul>` / `<li>`, `<input type="checkbox">` for completion, `<button>` for
delete. No Radix, Headless UI, or shadcn.

**Accessibility execution:**
- Semantic elements carry roles natively (NFR11, NFR14).
- Visible `:focus-visible` styles on every interactive element (NFR12).
- Contrast palette chosen to meet 4.5:1 text / 3:1 non-text (NFR13); verified
  with axe-core in CI or manually for v1.
- Completion status conveyed via both strikethrough typography AND an
  accessible name / aria-label (NFR14, FR28).
- Tap targets ≥ 44×44 CSS px on interactive controls (NFR15).

**Bundle budget enforcement:**
- `rollup-plugin-visualizer` or `vite-bundle-visualizer` available in dev.
- CI script (post-v1, but recorded here) fails if `apps/web/dist/**/*.{js,css}`
  gzipped total exceeds 150 KB. Makes NFR4 testable, not aspirational.

**Testing:** Vitest + React Testing Library for the frontend; Node test runner
or Vitest for the backend. Test selection rules are set in step 5.

### Infrastructure & Deployment

**Container topology:** Single service `todo` in `docker-compose.yml`.
Multi-stage Dockerfile:

- **Stage 1 (builder, `node:22`):** installs pnpm workspace, builds
  `apps/web` (`vite build`) and `apps/api` (`tsc` or `tsx`-to-`esbuild`).
  Full Node image avoids native-module build issues for `better-sqlite3`.
- **Stage 2 (runtime, `node:22-alpine`):** copies `apps/api/dist`,
  `apps/api/node_modules` (production only), `apps/api/src/schema.sql`, and
  `apps/web/dist` into the image. Runs `node apps/api/dist/index.js`.

**Volume:** Named volume `todo-data` mounted at `/data`. SQLite file path is
`/data/todo.sqlite` via `DB_PATH` env var.

**Static serving:** Fastify serves the built frontend via `@fastify/static`
from the image's `apps/web/dist` directory. API under `/api/v1/*`, everything
else falls through to `index.html` (SPA fallback).

**HTTPS:** External reverse proxy (user-provided — Caddy, nginx, Cloudflare
Tunnel, etc.). The compose service exposes plain HTTP on a single internal
port. README documents the expected upstream contract.

**Healthcheck:** Compose `healthcheck:` hits `GET /api/v1/healthz` every 30s;
two consecutive failures trigger restart.

**Config:**
- `PORT` (default 3000)
- `DB_PATH` (default `/data/todo.sqlite`)
- `NODE_ENV` (`production` in container)
- `.env.example` committed; `.env` gitignored.

**Logs:** Pino JSON → stdout → Docker log driver. No external log aggregation
in v1.

**Observability:** Logs only. No metrics, no tracing, no APM.

**Backup:** Documented manual procedure in README
(`docker compose exec todo sqlite3 /data/todo.sqlite .backup /data/backup.sqlite`).
No automated backup in v1.

**CI/CD:** Deferred. Recommended post-v1 workflow: typecheck + test + bundle
budget check on PRs.

### Decision Impact Analysis

**Implementation sequence (unblocks each next step):**

1. Scaffold monorepo: `pnpm init`, `pnpm-workspace.yaml`, `apps/web` via
   Vite template, `apps/api` hand-rolled. Root `package.json` scripts for
   concurrent dev.
2. Define TypeBox schemas and API types in `apps/api` — these are the
   contract everything else codes against.
3. Implement backend: `db.ts` (schema-on-startup + prepared statements),
   `routes.ts` (4 handlers), `index.ts` (Fastify bootstrap + `@fastify/static`
   + helmet + Vite dev proxy target).
4. Implement frontend: TanStack Query setup, single `<App />` view with
   list + input + item component, plain CSS with accessible focus/contrast.
5. Dockerfile + docker-compose.yml + README deploy instructions.
6. Bundle-size check and accessibility pass.

**Cross-component dependencies:**

- TypeBox schemas in the backend define the wire shape; the frontend types
  are hand-mirrored in `apps/web/src/api.ts` (no shared package in v1 per
  NFR19). If drift becomes real, introduce `packages/shared-types/`.
- Error code enumeration is shared knowledge between `routes.ts` and the
  frontend's error-display logic. Kept as a string union literal in both
  places; flagged as a candidate for the shared-types package if it grows.
- Vite dev proxy and Fastify prod static-serving together guarantee the
  single-origin invariant in both environments — the frontend uses relative
  `/api/v1/...` URLs in all cases.
- SQLite file path (`DB_PATH`) and the compose named volume are coupled;
  documented together in README.

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

The tight scope makes most conventions obvious once stated. The patterns
below pin down the handful of places where reasonable agents would otherwise
disagree — so that every story implements them the same way.

### Naming Patterns

**Database (SQLite) — snake_case throughout:**

- Table names: plural, lowercase — `todos` (not `Todo`, not `todo`).
- Column names: `snake_case` — `created_at`, `completed`, `text`, `id`.
- Index naming: `idx_{table}_{column(s)}` — `idx_todos_created_at`.
- Boolean columns: `INTEGER NOT NULL` storing `0`/`1`, named as a positive
  adjective (`completed`, not `is_completed`, not `not_active`).
- Timestamps: `INTEGER` unix milliseconds, not ISO strings, not seconds.

**API (wire format) — camelCase JSON:**

- Paths: plural, kebab-case, versioned — `/api/v1/todos`, `/api/v1/todos/:id`.
- Route params: `:id` style (Fastify native), never `{id}`.
- JSON field names: `camelCase` — `createdAt`, not `created_at`. Translation
  between DB `snake_case` and wire `camelCase` happens explicitly in the
  route handler's mapping step.
- Timestamps on the wire: unix milliseconds as `number`, same as storage.
  Never ISO strings in v1 (frontend formats at display time).
- Booleans on the wire: actual JSON `true` / `false` (not `0` / `1`).
- Error codes: `SCREAMING_SNAKE_CASE` (`VALIDATION_ERROR`, `NOT_FOUND`).

**TypeScript code:**

- Variables, functions, methods: `camelCase`.
- Types, interfaces, React components: `PascalCase`.
- Constants (truly constant literals, not `const`-bound variables): `SCREAMING_SNAKE_CASE`.
- Boolean variables: positive-phrased (`isLoading`, `hasError`), never
  double-negative (`isNotReady`).

**Files:**

- React components: `PascalCase.tsx` — `TodoItem.tsx`, `TodoList.tsx`, `App.tsx`.
- TypeScript modules (non-component): `camelCase.ts` — `api.ts`, `db.ts`,
  `routes.ts`, `schema.sql`.
- Test files: co-located, `{name}.test.ts(x)` — `TodoItem.test.tsx` next to
  `TodoItem.tsx`.
- Config files: follow their ecosystem convention — `vite.config.ts`,
  `tsconfig.json`, `docker-compose.yml`, `Dockerfile`.

### Structure Patterns

**Project organization — flat, not layered:**

```
todo/                             # monorepo root
├── apps/
│   ├── web/                      # Vite React SPA
│   │   ├── src/
│   │   │   ├── App.tsx
│   │   │   ├── main.tsx
│   │   │   ├── api.ts            # fetch wrappers + TS types for wire shape
│   │   │   ├── queries.ts        # TanStack Query hooks
│   │   │   ├── components/       # flat: TodoList.tsx, TodoItem.tsx, NewTodoForm.tsx
│   │   │   ├── styles.css
│   │   │   └── *.test.tsx        # co-located tests
│   │   ├── index.html
│   │   └── vite.config.ts
│   └── api/                      # Fastify backend
│       ├── src/
│       │   ├── index.ts          # Fastify bootstrap (server start, plugins)
│       │   ├── routes.ts         # all 4 + healthz route handlers
│       │   ├── schemas.ts        # TypeBox schemas (request + response)
│       │   ├── db.ts             # better-sqlite3 setup + prepared statements
│       │   ├── schema.sql        # CREATE TABLE IF NOT EXISTS
│       │   ├── errors.ts         # error code enum + AppError class
│       │   └── *.test.ts         # co-located tests
│       └── tsconfig.json
├── Dockerfile
├── docker-compose.yml
├── pnpm-workspace.yaml
├── package.json                  # root — shared scripts only
├── tsconfig.base.json            # shared TS compiler options
├── .env.example
├── .gitignore
└── README.md
```

Rules:

- **No `src/utils/` or `src/lib/`** unless a genuine utility emerges that is
  reused in at least two places. Even then, prefer a named module
  (`src/formatDate.ts`) over a catch-all bucket.
- **No `src/services/`, `src/controllers/`, `src/repositories/` layering** on
  the backend. Four handlers in `routes.ts` calling prepared statements from
  `db.ts` is the whole stack.
- **Components are flat in `components/`** — no per-feature folders in v1.
  There is one feature (todos); foldering it is noise.
- **Tests co-located** (not in a parallel `__tests__/` tree) — easier to
  find, harder to orphan.

### Format Patterns

**API request/response format — defined once in `schemas.ts` as TypeBox, never
hand-duplicated:**

Request body example (POST `/api/v1/todos`):

```json
{ "text": "buy milk" }
```

Success response example (single todo):

```json
{
  "id": "018fe3e5-...",
  "text": "buy milk",
  "completed": false,
  "createdAt": 1723948800000
}
```

Success response example (list):

```json
{ "todos": [ { "id": "...", "text": "...", "completed": false, "createdAt": 0 } ] }
```

Error response example (any non-2xx):

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Text must be between 1 and 500 characters." } }
```

Rules:

- **Single todo → bare object on success.** Lists → `{ "todos": [...] }`.
  Never a `data` wrapper on success.
- **All errors → `{ "error": { code, message } }`.** Never mix shapes.
  Never return `200 { error }`; HTTP status and error envelope agree.
- **HTTP status codes:**
  - `200 OK` — successful GET, PATCH
  - `201 Created` — successful POST (create)
  - `204 No Content` — successful DELETE (no body)
  - `400 Bad Request` — `VALIDATION_ERROR`
  - `404 Not Found` — `NOT_FOUND`
  - `500 Internal Server Error` — `INTERNAL_ERROR`
- **`DELETE` returns 204 with no body.** Do not return the deleted todo.
- **No `null` fields on the wire.** If a value is absent, the field is
  absent from the object. Optional fields use TypeBox `Type.Optional(...)`.
- **Dates:** unix milliseconds (`number`) on the wire. Never seconds, never
  ISO strings. Formatting is a pure frontend display concern.

### Communication Patterns

**State update patterns (frontend):**

- All server state lives in TanStack Query's cache, keyed by a stable query
  key. Canonical key: `['todos']` for the list. No additional scoping keys
  needed in v1 (single user, single list).
- Mutations use `useMutation` with the following hook shape per operation:
  `useCreateTodo`, `useToggleTodo`, `useDeleteTodo`, each exported from
  `queries.ts`. Components do not call `useMutation` inline.
- `onMutate` → snapshot + optimistic update; `onError` → rollback + surface
  error; `onSuccess` → invalidate `['todos']` (cheap; the server is
  authoritative per FR12). No mutation uses `await` in the render path.
- Local input state (the new-todo text field) lives in the component via
  `useState`. It is cleared **only** in the create mutation's `onSuccess`
  callback — never optimistically, to honor FR17.

**Logging format (backend):**

- Fastify/Pino defaults: JSON one-object-per-line to stdout.
- Log levels: `info` for request completion (default), `warn` for recovered
  failures, `error` for handler exceptions, `debug` only in dev
  (`NODE_ENV !== 'production'`).
- Never log request bodies that could contain user text — log `todoId` on
  mutations, not `text`. Privacy-adjacent even in a single-user demo.

### Process Patterns

**Error handling (backend):**

- **A single `AppError` class** in `errors.ts` carries `{ statusCode, code, message }`.
  Handlers throw `new AppError(404, 'NOT_FOUND', 'Todo not found.')` when
  they need to signal a client-visible failure.
- **One Fastify error handler** (`app.setErrorHandler(...)`) formats *all*
  outgoing error responses into the `{ error: { code, message } }` envelope.
  Schema validation failures (TypeBox/Ajv) are mapped to
  `VALIDATION_ERROR` here.
- **Unexpected exceptions** (anything not an `AppError`) become
  `500 INTERNAL_ERROR` with a generic user-safe message; the real error is
  logged server-side at `error` level. NFR22 compliance by construction.
- **No `try/catch` in handlers** unless translating a known failure into an
  `AppError`. Let the error handler do its job.

**Error handling (frontend):**

- Mutation errors are surfaced inline, per-item, via TanStack Query's
  `onError` — never via a global toast / snackbar. FR18 (per-item failure
  isolation) and FR16 (inline, non-blocking) are satisfied by this pattern.
- Query errors (initial list fetch failed) surface as a list-level error
  state with a retry affordance, not as an app-level crash.
- The client never renders the server's raw error `message` verbatim unless
  the server explicitly produced it as user-safe (FR19). In practice this
  means the client displays the error by `code`, using locally-authored
  strings — keeps UI copy consistent and shielded from backend wording.

**Loading state patterns (frontend):**

- **Initial list fetch:** explicit loading state rendered when
  `useQuery(['todos']).isPending` (FR9). No skeletons required in v1 — a
  simple "Loading…" line is sufficient for the demo surface.
- **Mutations:** do **not** render spinners. The UI updates optimistically
  (<100 ms, NFR1), so a spinner would be user-hostile. Pending/failed state
  is tracked per-item if needed for visual distinction (e.g., dimming a
  pending delete).
- **Empty state:** rendered when query succeeds and `todos.length === 0`
  (FR8). Distinct from loading and error states — never conflated.

### Enforcement Guidelines

**All implementation work MUST:**

- Use the TypeBox schemas in `apps/api/src/schemas.ts` as the single source
  of truth for request and response shapes. Hand-mirrored frontend types
  (in `apps/web/src/api.ts`) must use the same field names and types.
- Route all error responses through the Fastify error handler. No handler
  writes directly to `reply.code(...).send({ error: ... })`.
- Route all mutations through the TanStack Query mutation hooks in
  `apps/web/src/queries.ts`. Components do not call `fetch` directly.
- Keep tests co-located with the module they test (`*.test.ts(x)`).
- Follow the naming rules in "Naming Patterns" — DB `snake_case`, wire
  `camelCase`, files per the table above.

**Enforcement mechanism:**

- Schema-driven: TypeBox prevents wire-shape drift between handler and
  schema at the Fastify layer.
- Type-driven: frontend imports its types from `apps/web/src/api.ts`, which
  must name fields identically to the backend schemas. Drift would surface
  as a TypeScript error in any file consuming the query result.
- Review-driven: the patterns in this section are the checklist for code
  review. Not automated in v1 (no ESLint rules authored for this); kept as
  human/agent-enforced discipline.

### Pattern Examples

**Good — wire shape and handler contract agree:**

```ts
// schemas.ts
export const TodoSchema = Type.Object({
  id: Type.String(),
  text: Type.String({ minLength: 1, maxLength: 500 }),
  completed: Type.Boolean(),
  createdAt: Type.Integer(),
});
export type Todo = Static<typeof TodoSchema>;
```

```ts
// routes.ts (handler body excerpt)
const row = db.getTodoById.get(id) as DbTodo | undefined;
if (!row) throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
return reply.code(200).send(toWireTodo(row)); // maps snake→camel, 0/1→bool
```

**Anti-pattern — mixing envelope shapes:**

```ts
// BAD — inconsistent envelopes
return reply.send({ data: todo });                // success wrapped in "data"
return reply.send({ success: false, message }); // errors out-of-contract
```

**Anti-pattern — ISO strings on the wire:**

```ts
// BAD
return { ..., createdAt: new Date(row.created_at).toISOString() };
// GOOD
return { ..., createdAt: row.created_at };  // already unix ms
```

**Anti-pattern — direct fetch in a component:**

```tsx
// BAD — bypasses TanStack Query, breaks optimistic UI + error contract
const handleDelete = async (id: string) => {
  await fetch(`/api/v1/todos/${id}`, { method: 'DELETE' });
};

// GOOD
const { mutate: deleteTodo } = useDeleteTodo();
const handleDelete = (id: string) => deleteTodo(id);
```

## Project Structure & Boundaries

### Complete Project Directory Structure

```
todo/
├── README.md                              # setup, deploy, backup, arch link
├── .gitignore                             # node_modules, dist, .env, *.sqlite
├── .env.example                           # PORT, DB_PATH, NODE_ENV
├── .dockerignore                          # excludes node_modules, dist, .env
├── Dockerfile                             # multi-stage (builder → alpine)
├── docker-compose.yml                     # single 'todo' service + named volume
├── package.json                           # root; scripts only (dev, build, test, typecheck)
├── pnpm-workspace.yaml                    # declares apps/* as workspace
├── pnpm-lock.yaml                         # committed
├── tsconfig.base.json                     # shared strict TS options
│
├── apps/
│   ├── web/                               # Vite React SPA
│   │   ├── package.json                   # deps: react, react-dom, @tanstack/react-query
│   │   ├── tsconfig.json                  # extends tsconfig.base.json
│   │   ├── tsconfig.node.json             # for vite.config.ts
│   │   ├── vite.config.ts                 # React plugin + /api/* dev proxy → :3000
│   │   ├── index.html                     # <title>todo</title>, root div, module script
│   │   ├── public/                        # static assets served as-is (favicon, etc.)
│   │   │   └── favicon.svg
│   │   └── src/
│   │       ├── main.tsx                   # createRoot + QueryClientProvider
│   │       ├── App.tsx                    # composes NewTodoForm + TodoList
│   │       ├── api.ts                     # fetch wrappers, wire types (Todo, ApiError)
│   │       ├── queries.ts                 # useTodos, useCreateTodo, useToggleTodo, useDeleteTodo
│   │       ├── errorMessages.ts           # client-authored messages keyed by error code
│   │       ├── styles.css                 # plain CSS + CSS variables
│   │       ├── components/
│   │       │   ├── NewTodoForm.tsx        # input + Enter-to-submit (FR13)
│   │       │   ├── TodoList.tsx           # empty/loading/error/populated states
│   │       │   └── TodoItem.tsx           # checkbox + text + delete button
│   │       ├── App.test.tsx
│   │       ├── NewTodoForm.test.tsx
│   │       ├── TodoList.test.tsx
│   │       └── TodoItem.test.tsx
│   │
│   └── api/                               # Fastify backend
│       ├── package.json                   # deps: fastify, @fastify/static, @fastify/helmet,
│       │                                  #       @fastify/type-provider-typebox, @sinclair/typebox,
│       │                                  #       better-sqlite3
│       ├── tsconfig.json                  # extends tsconfig.base.json; outDir dist
│       └── src/
│           ├── index.ts                   # bootstrap: helmet, static, routes, errorHandler, listen
│           ├── routes.ts                  # all 5 handlers (4 CRUD + /healthz)
│           ├── schemas.ts                 # TypeBox: TodoSchema, CreateTodoBody, UpdateTodoBody, ErrorSchema
│           ├── db.ts                      # openDb(), prepared statements, DbTodo type, mapper helpers
│           ├── schema.sql                 # CREATE TABLE IF NOT EXISTS + index
│           ├── errors.ts                  # AppError class + ERROR_CODES union
│           ├── ids.ts                     # uuidv7() generator (10 lines, no dep if feasible)
│           ├── index.test.ts              # integration: boot app, hit endpoints with injected requests
│           ├── routes.test.ts             # unit-ish: handler + in-memory sqlite
│           └── db.test.ts                 # prepared statements against :memory: sqlite
│
└── (no packages/ directory in v1)
```

Runtime artifacts produced by the build (never committed):

- `apps/web/dist/` — Vite-built static bundle (HTML + JS + CSS).
- `apps/api/dist/` — `tsc`-emitted backend.
- `node_modules/` at root and in each workspace (pnpm-managed).

Persistent runtime state:

- `/data/todo.sqlite` inside the container, backed by the `todo-data`
  named volume declared in `docker-compose.yml`.

### Architectural Boundaries

**External boundary — HTTP (single origin):**

- The only external surface is HTTP on the container's `PORT` (default 3000).
- An external reverse proxy (Caddy/nginx/Cloudflare/user's choice) terminates
  TLS and forwards plain HTTP to the container. The compose service is the
  authoritative contract; the reverse proxy is out-of-scope for this repo.
- Routes served by Fastify:
  - `/api/v1/*` → JSON API handlers in `routes.ts`
  - `/assets/*`, `/favicon.svg`, etc. → static files from `apps/web/dist`
    via `@fastify/static`
  - Any other path → `index.html` fallback (SPA routing not used, but the
    fallback keeps deep links to `/` working on refresh)

**API boundary — `apps/api/src/schemas.ts`:**

- The TypeBox schemas are the contract. Both the Fastify request/response
  validators and (by import) the handler types originate here.
- Frontend types in `apps/web/src/api.ts` are hand-mirrored to match. This
  mirror is the only documented coupling between the two apps in v1; if it
  starts drifting, introduce `packages/shared-types/`.

**Data boundary — `apps/api/src/db.ts`:**

- The **only** module that imports `better-sqlite3` or executes SQL. Every
  other file interacts with persistence via exported functions
  (`listTodos()`, `createTodo(...)`, `updateTodo(...)`, `deleteTodo(...)`,
  `getTodoById(...)`).
- The DB module owns the `DbTodo` row type and the `toWireTodo(DbTodo): Todo`
  mapper (snake→camel, 0/1→boolean). Handlers never touch `DbTodo` directly
  in responses — only after mapping.

**Error boundary — `apps/api/src/errors.ts` + the Fastify error handler:**

- All handler code expresses failures by `throw new AppError(...)` — never by
  `reply.code(...).send(...)` of an error shape.
- `app.setErrorHandler(...)` is the single place that converts throws into
  the wire error envelope. TypeBox/Ajv validation failures are intercepted
  here and translated to `VALIDATION_ERROR`.

**Frontend state boundary — `apps/web/src/queries.ts`:**

- The only module that knows about `useQueryClient`, `useQuery`,
  `useMutation`, and the API endpoints. Components consume hooks, not raw
  fetch calls or query-client internals.

### Requirements to Structure Mapping

**Todo Management (FR1–FR5) + List Presentation (FR6–FR9):**

- Frontend implementation: `apps/web/src/App.tsx`, `components/NewTodoForm.tsx`,
  `components/TodoList.tsx`, `components/TodoItem.tsx`.
- Query hooks: `apps/web/src/queries.ts` (`useTodos`, `useCreateTodo`,
  `useToggleTodo`, `useDeleteTodo`).
- Backend implementation: `apps/api/src/routes.ts` (5 handlers),
  `apps/api/src/db.ts` (prepared statements).
- FR6 (ordering by recency) is enforced in SQL: `ORDER BY created_at DESC`,
  backed by `idx_todos_created_at`.

**State Persistence (FR10–FR12):**

- Durable backend as source of truth (FR12): `apps/api/src/db.ts` +
  `apps/api/src/schema.sql`.
- Metadata preservation (FR11): schema columns + TypeBox `TodoSchema`.
- Cross-session persistence (FR10): volume `todo-data` mounted at `/data`
  in `docker-compose.yml`; `DB_PATH` env var wires it to
  `apps/api/src/db.ts`.

**Interaction Model (FR13–FR15):**

- Keyboard-first add (FR13): native `<form onSubmit>` in `NewTodoForm.tsx` —
  Enter submits by default, no custom key handling required.
- Instant feedback (FR14): TanStack Query `onMutate` in `queries.ts`.
- Keyboard-complete loop (FR15): semantic HTML in `TodoItem.tsx`
  (`<input type="checkbox">`, `<button>` for delete) — natively focusable
  and operable.

**Error Handling & Recovery (FR16–FR19):**

- Per-item inline errors (FR16, FR18): `TodoItem.tsx` renders per-item error
  state when the mutation for *that* item's id is in `error` status in
  TanStack Query's mutation cache. The list view is never replaced by an
  error surface for a per-item failure.
- Input preservation on create failure (FR17): `NewTodoForm.tsx` clears its
  input only in `onSuccess`.
- No raw error leakage (FR19): `apps/web/src/errorMessages.ts` maps error
  codes to user-facing copy — the backend `message` is *informational* for
  debugging, never rendered verbatim in the UI.

**API Contract (FR20–FR25):**

- Endpoints (FR20–FR23): `apps/api/src/routes.ts`.
- Durability-before-2xx (FR24): implicit in synchronous `better-sqlite3`
  execution in `db.ts`; handlers return after `.run()` completes.
- Structured errors (FR25): `apps/api/src/errors.ts` + the error handler in
  `apps/api/src/index.ts`.

**Presentation & Access (FR26–FR28):**

- Responsive breakpoints (FR26): media queries in `apps/web/src/styles.css`.
- Keyboard operability, focus, contrast, semantics (FR27): semantic HTML in
  `components/*` + `:focus-visible` styles in `styles.css`.
- Completion conveyed via more than color (FR28): strikethrough typography
  + accessible name on the checkbox in `TodoItem.tsx`.

**Performance (NFR1–NFR4):**

- NFR1 (feedback <100 ms): optimistic updates in `queries.ts`.
- NFR2 (backend p95 <50 ms): SQLite on local disk, prepared statements in
  `db.ts`.
- NFR3 (FMP <1.5 s): Vite production build + single bundle served from the
  same origin.
- NFR4 (bundle <150 KB gz): governed by the dependency set in
  `apps/web/package.json`. Enforcement script lives under root `package.json`
  `scripts` (post-v1 CI enforcement).

**Reliability (NFR5–NFR9):** implemented by the same files as FR24 and FR16–FR18.

**Accessibility (NFR10–NFR15):** implemented in `components/*` +
`styles.css`; verification is manual in v1.

**Maintainability (NFR16–NFR20):**

- NFR16 (30-min comprehension): flat structure, single-purpose modules.
- NFR17 (single-command local): root `package.json` scripts (`pnpm dev`).
- NFR18 (single-command deploy): `docker compose up -d`.
- NFR19 (no unused scaffolding): the entire structure is the enforcement —
  every file listed above has an FR/NFR justification.
- NFR20 (auth-ready API): `/api/v1/` prefix + identity-free response shapes
  in `schemas.ts`.

**Security (NFR21–NFR24):**

- NFR21 (HTTPS): reverse-proxy concern, documented in README.
- NFR22 (no raw errors): error handler in `index.ts`.
- NFR23 (validation + safe render): TypeBox in `schemas.ts` + JSX default
  escaping in React components.
- NFR24 (no secrets in repo): `.env.example` committed, `.env` gitignored.

### Integration Points

**Internal communication (within the container):**

- **Fastify ↔ SQLite:** in-process, synchronous, via `better-sqlite3`. No
  network, no IPC.
- **Fastify ↔ static files:** in-process, via `@fastify/static` reading from
  `apps/web/dist` copied into the image at build time.

**Client ↔ Server:**

- **Dev:** Vite dev server on `:5173` serves the SPA with HMR. Requests to
  `/api/*` are proxied by Vite to Fastify running on `:3000`. This keeps the
  frontend's relative URLs working identically in dev and prod.
- **Prod:** Fastify on `$PORT` serves both the SPA (from `apps/web/dist`)
  and `/api/v1/*`. Single origin; no CORS needed.

**External integrations:** None in v1 (per PRD and NFR setup).

**Data flow — end-to-end create path (example):**

1. User types in `NewTodoForm.tsx`, presses Enter.
2. Form calls `useCreateTodo().mutate({ text })` from `queries.ts`.
3. `onMutate`: snapshots the `['todos']` cache, inserts an optimistic
   `Todo` object with a temporary id and `createdAt = Date.now()`.
4. `mutationFn`: `POST /api/v1/todos` with `{ text }`.
5. Vite proxy (dev) or same-origin (prod) forwards to Fastify.
6. TypeBox validates request body → pass / `VALIDATION_ERROR`.
7. Route handler generates UUIDv7, calls `db.createTodo({ id, text, createdAt })`.
8. `better-sqlite3` runs the INSERT synchronously; commit is durable before
   return.
9. Handler responds `201 Created` with the canonical `Todo` (mapped from
   `DbTodo`).
10. `onSuccess`: TanStack Query replaces the optimistic entry with the
    server's canonical one (via `invalidate` or direct cache update), then
    the form clears its input (FR17 preserves it until here).
11. If step 5/6/7 fails: `onError` rolls back the optimistic insertion and
    surfaces the error inline (FR16, FR18); the form's input retains the
    typed text (FR17).

### File Organization Patterns

**Configuration files:**

- Root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`,
  `tsconfig.base.json`, `Dockerfile`, `docker-compose.yml`, `.env.example`,
  `.gitignore`, `.dockerignore`, `README.md`.
- Per-app: `package.json` + `tsconfig.json` inside `apps/web` and `apps/api`.
- Workspace-specific tool config (e.g., `vite.config.ts`) lives alongside
  the app it configures.

**Source organization:**

- Flat inside each `apps/*/src/`. No per-feature folders (there is one
  feature). `components/` is the only sub-folder in the frontend, and only
  because grouping 3 React components makes imports cleaner.

**Test organization:**

- Co-located `*.test.ts(x)` next to the module under test. Rationale: small
  surface, single owner; a parallel `__tests__/` tree adds ceremony without
  payoff here.
- Backend integration tests use `better-sqlite3` with `:memory:` to avoid
  mocking persistence.

**Asset organization:**

- `apps/web/public/` for static assets served as-is (favicon, robots.txt
  if ever needed).
- No `apps/web/src/assets/` in v1 — no imagery required.

### Development Workflow Integration

**Development server structure:**

- Root `pnpm dev` starts both apps concurrently (e.g., via a small inline
  concurrent runner — `pnpm` itself supports `--parallel` across workspaces,
  or a one-line `concurrently` invocation if needed).
- Vite dev server (`apps/web`) on port 5173 with HMR.
- Fastify dev (`apps/api`) via `tsx watch src/index.ts` on port 3000.
- Vite proxies `/api` → `http://localhost:3000` in `vite.config.ts`.

**Build process structure:**

- `pnpm --filter @todo/web build` → `vite build` → `apps/web/dist/`.
- `pnpm --filter @todo/api build` → `tsc` → `apps/api/dist/`.
- Root `pnpm build` runs both.
- `pnpm typecheck` runs `tsc --noEmit` across workspaces.
- `pnpm test` runs Vitest across workspaces.

**Deployment structure:**

- Dockerfile stage 1 (`node:22`): `COPY` the repo, `pnpm install --frozen-lockfile`,
  `pnpm build`.
- Dockerfile stage 2 (`node:22-alpine`): `COPY --from=builder apps/api/dist`,
  production node_modules, `apps/api/src/schema.sql`, `apps/web/dist`.
- Entry: `node apps/api/dist/index.js`.
- `docker-compose.yml` binds a named volume to `/data`, passes `DB_PATH`,
  `PORT`, `NODE_ENV` env vars, defines `healthcheck:` hitting
  `/api/v1/healthz`, and publishes the single port to the host for the
  reverse proxy to forward to.

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**
All technology choices compose cleanly without conflicts:
- Vite + React 19 + TypeScript: officially supported combination, template
  ships working out of the box.
- Fastify + TypeBox + `@fastify/type-provider-typebox`: native integration
  path; TypeBox is Fastify's first-party validation story.
- `better-sqlite3` on Node 22 LTS: supported native addon with prebuilt
  binaries for `node:22` and `node:22-alpine` images.
- TanStack Query with React 19: supported; optimistic mutation APIs are the
  canonical solution for the PRD's Journey 3 reconciliation.
- pnpm workspaces + single Dockerfile: standard multi-stage pattern; no
  orchestration tooling (Turborepo/Nx) needed because there are only two
  packages.
- `@fastify/static` + SPA fallback: compatible with the single-origin
  deployment model; no reverse-proxy rewrite rules required inside the
  image.

**Pattern Consistency:**
Implementation patterns directly support the architectural decisions:
- Optimistic UI pattern (Step 5) enforces FR14/FR16/FR17/FR18 through a
  single, repeatable mutation shape.
- Error boundary pattern (Step 5) guarantees the wire error envelope
  (FR25, NFR22) is structurally impossible to bypass.
- Naming conventions bridge the `snake_case` DB / `camelCase` wire divide
  via the explicit mapper in `db.ts`, keeping the translation auditable.
- Flat project structure matches the "no unused scaffolding" rule (NFR19)
  and the 30-min comprehension bar (NFR16).

**Structure Alignment:**
The project tree implements every decision:
- Single deployable image ←→ single multi-stage Dockerfile + single compose
  service.
- TypeBox as contract ←→ `apps/api/src/schemas.ts` imported by handler
  types and mirrored by `apps/web/src/api.ts`.
- Data boundary centralization ←→ `apps/api/src/db.ts` is the only SQL
  site.
- Error boundary centralization ←→ `apps/api/src/errors.ts` + the single
  `setErrorHandler` in `apps/api/src/index.ts`.

### Requirements Coverage Validation ✅

**Functional Requirements Coverage (28/28):**

| FR Group                      | Coverage Location(s)                                     |
|-------------------------------|----------------------------------------------------------|
| FR1–FR5 Todo Management       | `routes.ts` + `db.ts` + `NewTodoForm.tsx` + `TodoItem.tsx` |
| FR6–FR9 List Presentation     | SQL `ORDER BY`, `TodoList.tsx` (empty/loading/populated) |
| FR10–FR12 Persistence         | `schema.sql` + `db.ts` + compose volume `todo-data`      |
| FR13–FR15 Interaction Model   | Semantic HTML + TanStack Query optimistic updates        |
| FR16–FR19 Error Recovery      | `queries.ts` onError + `errorMessages.ts` + error handler|
| FR20–FR25 API Contract        | `routes.ts` + `schemas.ts` + `errors.ts`                 |
| FR26–FR28 Presentation        | `styles.css` + accessible semantic components            |

**Non-Functional Requirements Coverage (24/24):**

| NFR Group                   | Coverage Strategy                                      |
|-----------------------------|--------------------------------------------------------|
| NFR1–NFR4 Performance       | Optimistic UI, SQLite local reads, Vite build, dep budget |
| NFR5–NFR9 Reliability       | Synchronous durable writes + optimistic rollback + input preservation |
| NFR10–NFR15 Accessibility   | Semantic HTML + focus styles + contrast-aware palette  |
| NFR16–NFR20 Maintainability | Flat structure, `pnpm dev`, `docker compose up`, versioned `/api/v1/` |
| NFR21–NFR24 Security        | External reverse proxy (HTTPS), error handler (no leaks), TypeBox bounds, gitignored `.env` |

No gaps in FR or NFR coverage.

### Implementation Readiness Validation ✅

**Decision Completeness:**
- Every critical decision (schema, IDs, API shape, state management,
  container topology) is specified with concrete values, not placeholders.
- Versions are not pinned in the architecture (by design — `pnpm create`
  commands fetch `@latest`), but the chosen tools have been verified as
  current/maintained in 2026.
- Examples provided for naming, envelopes, error patterns, and
  anti-patterns.

**Structure Completeness:**
- Full file tree specified; every file has a stated purpose.
- No "TBD" or "decide later" entries in the structure section.
- Integration points (dev proxy, static fallback, volume, healthcheck)
  are all specified.

**Pattern Completeness:**
- All identified conflict points (naming, envelopes, dates, errors,
  state, loading, structure) have explicit rules with examples.
- Enforcement mechanism stated for each (schema, types, review).

### Gap Analysis Results

**Critical gaps:** None.

**Important gaps (addressed inline):**
- Root `pnpm dev` parallel execution — resolved as an implementation
  detail (either `pnpm -r --parallel` or a single `concurrently` line).
- UUIDv7 generator source — resolved as implementation latitude (hand-roll
  or tiny dep).

**Nice-to-have gaps (post-v1):**
- CI pipeline (typecheck + test + bundle budget) not wired in v1.
- OpenAPI/Swagger not generated despite TypeBox making it almost free.
- Automated backup cron; v1 documents manual procedure only.
- Shared `packages/shared-types/` for wire types; deferred until drift
  between `schemas.ts` and `api.ts` becomes real.

### Architecture Completeness Checklist

**Requirements Analysis**
- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed
- [x] Technical constraints identified
- [x] Cross-cutting concerns mapped

**Architectural Decisions**
- [x] Critical decisions documented
- [x] Technology stack fully specified
- [x] Integration patterns defined
- [x] Performance considerations addressed

**Implementation Patterns**
- [x] Naming conventions established
- [x] Structure patterns defined
- [x] Communication patterns specified
- [x] Process patterns documented

**Project Structure**
- [x] Complete directory structure defined
- [x] Component boundaries established
- [x] Integration points mapped
- [x] Requirements to structure mapping complete

### Architecture Readiness Assessment

**Overall Status:** READY FOR IMPLEMENTATION

**Confidence Level:** High.
- Scope is small and well-bounded by the PRD.
- Every architectural decision is backed by an FR or NFR.
- Every FR/NFR has a named implementation location.
- The one project-flagged correctness risk (optimistic-UI reconciliation,
  Journey 3) has a specific, battle-tested library handling it rather than
  a bespoke state machine.

**Key Strengths:**
- **Discipline matches the product posture.** The PRD positions v1 as
  "production quality at minimum surface"; the architecture ships *less*
  scaffolding than most starter templates, which aligns structure with
  product intent.
- **Single origin, single image, single volume.** Deploy and local-dev
  ergonomics (NFR17/NFR18) are trivially achievable.
- **Contract-first via TypeBox.** API shape drift between tiers would
  surface as a TypeScript error, not as a runtime bug.
- **Forward-compatible API surface.** `/api/v1/` + identity-free
  envelopes let auth/multi-user arrive as additions, not rewrites
  (NFR20).

**Areas for Future Enhancement:**
- Introduce `packages/shared-types/` when (not if) hand-mirrored types
  drift.
- Add a minimal CI workflow (typecheck + test + bundle budget) as the
  first post-v1 task.
- Auto-generate OpenAPI from TypeBox if any public API need emerges.
- Add a numbered-SQL migration runner the first time the schema changes.

### Implementation Handoff

**AI Agent Guidelines:**
- Treat this document as the source of truth for all architectural
  questions. If a decision appears contradicted by this doc, trust this
  doc; if a decision is unspecified, prefer the path that best satisfies
  NFR16 (readability) and NFR19 (no unused scaffolding).
- Use the implementation patterns (naming, envelopes, error flow, state
  management) in every story without variation.
- Respect the module boundaries: `db.ts` is the only SQL site; the
  Fastify error handler is the only error-envelope author;
  `queries.ts` is the only consumer of TanStack Query APIs.
- Keep tests co-located and keep the file tree flat.

**First Implementation Priority:**

The first story should produce a runnable skeleton: monorepo scaffolding +
an empty-but-reachable API (healthz responding) + an empty-but-rendering
frontend (list view with empty state). Concretely:

```bash
# Monorepo bootstrap
mkdir todo && cd todo
pnpm init
# Author pnpm-workspace.yaml with:  packages: [ 'apps/*' ]
pnpm create vite@latest apps/web -- --template react-ts
mkdir -p apps/api/src && (cd apps/api && pnpm init)
pnpm --filter @todo/api add fastify @fastify/static @fastify/helmet \
  @fastify/type-provider-typebox @sinclair/typebox better-sqlite3
pnpm --filter @todo/api add -D typescript tsx @types/node @types/better-sqlite3
pnpm --filter @todo/web add @tanstack/react-query
```

After this skeleton is runnable (`pnpm dev` launches both; `GET /api/v1/healthz`
returns 200), subsequent stories implement one endpoint + its frontend
consumption at a time, in the sequence:
1. List (GET + `useTodos` + empty/loading/populated states).
2. Create (POST + `useCreateTodo` + `NewTodoForm.tsx` with FR17 input preservation).
3. Toggle (PATCH + `useToggleTodo` + `TodoItem.tsx` checkbox).
4. Delete (DELETE + `useDeleteTodo` + delete affordance).
5. Error & empty-state polish + accessibility pass + bundle budget check.
6. Dockerfile + docker-compose.yml + README deploy documentation.
