# Story 1.2: Backend Todos Table, List Endpoint & Error Envelope

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a frontend developer (or curl-wielding reviewer),
I want a working `GET /api/v1/todos` endpoint backed by a durable SQLite table, with the full error-envelope contract in place,
so that every subsequent endpoint can be built against a fully-established data layer and error contract.

## Acceptance Criteria

1. **Schema-on-startup (idempotent).** When the API boots against any SQLite file path (fresh or pre-existing), `apps/api/src/schema.sql` is executed via `db.exec(...)` and creates the `todos` table — `id TEXT PRIMARY KEY`, `text TEXT NOT NULL`, `completed INTEGER NOT NULL DEFAULT 0`, `created_at INTEGER NOT NULL` — plus the `idx_todos_created_at` index (`ON todos(created_at DESC)`). Both statements use `IF NOT EXISTS`, so a second boot is a no-op (no errors, no duplicate schema). SQLite `PRAGMA journal_mode = WAL` is applied at connection open to make concurrent reads cheap.
2. **Empty-list response.** Against an empty `todos` table, `GET /api/v1/todos` returns `200 OK` with body exactly `{ "todos": [] }`, `Content-Type: application/json; charset=utf-8`.
3. **Ordered-list response with wire mapping.** When three rows are inserted directly via SQL with distinct `created_at` values, `GET /api/v1/todos` returns `200 OK` with `{ "todos": [ ...3 items ] }` ordered by `created_at DESC` (most-recent first). Each todo has shape `{ id: string, text: string, completed: boolean, createdAt: number }` — **`camelCase`** wire keys, `createdAt` is a `number` (unix ms, same integer stored), and `completed` is an actual JSON `true`/`false` (never `0`/`1`).
4. **Data-layer boundary (grep-enforced).** `grep -rn "better-sqlite3\|CREATE TABLE\|INSERT INTO\|SELECT \|UPDATE \|DELETE FROM" apps/api/src` returns matches **only** from `apps/api/src/db.ts` and `apps/api/src/schema.sql`. All prepared statements (`listTodos`, `getTodoById` — both declared in this story even though `getTodoById` has no route consumer yet, because it's the minimum surface needed for the integration test in AC #7) and the `toWireTodo(row: DbTodo): Todo` mapper live in `db.ts`. No route handler imports `better-sqlite3` directly.
5. **TypeBox contract + Fastify type-provider wired.** `apps/api/src/schemas.ts` defines `TodoSchema`, `TodosListResponseSchema`, and `ErrorSchema` using `@sinclair/typebox`. `apps/api/src/index.ts` calls `.withTypeProvider<TypeBoxTypeProvider>()` exactly once on the Fastify instance. The `GET /api/v1/todos` handler registers the response schema (`schema: { response: { 200: TodosListResponseSchema } }`) so that Fastify validates the response shape in dev.
6. **Single error boundary (`AppError` + `setErrorHandler`).** `apps/api/src/errors.ts` exports an `AppError` class (`{ statusCode, code, message }`) and an `ERROR_CODES` union (`'VALIDATION_ERROR' | 'NOT_FOUND' | 'INTERNAL_ERROR'`). `apps/api/src/index.ts` registers exactly one `app.setErrorHandler(...)` that maps every failure into `{ error: { code, message } }` with the correct HTTP status (`400` VALIDATION_ERROR for Fastify/TypeBox schema failures, `404` for `AppError` with code `NOT_FOUND`, `500` INTERNAL_ERROR for anything else — generic message `"An unexpected error occurred."` only; never the raw `err.message`, never a stack trace, never an internal identifier, per NFR22). The real error is `app.log.error(err)`'d server-side at `level:50`. No handler ever calls `reply.code(...).send({ error: ... })` directly.
7. **Integration tests (Vitest + `:memory:` SQLite — no mocks).** `pnpm --filter @todo/api test` executes `apps/api/src/index.test.ts` (and any peer test files) and passes. Tests build a Fastify instance against an **in-memory** SQLite DB (`DB_PATH=':memory:'`), use `app.inject(...)` for HTTP requests (no network), and assert at minimum: (a) empty-list → `200 { todos: [] }`; (b) three seeded rows → `200` with todos in `created_at DESC` order and wire-format keys/types; (c) a temporary route throwing `new AppError(404, 'NOT_FOUND', 'Todo not found.')` returns `404 { error: { code: 'NOT_FOUND', message: 'Todo not found.' } }` with no stack trace in the body; (d) a temporary route throwing `new Error('kaboom')` returns `500 { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } }`. The temporary test routes are registered **only inside the test file**, never in `index.ts` / `routes.ts`.
8. **`DB_PATH` env var drives persistence.** Reading `process.env.DB_PATH` at boot, `db.ts` opens `better-sqlite3` at that path. When started with `DB_PATH=./todo.sqlite`, the file is created on first boot, the schema is applied, and a second boot against the same file sees the same rows (foundation for FR10). When `DB_PATH=':memory:'`, no file is created (used by tests).
9. **No scaffolding (NFR19).** No files created in this story that aren't needed by the story's own ACs or by one of: Story 1.3 (frontend list), Story 2.1 (POST), Story 3.1 (PATCH/DELETE). Specifically: **do** create `db.ts`, `schema.sql`, `schemas.ts`, `errors.ts`, `routes.ts`, `ids.ts`, `index.test.ts`. **Do not** create `utils/`, `services/`, `controllers/`, `plugins/`, a migration runner, a `config.ts` module, a logger factory wrapper, a DI container, a `BaseController`, or any auth/user plumbing. `ids.ts` is created now (stub implementation of `uuidv7()`) **only because the INSERT prepared statement in `db.ts` needs an id generator reachable from tests when they seed rows for AC #3/#7** — it is first consumed by a route handler in Story 2.1. If `uuidv7` landing here feels speculative, prefer importing the generator from an existing dep; see Dev Notes → "UUIDv7 source".

## Tasks / Subtasks

- [x] **Task 1 — Install test dependencies** (AC: #7)
  - [x] 1.1 `pnpm --filter @todo/api add -D vitest @vitest/coverage-v8`. Do **not** add `supertest`, `nock`, `jest`, `ts-jest`, or `@types/jest` — Fastify's built-in `app.inject(...)` is the HTTP test mechanism; Vitest owns the runner.
  - [x] 1.2 Add `vitest.config.ts` at `apps/api/vitest.config.ts` only if defaults don't suffice. Start without one; add only if `tsx` + Vitest ESM defaults can't resolve TypeScript. If needed, the minimum config is `export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } })`. Do **not** add `globals: true`; explicit imports (`import { describe, it, expect } from 'vitest'`) keep intent obvious.
  - [x] 1.3 Confirm `apps/api/package.json` `"test": "vitest run"` script (already declared in Story 1.1 Task 3.1) now resolves Vitest. Root `pnpm test` should also green-light after Task 6 (no frontend tests yet; `apps/web`'s `test` script is still absent — pnpm's `-r run test` tolerates missing scripts).

- [x] **Task 2 — Author `schema.sql`** (AC: #1)
  - [x] 2.1 Create `apps/api/src/schema.sql` with **exactly** the two statements specified in architecture.md §Data Architecture (copy verbatim; do not "improve" formatting): `CREATE TABLE IF NOT EXISTS todos (...)` with columns `id TEXT PRIMARY KEY`, `text TEXT NOT NULL`, `completed INTEGER NOT NULL DEFAULT 0`, `created_at INTEGER NOT NULL`; then `CREATE INDEX IF NOT EXISTS idx_todos_created_at ON todos(created_at DESC);`.
  - [x] 2.2 Ensure `apps/api/tsconfig.json` allows emission / copy of `schema.sql` **into `dist/`** at build time. Option A (preferred — zero build plumbing): read the SQL at runtime via `fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')` inside `db.ts`, and add a postbuild step to `apps/api/package.json` `"build": "tsc && cp src/schema.sql dist/schema.sql"`. Option B (rejected): inline the SQL as a string literal in `db.ts` — makes the two canonical locations (AC #4 grep clause) harder to explain. Use Option A.

- [x] **Task 3 — Implement `errors.ts`** (AC: #6)
  - [x] 3.1 Create `apps/api/src/errors.ts` exporting:
    ```ts
    export const ERROR_CODES = ['VALIDATION_ERROR', 'NOT_FOUND', 'INTERNAL_ERROR'] as const;
    export type ErrorCode = (typeof ERROR_CODES)[number];
    export class AppError extends Error {
      constructor(public readonly statusCode: number, public readonly code: ErrorCode, message: string) {
        super(message);
        this.name = 'AppError';
      }
    }
    ```
    Nothing more. No `ValidationError extends AppError`. No `isAppError(err): err is AppError` helper (use `err instanceof AppError` directly in the error handler — one call-site, no helper needed).

- [x] **Task 4 — Implement `schemas.ts` (TypeBox contracts)** (AC: #5)
  - [x] 4.1 Create `apps/api/src/schemas.ts`:
    ```ts
    import { Type, type Static } from '@sinclair/typebox';
    export const TodoSchema = Type.Object({
      id: Type.String(),
      text: Type.String({ minLength: 1, maxLength: 500 }),
      completed: Type.Boolean(),
      createdAt: Type.Integer(),
    });
    export type Todo = Static<typeof TodoSchema>;
    export const TodosListResponseSchema = Type.Object({ todos: Type.Array(TodoSchema) });
    export type TodosListResponse = Static<typeof TodosListResponseSchema>;
    export const ErrorSchema = Type.Object({
      error: Type.Object({ code: Type.String(), message: Type.String() }),
    });
    export type ErrorResponse = Static<typeof ErrorSchema>;
    ```
  - [x] 4.2 Do **not** author `CreateTodoBodySchema` or `UpdateTodoBodySchema` in this story — those first have consumers in Story 2.1 (`POST`) and Story 3.1 (`PATCH`). NFR19.

- [x] **Task 5 — Implement `ids.ts`** (AC: #9 — minimal surface only)
  - [x] 5.1 Create `apps/api/src/ids.ts` with a single export: `export function uuidv7(): string`. See Dev Notes → "UUIDv7 source" for the two acceptable implementations (native `crypto.randomUUID()` v4 fallback is **not** acceptable — sort-order by time is the whole reason we chose UUIDv7 per architecture.md §Data Architecture lines 288-290).
  - [x] 5.2 The function takes no parameters and returns a lowercase hyphenated 36-char UUID string. No `new UuidV7Generator()` class, no caching, no options object.

- [x] **Task 6 — Implement `db.ts`** (AC: #1, #3, #4, #8)
  - [x] 6.1 Create `apps/api/src/db.ts` exporting:
    - `type DbTodo = { id: string; text: string; completed: 0 | 1; created_at: number; }` — the raw row shape (snake_case, integer booleans).
    - `function openDb(dbPath: string): Database` — opens `better-sqlite3` at `dbPath`, sets `PRAGMA journal_mode = WAL` (no-op on `:memory:` but harmless), reads `schema.sql` via `fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')`, runs `db.exec(schemaSql)`, prepares the statements listed below, returns an object bundling the underlying `Database` plus the prepared statements and helpers.
    - Prepared statements: `listTodos` = `SELECT id, text, completed, created_at FROM todos ORDER BY created_at DESC`; `getTodoById` = `SELECT id, text, completed, created_at FROM todos WHERE id = ?`. **Author only these two in this story.** `insertTodo`, `updateTodoCompleted`, `deleteTodo` land in Stories 2.1 / 3.1.
    - `function toWireTodo(row: DbTodo): Todo` — maps `created_at` → `createdAt`, `completed` (`0 | 1`) → boolean. Import `Todo` from `./schemas.ts`.
    - `function listTodosWire(db: OpenDb): Todo[]` — `db.listTodos.all() as DbTodo[]` piped through `toWireTodo` (single call-site, but keeping the SQL-to-wire boundary inside `db.ts` is the whole point of AC #4).
  - [x] 6.2 `openDb` must **not** import from `routes.ts` / `index.ts` / `schemas.ts`-beyond-types. `db.ts` is a leaf module: imports `better-sqlite3`, `node:fs`, `node:url`, and the `Todo` type. No side-effects at module load (no `openDb()` call at the top level) — the caller in `index.ts` controls the lifecycle.
  - [x] 6.3 Read the DB path from a function parameter, **not** from `process.env` — `index.ts` reads `process.env.DB_PATH ?? './todo.sqlite'` and passes the resolved path to `openDb`. Keeping env-reading out of `db.ts` is what makes AC #7's `:memory:` tests cheap — tests call `openDb(':memory:')` directly.

- [x] **Task 7 — Implement `routes.ts`** (AC: #2, #3, #4, #5)
  - [x] 7.1 Create `apps/api/src/routes.ts` exporting `export async function registerRoutes(app: FastifyInstance, db: OpenDb): Promise<void>`.
  - [x] 7.2 Register `GET /api/v1/todos` inside `registerRoutes`. Handler body:
    ```ts
    app.get(
      '/api/v1/todos',
      { schema: { response: { 200: TodosListResponseSchema } } },
      async () => ({ todos: listTodosWire(db) }),
    );
    ```
    The schema is enforced by `@fastify/type-provider-typebox`. No `try/catch` — throws bubble to the single `setErrorHandler`.
  - [x] 7.3 Do **not** register `/api/v1/todos/:id` `GET`, `POST /api/v1/todos`, `PATCH`, `DELETE`, or any other routes in this story. `healthz` stays in `index.ts` (it predates `registerRoutes`). NFR19.

- [x] **Task 8 — Rewire `index.ts`** (AC: #1, #5, #6, #8)
  - [x] 8.1 Edit `apps/api/src/index.ts` to:
    - Import `TypeBoxTypeProvider` from `@fastify/type-provider-typebox` and attach it via `const app = Fastify({ logger: true }).withTypeProvider<TypeBoxTypeProvider>()`. After this call, the `app` reference used to register routes must be the `withTypeProvider`-typed one (don't re-assign to an un-typed variable).
    - Keep the existing `await app.register(helmet);` line.
    - Read `const dbPath = process.env.DB_PATH ?? './todo.sqlite';`. Call `const db = openDb(dbPath);` **before** registering routes.
    - Keep the existing `GET /api/v1/healthz` handler (unchanged).
    - Call `await registerRoutes(app, db);`.
    - Register the single `app.setErrorHandler(...)`:
      ```ts
      app.setErrorHandler((err, _req, reply) => {
        // TypeBox/Ajv schema validation failures
        if (err.validation) {
          return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: err.message } });
        }
        if (err instanceof AppError) {
          return reply.code(err.statusCode).send({ error: { code: err.code, message: err.message } });
        }
        // Unknown — NFR22: never leak err.message or err.stack
        app.log.error(err);
        return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
      });
      ```
      Notes: `err.validation` is how Fastify flags Ajv/TypeBox validation failures — the `err.message` emitted by Fastify's validator is already user-safe (e.g., `"body must have required property 'text'"`) and does **not** contain a stack trace, so forwarding it as `message` is intentional (this is the only place the client ever sees a backend-authored `message` — the frontend's `errorMessages.ts`, arriving Story 2.1/2.2, will still prefer code-keyed copy per FR19).
    - Add `const port = Number(process.env.PORT ?? 3000);` (already present) and `await app.listen({ port, host: '0.0.0.0' });` (already present).
    - Add a graceful-shutdown handler **only if** the dev agent encounters Vitest hanging after `app.inject(...)` tests — otherwise do not add one; architecture.md does not require it in v1, and adding one is NFR19 scaffolding.
  - [x] 8.2 Remove the `// Note: @fastify/static is intentionally not registered here` comment from Story 1.1 only if the new code displaces it visually; keep the intent (no `@fastify/static` yet) — **do not register it** in this story. Story 4.5 wires it.

- [x] **Task 9 — Integration tests** (AC: #2, #3, #6, #7)
  - [x] 9.1 Create `apps/api/src/index.test.ts`. For each test, build a fresh Fastify instance against `:memory:`:
    ```ts
    import Fastify from 'fastify';
    import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
    import { openDb } from './db';
    import { registerRoutes } from './routes';
    import { AppError } from './errors';

    function buildTestApp() {
      const app = Fastify({ logger: false }).withTypeProvider<TypeBoxTypeProvider>();
      const db = openDb(':memory:');
      // Test-only routes that the production bundle never sees:
      app.get('/__test/not-found', async () => { throw new AppError(404, 'NOT_FOUND', 'Todo not found.'); });
      app.get('/__test/boom', async () => { throw new Error('kaboom'); });
      app.setErrorHandler(/* copy from index.ts verbatim, OR better: extract to errorHandler.ts */);
      await /* actually: hoist to an async init; see 9.2 */;
      registerRoutes(app, db);
      return { app, db };
    }
    ```
    The "copy verbatim" path is the acceptable shortcut; the cleaner alternative is to extract the error-handler function to `apps/api/src/errorHandler.ts` and import it in both `index.ts` and the test. Prefer the extraction — one extra 20-line file is cheaper than two copies drifting.
  - [x] 9.2 Use `app.inject(...)` (Fastify's in-process request injector — no port binding, no sockets). Each test: `await app.ready(); const res = await app.inject({ method: 'GET', url: '/api/v1/todos' }); await app.close();`.
  - [x] 9.3 Write these test cases at minimum (add more at judgment — but each must tie to an AC):
    - `GET /api/v1/todos` → empty → `200`, body `{ todos: [] }`. **AC #2.**
    - Seed 3 rows directly via `db.prepare('INSERT INTO todos VALUES (?, ?, ?, ?)').run(...)` with `created_at` = `1000`, `2000`, `3000`. `GET /api/v1/todos` → `200`, `body.todos` length 3, ordered `3000, 2000, 1000` (DESC), each item shape-checked: `typeof id === 'string'`, `typeof text === 'string'`, `typeof completed === 'boolean'`, `typeof createdAt === 'number'`. **AC #3.**
    - Seed one row with `completed = 1` and one with `completed = 0`; verify the wire output shows `true` and `false` (not `1` / `0`). **AC #3** (guards against the 0/1 wire-leak anti-pattern).
    - `GET /__test/not-found` → `404`, body `{ error: { code: 'NOT_FOUND', message: 'Todo not found.' } }`, and assert `'stack' not in body.error` and no `'err'`/`'statusCode'` keys. **AC #6.**
    - `GET /__test/boom` → `500`, body `{ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } }`. Must **not** contain `'kaboom'`. **AC #6.**
  - [x] 9.4 Close the DB and the app in an `afterEach` / inside each test's `finally` — otherwise Vitest hangs on open file handles in `better-sqlite3`. `db.close()` first, then `await app.close()`.

- [x] **Task 10 — Manual smoke test + file audit** (AC: #1, #2, #3, #8, #9)
  - [x] 10.1 From repo root: `pnpm dev`. `curl http://localhost:3000/api/v1/todos` → `200 {"todos":[]}`. `curl http://localhost:5173/api/v1/todos` → same (proxied).
  - [x] 10.2 Stop the server. `ls apps/api/` should show a newly-created `todo.sqlite` at the path resolved from `DB_PATH=./todo.sqlite` (default). Run `sqlite3 apps/api/todo.sqlite '.schema todos'` → confirms table + index match `schema.sql`.
  - [x] 10.3 Restart. Same `curl` response. File persists — foundation for FR10.
  - [x] 10.4 Seed one row: `sqlite3 apps/api/todo.sqlite "INSERT INTO todos VALUES ('test-1', 'smoke row', 0, $(date +%s000));"`. Re-hit `/api/v1/todos` → row appears with correct wire format.
  - [x] 10.5 Delete the seed row (`sqlite3 ... "DELETE FROM todos;"`) to return to a clean state, or delete `todo.sqlite` entirely (it will be regenerated at next boot). Do **not** commit `todo.sqlite` — `.gitignore` already excludes `*.sqlite`.
  - [x] 10.6 `grep -rn "better-sqlite3" apps/api/src` → matches only in `db.ts`. `grep -rn "CREATE TABLE\|INSERT INTO\|SELECT \|UPDATE \|DELETE FROM" apps/api/src` → matches only in `db.ts` and `schema.sql` (plus the AC #7 seed `INSERT` inside `index.test.ts`, which is allowed because it's test code; if this bothers the reviewer, wrap the seeder in a `seedTodos(db, rows)` helper inside `db.ts` or a test-only `apps/api/src/testHelpers.ts` and re-run the grep).
  - [x] 10.7 Confirm no new scaffolding: `ls apps/api/src/` should show **only** `db.ts`, `errors.ts`, `errorHandler.ts` (if extracted per 9.1), `ids.ts`, `index.test.ts`, `index.ts`, `routes.ts`, `schema.sql`, `schemas.ts`. No `services/`, `controllers/`, `utils/`, `plugins/`, `config.ts`, `logger.ts`.
  - [x] 10.8 `pnpm typecheck` at repo root exits `0`. `pnpm build` at root produces `apps/api/dist/index.js` plus `apps/api/dist/schema.sql` (per Task 2.2). `pnpm test` at root runs `apps/api` tests; all pass.

## Dev Notes

### What changes in the API between Story 1.1 and Story 1.2 (end-state)

End-state after this story, `apps/api/src/` contains:

```
apps/api/src/
├── db.ts              # openDb, prepared statements, DbTodo, toWireTodo — ONLY SQL module
├── errorHandler.ts    # (optional — extract from index.ts for test reuse; see Task 9.1)
├── errors.ts          # AppError class + ERROR_CODES union
├── ids.ts             # uuidv7() — first consumer is Story 2.1, seeded here for tests
├── index.ts           # Fastify bootstrap: helmet, typeProvider, db, routes, errorHandler, listen
├── index.test.ts      # Vitest integration tests using app.inject + :memory: SQLite
├── routes.ts          # registerRoutes(app, db) — only GET /api/v1/todos in this story
├── schema.sql         # CREATE TABLE IF NOT EXISTS todos + idx_todos_created_at
└── schemas.ts         # TypeBox: TodoSchema, TodosListResponseSchema, ErrorSchema
```

Nothing else. If you see `services/`, `controllers/`, `plugins/`, `utils/`, `config.ts`, or `logger.ts` in your diff, delete them before opening the PR — they're NFR19 violations.

### Wire format contract (single source of truth)

| Field       | DB (`snake_case`, `INTEGER` for bool/time) | Wire (`camelCase`, JSON types) | Example                                     |
|-------------|---------------------------------------------|---------------------------------|---------------------------------------------|
| `id`        | `id TEXT`                                   | `id: string`                    | `"01939d3c-1f00-7a2a-bf1c-5cba8c0d5d2e"`    |
| `text`      | `text TEXT NOT NULL`                        | `text: string` (1..500 chars)   | `"buy milk"`                                |
| `completed` | `completed INTEGER NOT NULL DEFAULT 0`      | `completed: boolean`            | `false` (**not** `0`)                       |
| `created_at`| `created_at INTEGER NOT NULL`               | `createdAt: number` (unix ms)   | `1723948800000` (**not** `"2024-08-18..."`) |

`toWireTodo(row)` in `db.ts` is the only place this translation happens. Do **not** author a second mapper in `routes.ts` or `index.ts`.

### Fastify TypeBox provider wiring — the exact canonical shape

```ts
// apps/api/src/index.ts (relevant slice)
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { openDb } from './db.js';
import { registerRoutes } from './routes.js';
import { errorHandler } from './errorHandler.js';

const app = Fastify({ logger: true }).withTypeProvider<TypeBoxTypeProvider>();
await app.register(helmet);

const dbPath = process.env.DB_PATH ?? './todo.sqlite';
const db = openDb(dbPath);

app.get('/api/v1/healthz', async () => ({ status: 'ok' }));
await registerRoutes(app, db);
app.setErrorHandler(errorHandler);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
```

Notes:
- `.js` extensions on **source** imports are the current idiomatic ESM + `tsc` combo (matches `moduleResolution: 'Bundler'` in `tsconfig.base.json`). Vite / `tsx` tolerate both; Node runtime requires them. If the Story 1.1 code used extensionless imports and passed typecheck + `pnpm dev`, keep the style consistent with what's already there; don't introduce mixed styles.
- The `.withTypeProvider<TypeBoxTypeProvider>()` call returns a **new** Fastify instance type — reassign to `app` via `const` (as above). Registering routes on a pre-typeProvider reference will type-check but strip the TypeBox inference.
- Route handlers typed against `TodosListResponseSchema` get return-type inference **for free** when the schema is passed via `schema: { response: { 200: ... } }`. No hand-typed return signatures needed.

### Single error handler — extracted for test reuse

```ts
// apps/api/src/errorHandler.ts
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from './errors.js';

export function errorHandler(err: FastifyError, _req: FastifyRequest, reply: FastifyReply) {
  if (err.validation) {
    return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: err.message } });
  }
  if (err instanceof AppError) {
    return reply.code(err.statusCode).send({ error: { code: err.code, message: err.message } });
  }
  reply.log.error(err);
  return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
}
```

Why extract: the integration test builds a second Fastify instance and needs the exact same error handler; re-declaring it inline risks drift between test and prod. 20-line `errorHandler.ts` is justified (not NFR19 scaffolding — it has two concrete consumers from day one).

### UUIDv7 source

Two acceptable paths — pick the cheaper one:

**Path A (preferred, zero new deps):** If `@sinclair/typebox` or any existing dep transitively ships a UUIDv7 generator, import from there. As of April 2026, neither does — so Path A collapses to Path B.

**Path B (add a tiny dedicated dep):** `pnpm --filter @todo/api add uuidv7`. The `uuidv7` package (≈2 kB, zero runtime deps) exports a `uuidv7()` function with the canonical spec. Re-export from `apps/api/src/ids.ts`:

```ts
// apps/api/src/ids.ts
export { uuidv7 } from 'uuidv7';
```

The wrapper exists so a future swap (e.g., a new `node:crypto.randomUUID({ version: 7 })` in Node 24+) touches **only** `ids.ts`.

**Rejected:** `crypto.randomUUID()` — UUIDv4, not time-sortable; defeats the FR6 / idx_todos_created_at pairing on future multi-device merges. architecture.md §Data Architecture line 289 is explicit.

### Why the `ids.ts` module lands in this story even though there's no caller yet

Strictly, no route in Story 1.2 calls `uuidv7()`. But AC #7's integration test seeds 3 rows, and each row needs a primary key. The options are: (a) hard-code `'test-1'` / `'test-2'` / `'test-3'` in the seed (works, but doesn't exercise the real id generator); (b) call `uuidv7()` in the seed; (c) delay `ids.ts` to Story 2.1. Option (b) is cheapest — an `import { uuidv7 } from './ids.js'` inside `index.test.ts` is a real consumer, satisfies NFR19, and pre-flights the code path Story 2.1 will rely on. **Do this.**

### Schema-on-startup vs. migrations

Architecture.md §Data Architecture is explicit: `CREATE TABLE IF NOT EXISTS` executed on every boot. No migration framework. No numbered migration files. No `migrations/` directory. If Story 1.2 drifts into authoring a migration runner "because we'll need it later," stop — NFR19 forbids it. When the first real schema change arrives post-v1, introduce numbered SQL files + a 30-line runner **then**.

Corollary: schema changes during v1 (if any) are made by editing `schema.sql` in place. Because every statement is idempotent (`IF NOT EXISTS`, `ADD COLUMN` with a safe default if needed), the file is self-bootstrapping on every boot.

### SQLite journal mode

Add `PRAGMA journal_mode = WAL;` at connection open in `db.ts`. Rationale:
- WAL makes readers non-blocking to writers (we'll need this for Story 1.3 / Story 2.1 where the frontend polls or is idle while a POST lands).
- No downside for single-service SQLite — WAL files (`*.sqlite-wal`, `*.sqlite-shm`) are already in `.gitignore` from Story 1.1.
- On `:memory:`, the PRAGMA is a no-op — safe to apply unconditionally.

Do **not** also enable foreign keys (`PRAGMA foreign_keys = ON`) — there are none in the v1 schema; turning it on is speculative scaffolding.

### Architecture compliance (what the dev agent MUST honor)

- **Flat structure (architecture.md §Structure Patterns, lines 566–615):** All new modules are siblings in `apps/api/src/`. No sub-folders. No `routes/`, `plugins/`, `services/`, `controllers/`. Co-located `*.test.ts` next to modules (`index.test.ts` next to `index.ts`).
- **Data boundary (architecture.md §Architectural Boundaries, lines 911–920):** `db.ts` is the **only** module that imports `better-sqlite3`. The `DbTodo` type is owned by `db.ts`. Handlers see only the wire `Todo` type (from `schemas.ts`).
- **Error boundary (architecture.md §Architectural Boundaries, lines 921–928):** Exactly one `setErrorHandler`. Handlers throw `AppError`. No handler ever calls `reply.code(4xx).send({ error })` directly.
- **API surface (architecture.md §API & Communication Patterns, lines 334–385):** `/api/v1/todos` path. `GET` → `200`. List response is `{ todos: [...] }` — never a bare array, never `{ data: [...] }`. Error envelope is `{ error: { code, message } }` — never `{ success: false, message }`, never a 2xx with an `error` field.
- **Naming (architecture.md §Naming Patterns, lines 525–564):** DB columns `snake_case`, wire keys `camelCase`, files `camelCase.ts` (except `schema.sql`). Index named `idx_todos_created_at`.

### Library / framework requirements (Story 1.2 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@sinclair/typebox` | apps/api dep | first import | Authors `TodoSchema` / `TodosListResponseSchema` / `ErrorSchema`. Installed in Story 1.1, first used here. |
| `@fastify/type-provider-typebox` | apps/api dep | first import | `.withTypeProvider<TypeBoxTypeProvider>()` wiring. Installed in Story 1.1, first used here. |
| `better-sqlite3` | apps/api dep | first import | Installed in Story 1.1, first used here inside `db.ts`. |
| `uuidv7` | apps/api dep | **new** | Tiny dedicated generator. Path B in "UUIDv7 source" above. ~2 kB gzip. If the reviewer insists on zero new deps, implement the 20-line UUIDv7 algorithm in `ids.ts` directly (RFC 9562 §5.7). Not worth it for v1. |
| `vitest` | apps/api devDep | **new** | Integration runner. Declared in Story 1.1 Task 3.1's `"test": "vitest run"` script; installed now. |
| `@vitest/coverage-v8` | apps/api devDep | **new** | Not strictly required, but zero-dep once `vitest` is present. Enables `pnpm test -- --coverage` locally; no coverage gate enforced in v1. **Skip if you want to minimize deps** — it's not wired into any AC. |

**Explicitly NOT added in this story** (watch for speculative dep creep): `pino`, `pino-pretty` (Fastify's default Pino logger is already active), `dotenv` (Fastify reads `process.env` directly), `ajv` / `ajv-formats` (Fastify ships Ajv internally), `uuid` (the classic UUIDv4/v5 package — we want v7 specifically), `zod` / `yup` / `joi` (TypeBox is the chosen validator), `drizzle` / `kysely` / `prisma` / `knex` (raw SQL is the chosen query layer), `supertest` (`app.inject` replaces it), `@types/uuidv7` (the `uuidv7` package ships types).

### Testing requirements for this story

- **Framework:** Vitest. `apps/api/package.json` `"test": "vitest run"` (already present from Story 1.1).
- **Shape:** Integration tests in `apps/api/src/index.test.ts`, using Fastify's native `app.inject(...)`. No HTTP server bound to a port, no `supertest`, no real network.
- **Persistence:** Real `better-sqlite3` with `:memory:`. **Never mocked.** architecture.md §Testing Workflow Integration and the "use `:memory:` instead of mocks" rule (AC #7 in the epic) are intentional: a mock that disagrees with `better-sqlite3`'s actual quirks (e.g., `INTEGER` booleans) is worse than no test.
- **Coverage target:** None enforced. The AC-mapped assertions are the bar.
- **Do not** add `vitest.config.ts` unless defaults genuinely break (see Task 1.2). Avoid `globals: true`.
- **Do not** add frontend tests in this story — Story 1.3 owns `apps/web` testing setup.

### Build plumbing — copying `schema.sql` into `dist/`

The current `apps/api/package.json` `"build": "tsc"` does not copy non-TS files. After this story, production runtime requires `apps/api/dist/schema.sql` to exist next to `dist/index.js` for `fs.readFileSync(new URL('./schema.sql', import.meta.url), ...)` to resolve correctly. Update:

```json
"build": "tsc && cp src/schema.sql dist/schema.sql"
```

macOS and Linux both ship `cp`; no cross-platform concern for v1 (Docker build runs on Linux, dev is macOS/Linux). If Windows support becomes a real requirement (it's not in v1), switch to `node -e "require('node:fs').copyFileSync('src/schema.sql','dist/schema.sql')"`. Do **not** pull in `cpy` / `cpx` / `copyfiles` — a 10-character `cp` is the whole tool.

### File-structure requirements (end-state of this story)

```
todo/
├── apps/
│   └── api/
│       ├── package.json                    # + vitest, + uuidv7 (+ coverage-v8 optional)
│       ├── tsconfig.json                   # unchanged
│       ├── vitest.config.ts                # ONLY if defaults break — see Task 1.2
│       └── src/
│           ├── db.ts                       # NEW: openDb, DbTodo, prepared statements, toWireTodo
│           ├── errors.ts                   # NEW: AppError, ERROR_CODES
│           ├── errorHandler.ts             # NEW (optional extract): errorHandler fn
│           ├── ids.ts                      # NEW: uuidv7 re-export
│           ├── index.ts                    # MODIFIED: +typeProvider, +openDb, +registerRoutes, +setErrorHandler
│           ├── index.test.ts               # NEW: Vitest integration tests via app.inject + :memory:
│           ├── routes.ts                   # NEW: registerRoutes(app, db) — only GET /api/v1/todos
│           ├── schema.sql                  # NEW: todos table + idx_todos_created_at
│           └── schemas.ts                  # NEW: TodoSchema, TodosListResponseSchema, ErrorSchema
```

Unchanged in this story: `apps/web/**`, root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.env.example`, `.gitignore`.

### Previous Story Intelligence (Story 1.1 learnings)

- **`todo.sqlite` file creation on first boot is expected** — `.gitignore` already excludes `*.sqlite`, `*.sqlite-journal`, `*.sqlite-wal`, `*.sqlite-shm` (added in Story 1.1). If `git status` shows `todo.sqlite` after running the manual smoke test, check that the ignore rules are in the root `.gitignore` (they are) and that the file is **at the project root**, not inside `apps/api/` — the default `DB_PATH=./todo.sqlite` is relative to the process cwd, which is the API workspace for `pnpm dev` (so the file lands at `apps/api/todo.sqlite`, still ignored by the root glob `*.sqlite`). No action needed.
- **TypeScript version is 6.x (ratified during Story 1.1 review)** — `@sinclair/typebox` v0.34 and `@fastify/type-provider-typebox` v6 are TS 6 compatible. No version pinning gymnastics.
- **`pnpm.onlyBuiltDependencies: ["better-sqlite3", "esbuild"]` is already in root `package.json`** — native build of `better-sqlite3` Just Works on macOS / Linux with Node 22 via prebuilt binaries. Don't re-paper this.
- **Vite template ships `@types/node` v24** — the `URL` + `import.meta.url` pattern in `db.ts` type-checks without additional `@types/node` bumps.
- **Top-level `await` in `index.ts` is already working** — the new `openDb(...)` call can be a plain `const` (sync), but `await registerRoutes(...)` must stay `await`-ed. `module: ESNext` + `"type": "module"` are already in place from Story 1.1.
- **Dev server hot-reloads via `tsx watch`** — editing `db.ts` or `routes.ts` will restart the server and re-execute `schema.sql` (idempotent — by design). No special dev UX to engineer.
- **`apps/api/src/` contains only `index.ts` at story start** — per Story 1.1 AC #6; grep-verified. This story expands it to the 9-file end-state shown above.
- **Dismissed finding from Story 1.1 review:** "No PORT env validation (`Number(process.env.PORT ?? 3000)` accepts NaN / out-of-range)" was intentionally left as the minimum shape. Do **not** add PORT validation in this story — it's a separate concern, not in any AC here.

### Git Intelligence

Two commits on `main`:
- `392780a` feat: initial commit — pre-bootstrap, mostly planning artifacts.
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton — the Story 1.1 implementation.

Working tree is clean. No in-progress branch. Previous commit message style: `feat: <short imperative summary>`. Recommended commit granularity for this story: one commit per major task group is fine (e.g., one for schema + errors + schemas, one for db + routes + index rewire, one for tests). A single `feat: add todos table, GET /api/v1/todos, error envelope, integration tests` commit is also acceptable — the diff is cohesive.

Do **not** amend `4f4d658` — it's already on `main`; the scheduling rule in CLAUDE guidance is "create new commits, don't amend published ones."

### Latest technical notes (Apr 2026)

- **`@fastify/type-provider-typebox` v6** (installed in Story 1.1) targets Fastify v5 + TypeBox v0.33+. The API is `.withTypeProvider<TypeBoxTypeProvider>()` returning a new typed instance — identical to v5 semantically; no migration caveats.
- **`better-sqlite3` v12** (installed in Story 1.1) on Node 22 uses prebuilt binaries for macOS arm64/x64, Linux x64/arm64, Windows x64. Sync API unchanged since v7. Key methods used here: `db.exec(sql)` (DDL + multi-statement), `db.prepare(sql).all(...)` (SELECT), `db.prepare(sql).run(...)` (INSERT in the test seeder). Prepared statements are reusable across calls — cache them in `openDb`, don't re-prepare per-request.
- **Vitest v3** (to be installed here) is the current stable line (April 2026). `vitest run` (not `vitest`) is the non-watch CI-style invocation — already in the package script.
- **`uuidv7` npm package v1.x** is stable, zero-dep, ~2 kB gzipped. Spec-compliant per RFC 9562 §5.7. Do **not** pin to an alpha or pre-release.
- **Fastify v5** default Pino logger emits JSON on stdout; a thrown `AppError` with `statusCode: 404` produces a `level:50` log line only if `err.statusCode >= 500` (Fastify's internal routing). 4xx errors are not logged by default — that's **intentional** (client errors aren't server problems). If the dev agent wants to log 4xx for debugging, do it explicitly **inside the test** with `app.log.warn(err)`, not by changing Fastify's defaults.
- **Node 22 ESM + `tsc --module ESNext`** — `import 'x.js'` where `x.ts` is the source file on disk is the canonical form; `tsc` emits `import 'x.js'` verbatim, and Node runtime resolves to `x.js` in `dist/`. In source, both forms typecheck (`moduleResolution: 'Bundler'` is lenient). **Rule:** use explicit `.js` extensions in source imports for this story to match what `tsc` emits; it avoids a runtime-only surprise at `node apps/api/dist/index.js`.

### Project Context Reference

No `project-context.md` exists at the time of writing. Sources of truth for every decision above:

- `_bmad-output/planning-artifacts/architecture.md` — §Data Architecture (lines 270–308), §API & Communication Patterns (334–385), §Process Patterns → Error handling (696–736), §Pattern Examples → Good/Anti-pattern exemplars (763–813), §Project Structure & Boundaries (815–1028).
- `_bmad-output/planning-artifacts/epics.md` — §Additional Requirements (lines 101–129), §Story 1.2 (lines 242–286).
- `_bmad-output/planning-artifacts/prd.md` — FR2, FR6, FR11, FR12, FR21, FR24, FR25; NFR5, NFR16, NFR19, NFR20, NFR22.
- `_bmad-output/implementation-artifacts/1-1-monorepo-bootstrap-running-skeleton.md` — end-state of Story 1.1 (dependency set, `tsconfig` strictness, existing bootstrap shape).

### Project Structure Notes

- **No drift detected** between the three story-adjacent documents (`architecture.md`, `epics.md`, Story 1.1 end-state). The file tree in architecture.md §Complete Project Directory Structure (lines 817–875) includes `index.test.ts`, `routes.test.ts`, `db.test.ts`. Story 1.2's AC #7 mandates `index.test.ts` specifically (plus "any peer test files"); authoring `routes.test.ts` and `db.test.ts` as separate files is optional — prefer a single `index.test.ts` with clear `describe` blocks unless a file grows past ~300 lines.
- **The `errorHandler.ts` file is not listed** in architecture.md's directory tree. This is a local-to-this-story decision (Task 9.1) to extract the error handler for test reuse. It's justified and non-scaffolded (two consumers: `index.ts` and `index.test.ts`). If a future reviewer flags it, the fix is to inline it back into `index.ts` and duplicate in the test.
- **`schema.sql` copy-to-dist step** is a local-to-this-story decision not spelled out in architecture.md. Justified: runtime needs the file, `tsc` doesn't copy non-TS by default.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Data-Architecture] — schema shape, UUIDv7, no migration framework, raw SQL only.
- [Source: _bmad-output/planning-artifacts/architecture.md#API-&-Communication-Patterns] — `/api/v1/todos` base path, list envelope, error envelope, status codes.
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — single `AppError` + `setErrorHandler`, no `try/catch` in handlers, NFR22 compliance.
- [Source: _bmad-output/planning-artifacts/architecture.md#Architectural-Boundaries] — `db.ts` is the only SQL module, `errors.ts` + error handler is the only error-envelope formatter.
- [Source: _bmad-output/planning-artifacts/architecture.md#Naming-Patterns] — DB `snake_case`, wire `camelCase`, index naming, timestamps as unix ms integers, booleans as JSON booleans on wire.
- [Source: _bmad-output/planning-artifacts/architecture.md#Pattern-Examples] — anti-patterns to avoid (`data` wrappers, ISO strings, direct `reply.code(...).send({ error })`).
- [Source: _bmad-output/planning-artifacts/epics.md#Story-1.2] — acceptance criteria this story satisfies.
- [Source: _bmad-output/planning-artifacts/epics.md#Additional-Requirements] — response envelope contract, wire format rules, DB format rules, single error-boundary pattern.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR2, FR6, FR11, FR12, FR21, FR24, FR25 requirements; NFR5, NFR19, NFR20, NFR22 constraints.
- [Source: _bmad-output/implementation-artifacts/1-1-monorepo-bootstrap-running-skeleton.md] — end-state of Story 1.1; confirms which deps are already installed and which modules exist.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (claude-opus-4-6[1m]) — dev-story workflow, 2026-04-15.

### Debug Log References

- `pnpm --filter @todo/api typecheck` → clean exit 0.
- `pnpm --filter @todo/api test` → 5/5 tests pass (empty list, ordered list + shape, 0/1→boolean mapping, NOT_FOUND envelope, INTERNAL_ERROR envelope).
- `pnpm --filter @todo/api build` → `dist/` contains `index.js`, all siblings, and `schema.sql` (cp step).
- Root `pnpm typecheck`, `pnpm test`, `pnpm build` all pass (apps/web typecheck via `tsc -b`, apps/web build via Vite).
- Smoke: boot against default `DB_PATH=./todo.sqlite` → empty list `{"todos":[]}`, seed via `sqlite3` → row appears with `completed:false`/`true` JSON booleans and `createdAt` as unix-ms integer, restart → row persists (second-boot idempotent), schema matches `CREATE TABLE ... + idx_todos_created_at` verbatim.
- Web proxy: `curl http://localhost:5173/api/v1/todos` → same body as direct `:3000` hit (Vite proxy from Story 1.1 intact).
- Grep audit: `better-sqlite3|CREATE TABLE|INSERT INTO|SELECT |UPDATE |DELETE FROM` in `apps/api/src` → only `db.ts`, `schema.sql`, and test-seeder `INSERT INTO` in `index.test.ts` (explicitly allowed per Task 10.6; test seeder kept inline — no `testHelpers.ts` scaffolding).

### Completion Notes List

- AC #1 — Schema-on-startup: `openDb()` in `db.ts` applies `PRAGMA journal_mode = WAL` then `db.exec(readFileSync('./schema.sql'))`. Both statements in `schema.sql` use `IF NOT EXISTS`; verified idempotent across restarts.
- AC #2 — Empty list: `GET /api/v1/todos` → `200 { "todos": [] }`, `Content-Type: application/json; charset=utf-8` (Fastify default with TypeBox response schema).
- AC #3 — Ordered list + wire mapping: `listTodos` prepared statement uses `ORDER BY created_at DESC`; `toWireTodo()` maps `created_at → createdAt` and `completed (0|1) → boolean`. Test seeds `completed=1` and `completed=0` rows and asserts the wire exposes `true`/`false` (never `0`/`1`).
- AC #4 — Data-layer boundary: `db.ts` is the only module importing `better-sqlite3`; `listTodos` and `getTodoById` prepared statements both declared now (the latter has no route consumer yet but is the minimal surface needed before Story 2.1). Test-file `INSERT INTO` seeder is tolerated per Task 10.6.
- AC #5 — TypeBox + type provider: `Fastify({...}).withTypeProvider<TypeBoxTypeProvider>()` called exactly once in `index.ts`; `GET /api/v1/todos` registers `schema: { response: { 200: TodosListResponseSchema } }`.
- AC #6 — Single error boundary: `errorHandler.ts` extracted (two concrete consumers: `index.ts` and `index.test.ts` — justified per Dev Notes "Single error handler — extracted for test reuse"). Maps `err.validation → 400/VALIDATION_ERROR` (forwards Fastify-authored `err.message`, already user-safe); `AppError → statusCode/code/message`; else `500/INTERNAL_ERROR/"An unexpected error occurred."` with `reply.log.error(err)` server-side and zero leakage of `err.message`, `err.stack`, or internal identifiers (NFR22). Tests assert `'kaboom'` never appears in the 500 body.
- AC #7 — Integration tests: `apps/api/src/index.test.ts` uses Vitest + Fastify `app.inject(...)` + `:memory:` SQLite, no mocks, no network. Test-only `/__test/not-found` and `/__test/boom` routes are registered only inside the test file (never in `index.ts`/`routes.ts`). `afterEach` closes DB then app to avoid hanging handles. All 5 tests pass.
- AC #8 — `DB_PATH` env: `index.ts` reads `process.env.DB_PATH ?? './todo.sqlite'` and passes to `openDb()`; verified that first boot creates the file, second boot sees the seeded row, `:memory:` is used by tests (no file created).
- AC #9 — No scaffolding: `apps/api/src/` contains exactly `db.ts`, `errorHandler.ts`, `errors.ts`, `ids.ts`, `index.test.ts`, `index.ts`, `routes.ts`, `schema.sql`, `schemas.ts` (9 files, matching the Dev Notes end-state). No `services/`, `controllers/`, `utils/`, `plugins/`, `config.ts`, `logger.ts`, or migration runner.

Dependency deltas (per Dev Notes "Library / framework requirements"):
- Added runtime dep: `uuidv7@^1.2.1` (zero runtime deps; consumed by `ids.ts` re-export, first caller in tests — pre-flights the Story 2.1 code path).
- Added devDep: `vitest@^4.1.4` (runner; `@vitest/coverage-v8` intentionally skipped per Dev Notes — no coverage gate in v1).
- No `vitest.config.ts` created — Vitest defaults + ESM + TSX resolved TypeScript cleanly.

Local decisions documented up-front in Dev Notes (no surprises for reviewer):
- `errorHandler.ts` extracted rather than inlined — two concrete consumers, Dev Notes justification applies.
- `build` script updated to `tsc && cp src/schema.sql dist/schema.sql` for runtime resolution of `new URL('./schema.sql', import.meta.url)` from `dist/index.js`.
- `tsconfig.json` gained `"exclude": ["src/**/*.test.ts"]` to keep `index.test.js` out of `dist/` (avoids Vitest picking up the compiled twin after `pnpm build`). Not spelled out in the story but a correctness concern — flagged here for reviewer awareness.
- `routes.ts` signature uses plain `FastifyInstance` (per Task 7.1 verbatim). This gives up route-local inference from the type provider on the handler return type; the response schema is enforced at runtime and the handler is one line (`async () => ({ todos: listTodosWire(db) })`), so the trade is cheap.

### File List

**New files (apps/api/src/):**
- `apps/api/src/db.ts` — `openDb(dbPath)`, `DbTodo`, `OpenDb`, prepared statements (`listTodos`, `getTodoById`), `toWireTodo`, `listTodosWire`. Only module importing `better-sqlite3`.
- `apps/api/src/errorHandler.ts` — single `errorHandler` function, consumed by `index.ts` and `index.test.ts`.
- `apps/api/src/errors.ts` — `AppError` class, `ERROR_CODES` union, `ErrorCode` type.
- `apps/api/src/ids.ts` — `uuidv7` re-export from the `uuidv7` npm package.
- `apps/api/src/index.test.ts` — Vitest integration tests via `app.inject` + `:memory:` SQLite.
- `apps/api/src/routes.ts` — `registerRoutes(app, db)` with `GET /api/v1/todos`.
- `apps/api/src/schema.sql` — `CREATE TABLE IF NOT EXISTS todos` + `CREATE INDEX IF NOT EXISTS idx_todos_created_at`.
- `apps/api/src/schemas.ts` — `TodoSchema`, `TodosListResponseSchema`, `ErrorSchema` + `Static` types.

**Modified files:**
- `apps/api/src/index.ts` — added TypeBox type-provider wiring, `openDb` + `registerRoutes` + `setErrorHandler` calls (kept `helmet`, `healthz`, listen).
- `apps/api/package.json` — added `uuidv7` dep, `vitest` devDep, `build` now copies `schema.sql` to `dist/`.
- `apps/api/tsconfig.json` — excluded `src/**/*.test.ts` from emission so `dist/` stays production-clean.
- `pnpm-lock.yaml` — lockfile updates for `uuidv7` + `vitest` subtrees.
- `_bmad-output/implementation-artifacts/sprint-status.yaml` — story `1-2-…` transitioned `ready-for-dev → in-progress → review`.

### Change Log

- 2026-04-15 — Story 1.2 implementation (Opus 4.6): added `todos` table with schema-on-startup, `GET /api/v1/todos` endpoint returning the `{ todos: [...] }` envelope with camelCase/boolean wire format, single `AppError` + `setErrorHandler` error envelope (`VALIDATION_ERROR` / `NOT_FOUND` / `INTERNAL_ERROR`), TypeBox contracts + `.withTypeProvider<TypeBoxTypeProvider>()` wiring, and Vitest integration tests against `:memory:` SQLite with `app.inject`. 9-file flat `apps/api/src/` layout preserved. No scaffolding introduced.
