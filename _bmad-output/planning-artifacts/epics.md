---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
  - step-04-final-validation
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/product-brief.md
---

# todo - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for **todo**, decomposing the requirements from the PRD and Architecture documents into implementable stories. No standalone UX Design document exists; UX-related requirements (accessibility, responsive layout, interaction states) are captured in the PRD's FRs (FR26–FR28) and NFRs (NFR10–NFR15).

## Requirements Inventory

### Functional Requirements

**Todo Management**
- **FR1:** A user can create a todo by providing a short text description.
- **FR2:** A user can view the complete list of all todos, both active and completed.
- **FR3:** A user can mark an active todo as completed.
- **FR4:** A user can revert a completed todo back to active.
- **FR5:** A user can delete a todo, regardless of its completion status.

**List Presentation**
- **FR6:** The todo list is ordered with the most recently created items first.
- **FR7:** Completed todos are visually distinguishable from active todos at a glance.
- **FR8:** When no todos exist, the application presents an empty state that explains the list is empty and invites the user to add one.
- **FR9:** While the initial todo list is being loaded, the application presents a loading state.

**State Persistence**
- **FR10:** Todo state persists across page refreshes, browser close/reopen, and independent tabs on the same machine.
- **FR11:** A todo's metadata includes at minimum its text content, completion status, and creation timestamp; this metadata is preserved across sessions.
- **FR12:** The backend is the authoritative source of todo state; the frontend reconciles with it.

**Interaction Model**
- **FR13:** A user can add a todo using only the keyboard (no mouse or touch required to submit).
- **FR14:** Any action the user takes (add, toggle, delete) produces an immediate visible change in the UI, independent of the server round-trip.
- **FR15:** A user can complete the full create / toggle / delete loop using only keyboard input.

**Error Handling & Recovery**
- **FR16:** When a create, toggle, or delete operation fails to persist on the server, the application surfaces an inline, non-blocking error message that identifies which todo and which operation failed.
- **FR17:** When a create operation fails, the text the user typed is preserved and available for retry.
- **FR18:** A failure affecting one todo does not prevent the user from interacting with other todos on the list.
- **FR19:** The application does not expose raw server errors, stack traces, or internal identifiers to the user.

**API Contract (External Capabilities of the Backend)**
- **FR20:** The backend exposes a capability to create a new todo and returns the resulting todo's persistent identity.
- **FR21:** The backend exposes a capability to list all todos in a well-defined order.
- **FR22:** The backend exposes a capability to update the completion status of a specific todo.
- **FR23:** The backend exposes a capability to delete a specific todo.
- **FR24:** The backend confirms durable persistence of any mutation before returning a success response.
- **FR25:** The backend returns errors as structured responses containing at minimum a machine-readable code and a user-safe message.

**Presentation & Access**
- **FR26:** The application renders correctly and is fully functional at a minimum viewport width of 360 px and at widths of 1024 px and above.
- **FR27:** All interactive elements meet WCAG 2.1 Level AA requirements for keyboard operability, focus visibility, contrast, and semantic markup.
- **FR28:** Completion status is conveyed through more than color alone.

### NonFunctional Requirements

**Performance**
- **NFR1:** User-visible feedback on any user action (add, toggle, delete) occurs within 100 ms of the input event, independent of server round-trip latency.
- **NFR2:** Backend p95 latency for every CRUD endpoint is under 50 ms in a local development environment.
- **NFR3:** First meaningful paint on a cold load, with a list of up to 100 todos and a 4G connection, is under 1.5 s.
- **NFR4:** Frontend production bundle size (JS + CSS, gzipped) is under 150 KB.

**Reliability**
- **NFR5:** A successful (2xx) response to any mutating backend request implies the change is durable in persistent storage.
- **NFR6:** User data is not lost, corrupted, or silently dropped on any single-component failure in the request path (frontend crash, network failure, server error).
- **NFR7:** The application remains usable for unaffected todos when a mutation on a single todo fails.
- **NFR8:** The application survives a hard page refresh and an API restart with full user-visible state consistency.
- **NFR9:** User-typed input that has not yet been persisted is preserved through transient failures and presented back to the user for retry.

**Accessibility**
- **NFR10:** The application meets WCAG 2.1 Level AA for its entire v1 surface.
- **NFR11:** All interactive elements are operable by keyboard alone, including add, toggle, and delete.
- **NFR12:** Focus indicators are visible on all focusable elements and meet WCAG 2.1 AA contrast requirements.
- **NFR13:** Text meets a minimum contrast ratio of 4.5:1; non-text UI components and state indicators meet 3:1.
- **NFR14:** Completion state is conveyed through at least one channel in addition to color (for example, typographic treatment, accessible name, or icon).
- **NFR15:** Tap targets on touch devices are at least 44×44 CSS pixels.

**Maintainability**
- **NFR16:** A reviewer unfamiliar with the project can read the repository and form an accurate mental model of the full architecture within 30 minutes.
- **NFR17:** The project can be brought from a fresh clone to a running, fully-functional local environment with a single documented command or a minimal, automated setup.
- **NFR18:** Deployment to a hosted environment is achievable with a single command or a minimal hosted-platform configuration.
- **NFR19:** The codebase contains no scaffolding (authentication middleware, user models, feature flags, sync layers, abstractions for speculative Phase 2/3 features) that is not exercised by an FR in this document.
- **NFR20:** The API contract is stable enough that adding authentication or multi-user support in a future phase does not require changing existing endpoint shapes.

**Security**
- **NFR21:** In any hosted deployment, the application is served over HTTPS.
- **NFR22:** The backend does not return server stack traces, internal identifiers, or raw exception messages to the client.
- **NFR23:** The backend validates and sanitizes all input before persistence; stored content is never interpreted as HTML or code when rendered.
- **NFR24:** No credentials, tokens, or environment secrets are hardcoded in the repository or embedded in the frontend bundle.

### Additional Requirements

Technical requirements derived from the Architecture document that shape epic and story design:

- **Starter template (first-story prerequisite):** Monorepo must be bootstrapped using a composed starter — `pnpm create vite@latest apps/web -- --template react-ts` for the frontend, hand-rolled minimal Fastify + TypeScript app for the backend, both under `pnpm-workspace.yaml` with `packages: [ 'apps/*' ]`. This is Epic 1 Story 1. (Reference: architecture.md §Starter Template Evaluation.)
- **Language/runtime lock-in:** TypeScript strict mode end-to-end; Node.js 22 LTS; ES modules (`"type": "module"` in every `package.json`).
- **Frontend stack lock-in:** React 19, Vite build, `@tanstack/react-query` for server state, plain CSS + CSS variables in a single `styles.css`, no UI component library, no router (single view).
- **Backend stack lock-in:** Fastify, `@fastify/static`, `@fastify/helmet`, `@fastify/type-provider-typebox` + `@sinclair/typebox`, `better-sqlite3` (synchronous native driver).
- **Data layer:** SQLite via `better-sqlite3`; schema embedded at `apps/api/src/schema.sql` and executed on startup via `CREATE TABLE IF NOT EXISTS`; no ORM, no query builder; raw parameterized SQL only inside `apps/api/src/db.ts` (the sole SQL module).
- **ID strategy:** UUIDv7 generated in the API layer (no auto-increment integers).
- **API versioning:** All endpoints under `/api/v1/` prefix from day one (satisfies NFR20 forward-compatibility).
- **Response envelope contract:** Success single → bare object; success list → `{ "todos": [...] }`; all errors → `{ "error": { "code", "message" } }`. Status codes: 200 GET/PATCH, 201 POST, 204 DELETE, 400 VALIDATION_ERROR, 404 NOT_FOUND, 500 INTERNAL_ERROR.
- **Wire format:** JSON fields `camelCase`; timestamps as unix milliseconds `number` (never ISO strings); booleans as actual `true`/`false`; error codes `SCREAMING_SNAKE_CASE`.
- **DB format:** Tables plural `snake_case` (`todos`); columns `snake_case`; booleans stored as `INTEGER 0/1`; timestamps as `INTEGER` unix milliseconds; explicit mapper in `db.ts` translates `DbTodo` → wire `Todo`.
- **Single error-boundary pattern:** Backend handlers throw `new AppError(statusCode, code, message)`; one `app.setErrorHandler(...)` in `index.ts` formats all error responses. Handlers never call `reply.code(...).send({ error: ... })` directly.
- **Frontend state-boundary pattern:** `apps/web/src/queries.ts` is the only module that imports TanStack Query APIs; components consume `useTodos`, `useCreateTodo`, `useToggleTodo`, `useDeleteTodo` hooks and never call `fetch` directly.
- **Optimistic UI pattern:** Every mutation uses `onMutate` (snapshot + optimistic apply) / `onError` (rollback + inline per-item error) / `onSuccess` (invalidate `['todos']`; create also clears the input here, never earlier — satisfies FR17).
- **Deployment shape:** Single Docker image via multi-stage Dockerfile (`node:22` builder → `node:22-alpine` runtime); single `docker-compose.yml` service with a named volume `todo-data` mounted at `/data`; SQLite file at `/data/todo.sqlite` via `DB_PATH` env var. Single-command deploy: `docker compose up -d`.
- **Static serving + SPA fallback:** Fastify serves `apps/web/dist` via `@fastify/static`; `/api/v1/*` routes to handlers; any other path falls through to `index.html`. Single origin; no CORS.
- **Dev proxy:** `vite.config.ts` proxies `/api/*` → `http://localhost:3000` so frontend uses relative `/api/v1/...` URLs in both dev and prod.
- **Healthcheck endpoint:** `GET /api/v1/healthz` for Docker compose healthcheck (30s interval, restart after 2 consecutive failures).
- **Logging:** Fastify/Pino JSON to stdout; never log todo `text` (log `todoId` on mutations).
- **Security headers:** `@fastify/helmet` with defaults; TLS terminated by external reverse proxy (documented in README, not shipped in the repo).
- **Secrets posture:** Only operational env vars (`PORT`, `DB_PATH`, `NODE_ENV`); `.env.example` committed; `.env` gitignored.
- **Testing frameworks:** Vitest + React Testing Library for frontend; Node test runner or Vitest for backend. Tests co-located as `*.test.ts(x)` next to the module under test. Backend integration tests use `better-sqlite3` with `:memory:`.
- **Project structure:** Flat — no `src/utils/`, no `src/services/`, no `src/controllers/`, no per-feature folders in v1. `components/` is the only subfolder on the frontend.
- **Backup (documented only):** Manual `sqlite3 .backup` procedure in README; no automated backup in v1.
- **No CI pipeline in v1** (typecheck + test + bundle-budget check deferred to post-v1).
- **No OpenAPI/Swagger, no automated migrations, no rate limiting, no authentication in v1** (all explicitly deferred per PRD scope and NFR19).

### UX Design Requirements

_No standalone UX Design document exists for this project. UX-related work items are fully captured by FR26–FR28 (responsive breakpoints, WCAG 2.1 AA conformance, non-color status conveyance) and NFR10–NFR15 (accessibility details including focus indicators, contrast ratios, tap-target sizes). These requirements will be decomposed into stories in the accessibility-and-polish epic rather than as a separate UX-DR set._

### FR Coverage Map

| FR | Epic | Note |
|---|---|---|
| FR1 Create | Epic 2 | `POST /api/v1/todos` + `NewTodoForm` |
| FR2 View list | Epic 1 | `GET /api/v1/todos` + `TodoList` |
| FR3 Mark complete | Epic 3 | `PATCH` + `useToggleTodo` |
| FR4 Revert to active | Epic 3 | Same `PATCH` hook, bidirectional |
| FR5 Delete | Epic 3 | `DELETE` + `useDeleteTodo` |
| FR6 Order by recency | Epic 1 | SQL `ORDER BY created_at DESC` |
| FR7 Completed visually distinct | Epic 3 | Styling emerges with toggle |
| FR8 Empty state | Epic 1 | `TodoList` empty-state branch |
| FR9 Loading state | Epic 1 | TanStack Query `isPending` |
| FR10 Persistence across sessions | Epic 1 (impl) + Epic 4 (verification) | SQLite file + volume |
| FR11 Metadata preserved | Epic 1 (schema) + Epic 2 (write) | `schema.sql` + handlers |
| FR12 Backend authoritative | Epic 1 | Architectural posture established |
| FR13 Keyboard-only add | Epic 2 | Native `<form onSubmit>` |
| FR14 Instant feedback | Epic 2 (create) + Epic 3 (toggle/delete) | Optimistic UI pattern |
| FR15 Full keyboard loop | Epic 3 | Semantic HTML closes the loop |
| FR16 Inline failure message | Epic 2 (create) + Epic 3 (toggle/delete) | TanStack `onError` per-item |
| FR17 Input preserved on create fail | Epic 2 | Clear input in `onSuccess` only |
| FR18 Per-item failure isolation | Epic 3 | Multi-item mutation surface |
| FR19 No raw server errors | Epic 2 (first surfacing) + Epic 4 (audit) | `errorMessages.ts` mapping |
| FR20 Backend create | Epic 2 | `POST /api/v1/todos` |
| FR21 Backend list | Epic 1 | `GET /api/v1/todos` |
| FR22 Backend toggle | Epic 3 | `PATCH /api/v1/todos/:id` |
| FR23 Backend delete | Epic 3 | `DELETE /api/v1/todos/:id` |
| FR24 Durable before 2xx | Epic 1 (pattern) + Epic 2/3 (applied) | Synchronous `better-sqlite3` |
| FR25 Structured errors | Epic 1 (scaffold) + Epic 2 (first real) | `errors.ts` + `setErrorHandler` |
| FR26 Responsive 360/1024 | Epic 4 | Polish pass in `styles.css` |
| FR27 WCAG 2.1 AA | Epic 4 (audit) | Semantic HTML seeded Epic 1–3 |
| FR28 Non-color status | Epic 3 (impl) + Epic 4 (audit) | Strikethrough + `aria-label` |

All 28 FRs covered, no gaps.

## Epic List

### Epic 1: Foundation & Viewing Todos

A visitor can open the app, see a rendering page with either a populated todo list ordered by recency or a first-class empty state, with a loading indicator during the initial fetch. The backend is reachable and serving real data from durable SQLite storage.

**FRs covered:** FR2, FR6, FR8, FR9, FR11 (schema), FR12, FR21, FR24 (established), FR25 (error envelope scaffolded)

**Supporting NFRs:** NFR3, NFR16, NFR17, NFR19, NFR20, NFR22, NFR24

### Epic 2: Capturing Todos

A user can add a todo via keyboard-first input (Enter submits), see it appear instantly via optimistic UI, and — if the network fails — see an inline error without losing what they typed. The product crosses from "viewable" to "useful."

**FRs covered:** FR1, FR11 (write path), FR13, FR14 (create), FR16 (create failures), FR17, FR19 (first real surfacing), FR20, FR23 (input validation via TypeBox), FR25 (first real VALIDATION_ERROR path)

**Supporting NFRs:** NFR1, NFR5, NFR6, NFR9, NFR22, NFR23

### Epic 3: Managing Todos

A user can toggle a todo's completion state (visibly distinct from active via both typography and accessible name), revert it back, and delete it — all via keyboard or mouse. A failure on one todo doesn't affect any others. The product is feature-complete as a CRUD todo app.

**FRs covered:** FR3, FR4, FR5, FR7, FR14 (toggle/delete), FR15 (full keyboard loop closes here), FR16 (toggle/delete failures), FR18, FR22, FR23, FR28 (non-color status)

**Supporting NFRs:** NFR1, NFR2, NFR5, NFR7, NFR14

### Epic 4: Production-Quality Surface

The app meets WCAG 2.1 AA across its full surface, renders correctly at 360 px through 1024 px+, fits in the 150 KB gzipped bundle budget, survives page refresh and API restart, and can be deployed by a reviewer with `docker compose up -d` from a fresh clone. The "Experience MVP — production quality at minimum surface" promise is verifiable.

**FRs covered (full implementation / audit):** FR10 (cross-session persistence verification), FR26, FR27, FR28 (accessible-name audit)

**Supporting NFRs (primary coverage):** NFR3, NFR4, NFR8, NFR10–NFR15, NFR16, NFR17, NFR18, NFR19 (final audit), NFR21

## Epic 1: Foundation & Viewing Todos

A visitor can open the app, see a rendering page with either a populated todo list ordered by recency or a first-class empty state, with a loading indicator during the initial fetch. The backend is reachable and serving real data from durable SQLite storage.

### Story 1.1: Monorepo Bootstrap & Running Skeleton

As a reviewer cloning this repository for the first time,
I want a single documented command to bring the project from a fresh clone to both apps running locally with a reachable health endpoint,
So that I can confirm the full-stack skeleton works before any feature code is added.

**Acceptance Criteria:**

**Given** a fresh clone of the repository with Node 22 LTS and pnpm installed,
**When** I run `pnpm install && pnpm dev` from the repo root,
**Then** both the Vite dev server (on port 5173) and the Fastify backend (on port 3000) start concurrently without errors
**And** visiting `http://localhost:5173` renders an empty `<App />` with no console errors
**And** `curl http://localhost:3000/api/v1/healthz` returns HTTP 200 with a JSON body
**And** `curl http://localhost:5173/api/v1/healthz` also returns HTTP 200 (confirming the Vite dev proxy is routing `/api/*` to Fastify).

**Given** the repository structure after bootstrap,
**When** I inspect the file tree,
**Then** it matches the structure prescribed in the architecture document: `apps/web/` (Vite React-TS template), `apps/api/` (hand-rolled minimal Fastify), root `pnpm-workspace.yaml` declaring `packages: [ 'apps/*' ]`, root `package.json` with `dev`, `build`, `typecheck`, `test` scripts, `tsconfig.base.json` with strict options, `.env.example`, `.gitignore` (excluding `node_modules/`, `dist/`, `.env`, `*.sqlite`).

**Given** both apps in their initial state,
**When** I inspect each `package.json`,
**Then** each declares `"type": "module"`
**And** TypeScript is configured strict end-to-end (extending `tsconfig.base.json`)
**And** the api depends on `fastify`, `@fastify/static`, `@fastify/helmet`, `@fastify/type-provider-typebox`, `@sinclair/typebox`, `better-sqlite3`, and dev-deps `typescript`, `tsx`, `@types/node`, `@types/better-sqlite3`
**And** the web depends on `react`, `react-dom`, `@tanstack/react-query`.

**Given** the Fastify dev server,
**When** any unhandled exception occurs in a handler (trivially verified by adding a throwing test route and removing it),
**Then** Fastify's default Pino logger emits a structured JSON log line to stdout.

**Given** NFR19 (no speculative scaffolding),
**When** I review what was added,
**Then** there are no unused directories (`src/utils/`, `src/services/`, `src/controllers/`, `src/lib/`, `packages/`) and no speculative Phase 2/3 scaffolding (no auth middleware, user models, feature flags, migration runners, CI config).

### Story 1.2: Backend Todos Table, List Endpoint & Error Envelope

As a frontend developer (or curl-wielding reviewer),
I want a working `GET /api/v1/todos` endpoint backed by a durable SQLite table, with the full error-envelope contract in place,
So that every subsequent endpoint can be built against a fully-established data layer and error contract.

**Acceptance Criteria:**

**Given** the running backend,
**When** the app starts up for the first time against a fresh SQLite file,
**Then** `apps/api/src/schema.sql` is executed to create the `todos` table (`id TEXT PRIMARY KEY`, `text TEXT NOT NULL`, `completed INTEGER NOT NULL DEFAULT 0`, `created_at INTEGER NOT NULL`) and the `idx_todos_created_at` index, via `CREATE TABLE IF NOT EXISTS` (idempotent).

**Given** an empty `todos` table,
**When** I send `GET /api/v1/todos`,
**Then** the response is `200 OK` with body `{ "todos": [] }`
**And** the `Content-Type` is `application/json`.

**Given** `todos` rows seeded directly via SQL (three rows with different `created_at` values),
**When** I send `GET /api/v1/todos`,
**Then** the response is `200 OK` with body `{ "todos": [...] }` where todos are ordered by `created_at` descending (most recent first)
**And** each todo has shape `{ id: string, text: string, completed: boolean, createdAt: number }` — `camelCase` wire format with `createdAt` as unix milliseconds and `completed` as an actual JSON boolean (not `0`/`1`).

**Given** the data-layer boundary,
**When** I grep the codebase for `better-sqlite3` imports or raw SQL strings,
**Then** the only occurrences are in `apps/api/src/db.ts` and `apps/api/src/schema.sql`
**And** all prepared statements (`listTodos`, `getTodoById`) and the `toWireTodo(DbTodo): Todo` mapper live in `db.ts`.

**Given** the TypeBox contract,
**When** I inspect `apps/api/src/schemas.ts`,
**Then** `TodoSchema`, `TodosListResponseSchema`, and `ErrorSchema` are defined using TypeBox
**And** the `GET /api/v1/todos` handler registers the response schema via `@fastify/type-provider-typebox`.

**Given** the error envelope,
**When** a handler throws `new AppError(404, 'NOT_FOUND', 'Todo not found.')` (trivially verifiable with a temporary test route) or when an unexpected exception propagates,
**Then** the response body is `{ "error": { "code": "...", "message": "..." } }` with the correct HTTP status (`404` for `NOT_FOUND`, `500 INTERNAL_ERROR` for unexpected exceptions)
**And** the response never includes stack traces, internal identifiers, or raw exception messages (NFR22)
**And** the formatting happens in exactly one place: `app.setErrorHandler(...)` in `apps/api/src/index.ts`.

**Given** the integration test suite,
**When** I run `pnpm --filter @todo/api test`,
**Then** tests use `better-sqlite3` with `:memory:` (no mocks) and cover: empty-list response, ordered-list response, and the error envelope shape.

**Given** the `DB_PATH` environment variable,
**When** the app is started with `DB_PATH=./todo.sqlite`,
**Then** the SQLite file is created at that path and persists across process restarts (FR10 foundation).

### Story 1.3: Frontend List Rendering with Empty, Loading & Error States

As Alex (the single user),
I want to open the app's URL and immediately see the current state of my todo list — empty, loading, or populated — without any onboarding or modal,
So that I form an accurate mental model of the app in the first second of contact.

**Acceptance Criteria:**

**Given** the app at `http://localhost:5173` with the backend running and an empty `todos` table,
**When** I load the page,
**Then** I briefly see a loading indicator (e.g., "Loading…" text) while `useTodos()` is pending
**And** once the fetch resolves I see an empty-state message that both explains the list is empty and invites me to add one (e.g., "Nothing to do. Add your first task.") — a distinct DOM surface, not a zero-item rendered list (FR8, FR9).

**Given** the backend seeded with three todos (two active, one completed),
**When** I load the page,
**Then** after the loading state resolves, I see all three todos rendered as list items inside a semantic `<ul>`
**And** they appear in `createdAt` descending order (most recent first — FR6)
**And** the completed todo is visibly distinguishable from the active ones (at minimum: different color or text treatment — full typographic + aria treatment arrives in Epic 3, FR7 / FR28) (FR2).

**Given** the backend is unreachable (e.g., API stopped) or returns a 5xx,
**When** I load the page,
**Then** I see an inline, non-blocking error surface at the list level with a retry affordance (a button that re-invokes `refetch`)
**And** the error surface uses client-authored copy, never the raw server `message` (FR19).

**Given** the frontend module boundaries,
**When** I inspect `apps/web/src/`,
**Then** `main.tsx` wraps the app in a `QueryClientProvider` with a single `QueryClient` instance
**And** `queries.ts` exports `useTodos` and is the **only** module importing from `@tanstack/react-query`
**And** `api.ts` exports the fetch wrapper (returning parsed JSON or throwing a typed `ApiError`), the `Todo` wire type, and the `ApiError` type — and is the only module calling `fetch`
**And** `components/TodoList.tsx` renders the four list states (loading / empty / populated / error) using semantic HTML (`<ul>`, `<li>`).

**Given** accessibility baseline expectations seeded at this story,
**When** I inspect `apps/web/src/styles.css` and the rendered markup,
**Then** list items use semantic `<li>` elements (not `<div>` with `role="listitem"`)
**And** a baseline `:focus-visible` style exists (will be audited in full in Epic 4 — this just ensures the pattern is in place from day one).

**Given** the frontend test suite,
**When** I run `pnpm --filter @todo/web test`,
**Then** tests use React Testing Library and cover: loading state, empty state, populated state (with ordering assertion), and error state with retry.

## Epic 2: Capturing Todos

A user can add a todo via keyboard-first input (Enter submits), see it appear instantly via optimistic UI, and — if the network fails — see an inline error without losing what they typed. The product crosses from "viewable" to "useful."

### Story 2.1: Backend `POST /api/v1/todos` with Validation & UUIDv7 IDs

As a frontend developer (or curl-wielding reviewer),
I want a validated `POST /api/v1/todos` endpoint that persists a new todo and returns its canonical wire shape,
So that the frontend has a reliable, typed contract to implement optimistic create against.

**Acceptance Criteria:**

**Given** a running backend with the `todos` table in place,
**When** I send `POST /api/v1/todos` with body `{ "text": "buy milk" }` and `Content-Type: application/json`,
**Then** the response is `201 Created` with body `{ id: string, text: "buy milk", completed: false, createdAt: number }`
**And** `id` is a valid UUIDv7 string generated in the API layer (not the database)
**And** `createdAt` is a unix-millisecond integer equal to the server's time at insertion (within test tolerance)
**And** `completed` is `false`.

**Given** a successful create response,
**When** I subsequently send `GET /api/v1/todos`,
**Then** the created todo appears in the list
**And** it is ordered correctly relative to its `createdAt` (FR6, FR10 foundation, FR24 verified).

**Given** TypeBox input validation,
**When** I send any of these invalid bodies — `{}` (missing `text`), `{ "text": "" }` (empty), `{ "text": "a".repeat(501) }` (501 chars), `{ "text": 42 }` (wrong type), or a non-JSON body — ,
**Then** the response is `400 Bad Request` with body `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`
**And** the error is produced by the single `setErrorHandler` (not by the handler calling `reply.code(400).send(...)` directly)
**And** the `message` is user-safe and never contains raw AJV/TypeBox internals, stack traces, or field paths that leak schema internals (NFR22).

**Given** boundary-valid input,
**When** I send `{ "text": "a" }` (1 char) or `{ "text": "a".repeat(500) }` (500 chars),
**Then** both succeed with `201 Created`.

**Given** the data-layer boundary,
**When** I inspect the create code path,
**Then** the `INSERT INTO todos` prepared statement and a `createTodo({ id, text, createdAt })` function both live in `apps/api/src/db.ts` (alongside the Epic 1 `listTodos`)
**And** no SQL string appears anywhere else in `apps/api/src/`.

**Given** NFR5 (durable before 2xx),
**When** I inspect the handler for `POST /api/v1/todos`,
**Then** it calls `createTodo(...)` synchronously via `better-sqlite3` and returns the `201` response only after `.run()` returns
**And** there is no async write-behind, no queue, no deferred persistence.

**Given** the integration test suite,
**When** I run `pnpm --filter @todo/api test`,
**Then** tests cover: happy path (201 + correct wire shape), each validation boundary listed above, durability (POST then GET returns the row), and the error envelope shape for `VALIDATION_ERROR`.

**Given** UUIDv7 generation,
**When** I inspect `apps/api/src/ids.ts`,
**Then** the generator is small (either hand-rolled or a tiny dependency — architecture §Gap Analysis gives latitude) and produces lexicographically-sortable UUIDs with a time-ordered prefix.

### Story 2.2: Frontend Create Form with Optimistic UI & Input Preservation

As Alex,
I want to type a todo, press Enter, and see it appear in the list immediately — and if the network hiccups, see an inline message and keep my typed text so I can retry,
So that capturing a thought feels instantaneous and no input is ever lost.

**Acceptance Criteria:**

**Given** the app loaded with an empty list,
**When** I type "buy milk" into the new-todo input and press Enter,
**Then** within 100 ms the todo appears at the top of the list (optimistic insertion via `onMutate`, NFR1, FR14)
**And** the input field is cleared **after** the server responds 201 (not before — FR17 prerequisite)
**And** once the server responds, the optimistic entry is replaced with the server's canonical `Todo` (invalidation of `['todos']` in `onSuccess`).

**Given** the new-todo form,
**When** I submit it,
**Then** submission works via pressing Enter with the input focused (native `<form onSubmit>`, no custom `keydown` handlers — FR13)
**And** submission is also possible via a submit button if one is rendered, but a button is **not required** for the keyboard-only path
**And** submitting an empty or whitespace-only input is a no-op client-side (no request sent, input not cleared).

**Given** the backend rejecting the create (e.g., simulated by stopping the API, sending a value the server rejects, or injecting a network failure),
**When** I type "call plumber" and press Enter,
**Then** the optimistic entry is rolled back from the list (via `onError` restoring the snapshot) (FR18 foundation, FR16)
**And** an inline, non-blocking error surface appears near the form identifying the failed create and offering an implicit retry (the text is still in the input — just press Enter again) (FR16)
**And** the typed text "call plumber" **remains in the input field** (FR17, NFR9)
**And** the error copy is client-authored (from `errorMessages.ts`, keyed by the error `code` — `VALIDATION_ERROR` → "Text must be between 1 and 500 characters.", `INTERNAL_ERROR` → "Something went wrong. Please try again.", network failure → "Couldn't save — check your connection and retry.") — the server's raw `message` is never rendered verbatim (FR19).

**Given** the frontend module boundaries,
**When** I inspect `apps/web/src/`,
**Then** `useCreateTodo` lives in `queries.ts` and is the only place `useMutation` is used for create
**And** `components/NewTodoForm.tsx` consumes `useCreateTodo()` and owns only its local input state via `useState`
**And** `errorMessages.ts` exports a `messageForCode(code: string): string` helper (or equivalent map) that `NewTodoForm` uses to render error copy
**And** `components/NewTodoForm.tsx` never calls `fetch` directly.

**Given** the optimistic-UI pattern,
**When** I inspect the `useCreateTodo` implementation,
**Then** it follows the prescribed shape: `onMutate` snapshots `['todos']` cache and applies the optimistic insert (with a temporary id like `optimistic-{uuid}` and `createdAt: Date.now()`); `onError` restores the snapshot and records the failure for inline display; `onSuccess` invalidates `['todos']` and (separately) the form component's input is cleared in the mutation's `onSuccess` callback path.

**Given** accessibility,
**When** I interact with the form via keyboard only,
**Then** the input has an associated `<label>` (visible or `aria-label`-equivalent) so screen readers announce its purpose (NFR10 baseline)
**And** the input has a visible `:focus-visible` outline.

**Given** the frontend test suite,
**When** I run `pnpm --filter @todo/web test`,
**Then** tests cover: happy-path create (optimistic insert → replace with server todo, input clears only on success), validation-error path (rollback + inline error + input preserved), network-failure path (rollback + inline error + input preserved), and empty-input no-op.

**Given** NFR19 (no speculative scaffolding),
**When** I inspect `errorMessages.ts`,
**Then** only the error codes currently surfaced by the create flow are mapped (`VALIDATION_ERROR`, `INTERNAL_ERROR`, and a generic network-failure fallback) — additional codes are added in subsequent stories as they become user-visible.

## Epic 3: Managing Todos

A user can toggle a todo's completion state (visibly distinct from active via both typography and accessible name), revert it back, and delete it — all via keyboard or mouse. A failure on one todo doesn't affect any others. The product is feature-complete as a CRUD todo app.

### Story 3.1: Backend `PATCH` and `DELETE` Endpoints with NOT_FOUND Handling

As a frontend developer (or curl-wielding reviewer),
I want `PATCH /api/v1/todos/:id` to update completion state and `DELETE /api/v1/todos/:id` to remove a todo, both with proper `NOT_FOUND` handling,
So that the frontend has a complete CRUD contract to implement toggle and delete against.

**Acceptance Criteria:**

**Given** a `todos` row with `id = X` and `completed = 0`,
**When** I send `PATCH /api/v1/todos/X` with body `{ "completed": true }`,
**Then** the response is `200 OK` with body `{ id: "X", text: "...", completed: true, createdAt: ... }` (the full canonical `Todo` wire shape)
**And** a subsequent `GET /api/v1/todos` shows the row with `completed: true`.

**Given** a `todos` row with `completed = 1`,
**When** I send `PATCH /api/v1/todos/X` with body `{ "completed": false }`,
**Then** the response is `200 OK` with `completed: false` (bidirectional revert — FR4).

**Given** a `todos` row with `id = X`,
**When** I send `DELETE /api/v1/todos/X`,
**Then** the response is `204 No Content` with an empty body (FR5, architecture §Format Patterns)
**And** a subsequent `GET /api/v1/todos` no longer contains the row.

**Given** no `todos` row with `id = nonexistent`,
**When** I send `PATCH /api/v1/todos/nonexistent` with body `{ "completed": true }` or `DELETE /api/v1/todos/nonexistent`,
**Then** the response is `404 Not Found` with body `{ "error": { "code": "NOT_FOUND", "message": "Todo not found." } }`
**And** the error is produced via `throw new AppError(404, 'NOT_FOUND', 'Todo not found.')` (not via direct `reply.code(404).send(...)`).

**Given** TypeBox input validation on PATCH,
**When** I send `PATCH /api/v1/todos/X` with `{}` (missing `completed`), `{ "completed": "true" }` (wrong type), or `{ "completed": true, "text": "..." }` (unknown field),
**Then** the response is `400 Bad Request` with `VALIDATION_ERROR` envelope
**And** the PATCH schema permits `completed` only; `text` edits are out of scope in v1 (explicit post-MVP per PRD).

**Given** the data-layer boundary,
**When** I inspect `apps/api/src/db.ts`,
**Then** `updateTodoCompletion(id, completed)` and `deleteTodo(id)` prepared statements live there alongside `listTodos` and `createTodo`
**And** each returns enough information for the handler to detect "row not found" (e.g., via the `changes` property of `better-sqlite3`'s run result)
**And** no SQL string appears anywhere else in `apps/api/src/`.

**Given** NFR5 (durable before 2xx) and FR24,
**When** I inspect the handlers,
**Then** `PATCH` returns after the UPDATE `.run()` completes; `DELETE` returns after the DELETE `.run()` completes
**And** all writes are synchronous `better-sqlite3` calls.

**Given** the integration test suite,
**When** I run `pnpm --filter @todo/api test`,
**Then** tests cover: PATCH happy path (active → completed, completed → active), DELETE happy path, `NOT_FOUND` for both verbs on unknown id, `VALIDATION_ERROR` on malformed PATCH body, and `204` empty-body shape on DELETE.

### Story 3.2: Frontend Toggle Completion with Optimistic UI & Non-Color State Indication

As Alex,
I want to click (or keyboard-toggle) a checkbox next to a todo to mark it complete, see it instantly become visually and semantically distinct from active todos, and click it again to revert — with a per-item inline error if the server rejects the change,
So that I can curate what's done without mouse-only friction and without my whole list disappearing if one toggle fails.

**Acceptance Criteria:**

**Given** the app showing an active todo "buy milk",
**When** I click (or focus and press Space on) the checkbox next to it,
**Then** within 100 ms the todo is rendered as completed (NFR1, FR14) — specifically: the checkbox appears checked, the text has a strikethrough treatment (FR7), and the checkbox's accessible name reflects the new state (e.g., `aria-label="buy milk, completed"`) (FR28, NFR14).

**Given** a completed todo,
**When** I click its checkbox,
**Then** within 100 ms it reverts to active — checkbox unchecked, strikethrough removed, accessible name no longer reads "completed" (FR4, FR7).

**Given** the server rejecting the PATCH (e.g., API stopped, or the id was stale),
**When** I toggle a todo,
**Then** the optimistic state reverts to the previous value (via `onError` restoring the snapshot)
**And** an inline, non-blocking error indicator appears **on that specific todo's row** (not at the list level, not as a modal, not as a global toast) (FR16, FR18)
**And** the error copy is client-authored via `errorMessages.ts` (adding `NOT_FOUND` → "This todo no longer exists. Refresh to update the list." and leveraging the existing `INTERNAL_ERROR` / network-failure entries from Epic 2) (FR19)
**And** other todos in the list remain fully interactive (FR18).

**Given** the `TodoItem` component,
**When** I inspect its markup,
**Then** it uses a real `<input type="checkbox">` (not a styled `<div>` with `role="checkbox"`)
**And** the checkbox has an associated accessible name that includes the todo text and completion state (e.g., via `aria-label` or visible label text) (NFR14, FR28)
**And** the delete affordance is not yet wired (delete arrives in Story 3.3 — the TodoItem renders a placeholder button slot or no delete button until then; whichever keeps 3.2 standalone).

**Given** the frontend module boundaries,
**When** I inspect `apps/web/src/`,
**Then** `useToggleTodo` lives in `queries.ts` and follows the same optimistic pattern as `useCreateTodo`: `onMutate` snapshots `['todos']` + applies optimistic toggle by id; `onError` rolls back + records per-id failure state; `onSuccess` invalidates `['todos']`
**And** `TodoItem.tsx` consumes `useToggleTodo()` and calls `mutate(id, completed)` — it never calls `fetch` directly.

**Given** keyboard operability,
**When** I navigate the list with Tab,
**Then** focus moves through checkboxes in visual order
**And** each checkbox shows a visible `:focus-visible` outline (NFR11, NFR12)
**And** pressing Space on a focused checkbox toggles it (native browser behavior, no custom handler required).

**Given** NFR13 (contrast) and NFR15 (tap-target size) as baselines,
**When** I inspect the rendered checkbox and its label,
**Then** the checkbox + clickable label hit area is at least 44×44 CSS pixels
**And** the completed-state styling (strikethrough + dimmed color) still meets 4.5:1 text contrast ratio against the background (full audit arrives in Epic 4 Story 4.3, but this story sets the pattern).

**Given** the frontend test suite,
**When** I run `pnpm --filter @todo/web test`,
**Then** tests cover: active→completed happy path (optimistic + visual change), completed→active revert, server-rejection rollback with per-item error, and cross-item isolation (failing toggle on todo A does not affect todo B).

### Story 3.3: Frontend Delete with Optimistic Removal & Closing the Keyboard Loop

As Alex,
I want a delete affordance on each todo that removes it instantly, isolates any failure to that single row, and completes my full create/toggle/delete journey using only keyboard input,
So that the product is feature-complete and usable without a mouse.

**Acceptance Criteria:**

**Given** the app showing at least one todo,
**When** I click (or focus and press Enter/Space on) that todo's delete button,
**Then** within 100 ms the todo is removed from the rendered list (optimistic removal, NFR1, FR14).

**Given** the server rejecting the DELETE (e.g., API stopped, or a `NOT_FOUND`),
**When** I delete a todo,
**Then** the optimistic removal is reverted — the todo reappears at its original list position (via `onError` restoring the snapshot)
**And** an inline, non-blocking error indicator appears on that todo's row (not globally) using `errorMessages.ts` copy (FR16, FR18, FR19)
**And** all other todos remain fully interactive (FR18 — now rigorously exercised: create, toggle, and delete can each fail on any single item without poisoning the list).

**Given** the full keyboard loop (FR15),
**When** I use only the keyboard starting from a freshly-loaded app,
**Then** I can: Tab to the new-todo input, type text, press Enter to create (Story 2.2) → Tab to the first todo's checkbox, press Space to toggle (Story 3.2) → Tab to its delete button, press Enter or Space to delete (this story)
**And** every interactive element shows a visible `:focus-visible` outline during this flow (NFR11, NFR12)
**And** at no point is a mouse or touch event required.

**Given** the `TodoItem` component,
**When** I inspect its markup,
**Then** the delete affordance is a real `<button type="button">` (not a `<div onclick>` or a link)
**And** it has an accessible name that identifies which todo it deletes (e.g., `aria-label="Delete: buy milk"`)
**And** if the delete button is visually revealed on hover (a common pattern), it has a touch-accessible equivalent — either always-visible on touch devices via media query, or always in the focus order (PRD §Responsive & Touch Posture).

**Given** the frontend module boundaries,
**When** I inspect `apps/web/src/`,
**Then** `useDeleteTodo` lives in `queries.ts` and follows the optimistic pattern: `onMutate` snapshots `['todos']` + removes by id; `onError` rolls back + records per-id failure state; `onSuccess` invalidates `['todos']`
**And** `TodoItem.tsx` consumes both `useToggleTodo()` and `useDeleteTodo()` and calls their respective `mutate(id)` methods.

**Given** NFR15 (tap-target size),
**When** I inspect the rendered delete button on a touch viewport,
**Then** its hit area is at least 44×44 CSS pixels.

**Given** the frontend test suite,
**When** I run `pnpm --filter @todo/web test`,
**Then** tests cover: delete happy path (optimistic removal + server confirmation), server-rejection rollback with per-item error + original position restored, and keyboard-only full-loop test (create → toggle → delete with `userEvent.keyboard`).

## Epic 4: Production-Quality Surface

The app meets WCAG 2.1 AA across its full surface, renders correctly at 360 px through 1024 px+, fits in the 150 KB gzipped bundle budget, survives page refresh and API restart, and can be deployed by a reviewer with `docker compose up -d` from a fresh clone. The "Experience MVP — production quality at minimum surface" promise is verifiable.

### Story 4.1: Responsive Design Pass at 360 px and 1024 px+

As Alex on any device,
I want the app to render correctly and be fully functional on both a narrow phone viewport and a desktop window,
So that I can add/toggle/delete todos from whatever device is nearest, without "mobile issues" undermining the production-quality demo.

**Acceptance Criteria:**

**Given** the deployed app,
**When** I load it in a viewport of width 360 px (mobile-portrait floor per FR26),
**Then** all content fits without horizontal scroll
**And** the new-todo input is fully usable (text not clipped, submit path works via on-screen keyboard Enter)
**And** every todo's checkbox and delete button are visible without requiring hover (hover-only reveal is not acceptable on touch — PRD §Responsive & Touch Posture)
**And** each interactive element's hit area is at least 44×44 CSS pixels (NFR15).

**Given** the deployed app,
**When** I load it in a viewport of 1024 px+,
**Then** the layout uses the available width comfortably (e.g., a readable max-width container centered on screen, not a mobile column stretched full-width)
**And** the list remains legible and scannable.

**Given** intermediate viewport widths,
**When** I resize the browser from 360 px up through 1024 px,
**Then** there is no "broken zone" — the layout degrades/adapts smoothly with no content clipping, overlapping elements, or unreachable controls.

**Given** `apps/web/src/styles.css`,
**When** I inspect the responsive implementation,
**Then** it uses plain CSS media queries (no CSS-in-JS framework, per architecture §Frontend Architecture / Styling)
**And** the breakpoint set is minimal — enough to honor FR26's floor and ceiling without over-engineering.

**Given** the frontend build,
**When** I run a production build and inspect `apps/web/dist`,
**Then** the bundle still fits the 150 KB gzipped budget (NFR4 is not regressed by responsive CSS additions — verified in Story 4.3).

**Given** a test or manual QA checklist (document in README or test file),
**When** the responsive pass is complete,
**Then** there is a repeatable procedure to verify FR26 on both viewport floors before any future release.

### Story 4.2: WCAG 2.1 AA Full Audit & Fixes

As a reviewer evaluating whether this app meets its stated accessibility bar,
I want a documented audit pass that covers every surface in v1 — semantics, focus, contrast, non-color indicators, and keyboard operability — with identified issues fixed,
So that NFR10's whole-surface WCAG 2.1 AA claim is defensible, not aspirational.

**Acceptance Criteria:**

**Given** the app's full interactive surface (new-todo form, list, todo items with checkboxes and delete buttons, empty state, loading state, error states),
**When** I run an automated audit with axe-core (via a test in Vitest/RTL or a manual Chrome DevTools run) against the rendered pages in each state,
**Then** there are zero violations at WCAG 2.1 AA level
**And** the audit procedure is documented (either as a test file or a README section) so it is reproducible (NFR10).

**Given** every focusable element in the app,
**When** I navigate with Tab/Shift-Tab,
**Then** the focus order is logical (form → each todo in visual order → within each todo: checkbox then delete button)
**And** every focusable element has a visible `:focus-visible` outline that meets 3:1 contrast against its background (NFR11, NFR12).

**Given** every text element and every non-text UI state indicator (checkbox-checked state, error surface, button states),
**When** I measure contrast,
**Then** text meets ≥ 4.5:1 and non-text ≥ 3:1 against their respective backgrounds (NFR13)
**And** the completed-todo styling still meets 4.5:1 even when dimmed.

**Given** completed vs active todos,
**When** I inspect them,
**Then** completion is conveyed through at least two channels — typographic treatment (strikethrough) AND an accessible name / `aria-label` reflecting state (FR28, NFR14, architecture §Accessibility execution)
**And** the same rule applies to any other stateful UI (error indicators use icon + text, not color alone).

**Given** the full create/toggle/delete loop (FR15),
**When** I complete it using only the keyboard from a screen-reader-equivalent perspective (e.g., test with VoiceOver or NVDA, or document why not),
**Then** every action produces a clear announcement of the resulting state
**And** no action requires mouse or pointer input.

**Given** NFR15 (tap-target size),
**When** I measure every interactive element's hit area on a touch viewport,
**Then** each is at least 44×44 CSS pixels.

**Given** any fixes applied during the audit,
**When** I rerun the automated audit,
**Then** all violations are resolved and the test passes in CI or the documented manual procedure.

### Story 4.3: Bundle Budget Enforcement & Performance Verification

As the project maintainer,
I want a scripted enforcement of the 150 KB gzipped bundle budget and a documented verification of first-meaningful-paint under the PRD's conditions,
So that NFR3 and NFR4 are measurable gates, not aspirational claims.

**Acceptance Criteria:**

**Given** the production build output in `apps/web/dist`,
**When** I run `pnpm --filter @todo/web build` followed by the bundle-size script (e.g., `pnpm --filter @todo/web bundle-check` at the workspace level or a root-level script),
**Then** the script sums the gzipped size of all `.js` and `.css` files in `apps/web/dist`
**And** exits with a non-zero status if the total exceeds 150 KB
**And** exits with status 0 and prints the current total if under budget (NFR4).

**Given** the build today,
**When** I run the bundle-size script,
**Then** the current total is comfortably under 150 KB gzipped with the selected dependency set (React 19 + React DOM + TanStack Query + app code).

**Given** the app served from the production Fastify static handler,
**When** I load it on a throttled 4G connection with a 100-todo list as the payload (DevTools throttling or a documented Lighthouse run),
**Then** first meaningful paint is under 1.5 seconds (NFR3)
**And** the procedure to reproduce this measurement is documented in the README or a dedicated doc.

**Given** the root `package.json`,
**When** I inspect its `scripts`,
**Then** there is a `bundle-check` (or equivalently named) script that runs the bundle budget check
**And** the script is a few lines of inline Node or a tiny dependency — no oversized tooling (NFR19).

**Given** the script's place in the workflow,
**When** I read the README,
**Then** running `pnpm build && pnpm bundle-check` is documented as the pre-release verification step (CI integration is post-v1 per PRD).

### Story 4.4: Persistence & Reliability Verification

As Alex (and as a reviewer of the Journey 2 and Journey 3 promises in the PRD),
I want the app to demonstrably survive hard page refresh, browser close/reopen, independent-tab opens, and backend restart without data loss or UI inconsistency,
So that FR10 and NFR6–NFR9 are verified behaviors, not theoretical properties.

**Acceptance Criteria:**

**Given** the app with three todos created (two active, one completed),
**When** I hard-refresh the browser tab (Cmd/Ctrl+Shift+R),
**Then** all three todos render after the reload with the same completion states and the same ordering (FR10).

**Given** the app with todos,
**When** I close the browser entirely and reopen it to the same URL,
**Then** all todos persist (FR10).

**Given** the app open in one tab with todos loaded,
**When** I open the same URL in a second independent tab,
**Then** both tabs show a consistent view after each completes its own fetch (PRD §Technical Architecture Considerations — cross-tab sync is explicit post-MVP; each tab reconciles on its own load, not in real time).

**Given** the app running with the backend alive,
**When** I restart the backend container (`docker compose restart todo`) while the frontend tab is open,
**Then** in-flight mutations during the restart fail inline (per-item error) rather than silently disappearing (NFR6, NFR8)
**And** once the backend is back, further actions succeed
**And** after a manual refresh, the frontend view matches the server state exactly (NFR8).

**Given** the app with typed text in the new-todo input that has not yet been submitted,
**When** a transient failure occurs on the current create attempt,
**Then** the typed text remains in the input for retry (NFR9, FR17 — re-verified here holistically).

**Given** `apps/api/src/schema.sql` and the Docker compose volume,
**When** I stop the container and restart it (`docker compose down && docker compose up -d`),
**Then** the SQLite file in the named volume survives restart
**And** on start, `schema.sql` executes idempotently via `CREATE TABLE IF NOT EXISTS` (no data loss, no duplicate tables).

**Given** a documented reliability-verification procedure,
**When** I read the README,
**Then** the above scenarios are listed as a pre-release sanity checklist with concrete commands.

### Story 4.5: Dockerfile, docker-compose & Deploy-Ready README

As a reviewer wanting to see the app run in its intended deployment shape,
I want a single multi-stage Dockerfile, a single-service docker-compose.yml with a named volume, and a README that documents local setup, production deploy, manual backup, and the reverse-proxy HTTPS contract,
So that `git clone → docker compose up -d` reaches a running app and NFR17/NFR18 are trivially demonstrable.

**Acceptance Criteria:**

**Given** a fresh clone on a machine with Docker installed,
**When** I run `docker compose up -d`,
**Then** a single `todo` service starts
**And** the container's `healthcheck` against `/api/v1/healthz` passes within 30 seconds
**And** I can reach the frontend at the published port and interact with it end-to-end (create, toggle, delete).

**Given** the Dockerfile,
**When** I inspect it,
**Then** it is multi-stage with a `node:22` builder (installs pnpm workspace, runs `pnpm build` for both apps) and a `node:22-alpine` runtime (copies `apps/api/dist`, production `node_modules`, `apps/api/src/schema.sql`, and `apps/web/dist`) (architecture §Infrastructure & Deployment)
**And** the entry command is `node apps/api/dist/index.js`.

**Given** the docker-compose.yml,
**When** I inspect it,
**Then** it defines exactly one service named `todo`
**And** it mounts a named volume `todo-data` at `/data`
**And** it passes env vars `PORT`, `DB_PATH=/data/todo.sqlite`, `NODE_ENV=production`
**And** it declares a `healthcheck:` hitting `GET /api/v1/healthz` every 30s with restart after 2 consecutive failures
**And** it publishes the container port to a configurable host port.

**Given** the running container,
**When** I inspect its served routes,
**Then** `/api/v1/*` is handled by Fastify JSON routes
**And** `/` and any other path that is not a JSON API route falls through to `index.html` served from the baked-in `apps/web/dist` via `@fastify/static` (single-origin, no CORS, per architecture §Integration Points).

**Given** the README,
**When** I read it,
**Then** it includes sections for:
  1. **Local development setup** (`pnpm install && pnpm dev`) — satisfies NFR17.
  2. **Production deploy** (`docker compose up -d`) — satisfies NFR18.
  3. **Reverse-proxy HTTPS contract** — documenting that the container speaks plain HTTP on its internal port and expects an external proxy (Caddy/nginx/Cloudflare) to terminate TLS (NFR21).
  4. **Manual backup procedure** — the documented `docker compose exec todo sqlite3 /data/todo.sqlite .backup /data/backup.sqlite` incantation (architecture §Infrastructure & Deployment).
  5. **Architecture overview** — a brief description of the stack and a link to `_bmad-output/planning-artifacts/architecture.md` so a reviewer unfamiliar with the project can build an accurate mental model within 30 minutes (NFR16).

**Given** `@fastify/helmet` is registered in the bootstrap,
**When** I send a request to the deployed container,
**Then** standard Helmet security headers are present (`X-Content-Type-Options: nosniff`, etc.) (architecture §Authentication & Security).

**Given** NFR24 (no secrets in repo),
**When** I inspect the repository root,
**Then** `.env.example` is committed with placeholder values only (`PORT`, `DB_PATH`, `NODE_ENV`)
**And** `.env` is gitignored
**And** the `Dockerfile` and `docker-compose.yml` contain no secrets.

**Given** NFR19 (final scaffolding audit),
**When** I review the full repository after this story merges,
**Then** every file and directory is justified by at least one FR or NFR in this document
**And** the audit result is captured in the README's architecture-overview section or a brief note in the PR description.
