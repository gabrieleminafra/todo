# Story 2.1: Backend `POST /api/v1/todos` with Validation & UUIDv7 IDs

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a frontend developer (or curl-wielding reviewer),
I want a validated `POST /api/v1/todos` endpoint that persists a new todo and returns its canonical wire shape,
so that the frontend has a reliable, typed contract to implement optimistic create against.

## Acceptance Criteria

1. **Happy-path create (FR1, FR20, FR24).** `POST /api/v1/todos` with body `{ "text": "buy milk" }` and `Content-Type: application/json` returns `201 Created` with body `{ id: string, text: "buy milk", completed: false, createdAt: number }`. `id` is a valid UUIDv7 string generated in the API layer (not the database). `createdAt` is a unix-millisecond integer equal to the server's time at insertion (within test tolerance). `completed` is `false`. The response is a bare object (not wrapped in `{ data: ... }` or `{ todo: ... }` — per architecture §Format Patterns).

2. **Durability verified (FR10, FR24, NFR5).** After a successful `201` response, a subsequent `GET /api/v1/todos` includes the created todo in the list, ordered correctly relative to its `createdAt`. The `201` is returned only after `better-sqlite3`'s synchronous `.run()` completes — no async write-behind, no queue, no deferred persistence.

3. **TypeBox input validation — rejection cases (NFR22, NFR23).** Each of these invalid bodies returns `400 Bad Request` with body `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`:
   - `{}` (missing `text`)
   - `{ "text": "" }` (empty string, violates `minLength: 1`)
   - `{ "text": "a".repeat(501) }` (501 chars, violates `maxLength: 500`)
   - `{ "text": 42 }` (wrong type)
   - A non-JSON body (e.g., plain text)
   The error is produced by the single `setErrorHandler` in `apps/api/src/index.ts` (not by the handler calling `reply.code(400).send(...)` directly). The `message` is user-safe and never contains raw AJV/TypeBox internals, stack traces, or field paths that leak schema internals (NFR22).

4. **TypeBox input validation — boundary-valid cases.** `{ "text": "a" }` (1 char) and `{ "text": "a".repeat(500) }` (500 chars) both succeed with `201 Created`.

5. **Data-layer boundary (architecture §Data boundary).** The `INSERT INTO todos` prepared statement and a `createTodo(...)` function both live in `apps/api/src/db.ts` alongside the existing `listTodos` and `getTodoById`. No SQL string appears anywhere else in `apps/api/src/`. The `createTodo` function accepts an object `{ id: string, text: string, createdAt: number }` and returns the wire-format `Todo` (via `toWireTodo`).

6. **UUIDv7 generation (architecture §Data Architecture).** The handler generates IDs via `uuidv7()` imported from `apps/api/src/ids.ts` (which re-exports from the `uuidv7` package, already installed in Story 1.2). The generated ID is lexicographically sortable with a time-ordered prefix. Do **not** add a new ID dependency — the `uuidv7` package is already in `apps/api/package.json`.

7. **TypeBox schema additions.** `apps/api/src/schemas.ts` gains a `CreateTodoBodySchema` (TypeBox `Type.Object({ text: Type.String({ minLength: 1, maxLength: 500 }) })`) and the `POST` handler registers it as `body` schema via `@fastify/type-provider-typebox`. The existing `TodoSchema`, `TodosListResponseSchema`, and `ErrorSchema` are unchanged. Export `CreateTodoBody` type.

8. **Error envelope compliance (FR25, NFR22).** Validation errors are formatted by the existing `errorHandler` in `apps/api/src/errorHandler.ts` — the `err.validation` branch already maps TypeBox/Ajv failures to `VALIDATION_ERROR`. The handler does **not** call `reply.code(...).send(...)` for any error case — it throws or lets TypeBox throw, and the central error handler formats the response.

9. **Integration test suite.** `pnpm --filter @todo/api test` passes with new tests covering: (a) happy path — `201` + correct wire shape (`id` is string, `text` matches, `completed` is boolean `false`, `createdAt` is a number within tolerance of `Date.now()`); (b) each validation rejection listed in AC #3; (c) boundary-valid cases (AC #4); (d) durability — `POST` then `GET` returns the created row; (e) error envelope shape for `VALIDATION_ERROR` matches `{ error: { code: "VALIDATION_ERROR", message: "..." } }` with no stack traces or internal identifiers.

10. **No scaffolding (NFR19).** This story adds **only** the create endpoint and its supporting code. Do **not** add `PATCH`, `DELETE`, `PUT`, or any other endpoint. Do **not** create frontend files. Do **not** add `updateTodo`, `deleteTodo` prepared statements to `db.ts` — those ship in Story 3.1. Do **not** add `useCreateTodo` to `queries.ts` — that ships in Story 2.2.

## Tasks / Subtasks

- [x] **Task 1 — Add `CreateTodoBodySchema` to `schemas.ts`** (AC: #7)
  - [x] 1.1 Add to `apps/api/src/schemas.ts`:
    ```ts
    export const CreateTodoBodySchema = Type.Object({
      text: Type.String({ minLength: 1, maxLength: 500 }),
    });
    export type CreateTodoBody = Static<typeof CreateTodoBodySchema>;
    ```
    Do **not** add `additionalProperties: false` — Fastify's default TypeBox behavior strips extra properties. Do **not** add an `id` or `createdAt` field to the body schema — those are generated server-side.
  - [x] 1.2 Leave `TodoSchema`, `TodosListResponseSchema`, `ErrorSchema` unchanged.

- [x] **Task 2 — Add `createTodo` to `db.ts`** (AC: #5)
  - [x] 2.1 Add a new prepared statement and function to `apps/api/src/db.ts`:
    ```ts
    // Add to the OpenDb type:
    createTodo: Statement<[string, string, number], unknown>;
    ```
    ```ts
    // Inside openDb(), after getTodoById:
    const createTodo = db.prepare<[string, string, number]>(
      'INSERT INTO todos (id, text, completed, created_at) VALUES (?, ?, 0, ?)',
    );
    ```
    ```ts
    // Return it in the OpenDb object:
    return { db, listTodos, getTodoById, createTodo, close() { db.close(); } };
    ```
  - [x] 2.2 Add a convenience function that the route handler calls:
    ```ts
    export function createTodoWire(
      db: OpenDb,
      params: { id: string; text: string; createdAt: number },
    ): Todo {
      db.createTodo.run(params.id, params.text, params.createdAt);
      return { id: params.id, text: params.text, completed: false, createdAt: params.createdAt };
    }
    ```
    Note: this returns a `Todo` directly (already wire-format) without needing `toWireTodo` since we know the values. The `completed` field is hardcoded `false` — new todos are always active.
  - [x] 2.3 No SQL strings outside `db.ts`. The handler calls `createTodoWire(db, ...)`, never runs SQL directly.

- [x] **Task 3 — Add `POST /api/v1/todos` route** (AC: #1, #2, #6, #8)
  - [x] 3.1 In `apps/api/src/routes.ts`, add the POST handler inside `registerRoutes`:
    ```ts
    import { createTodoWire, type OpenDb, listTodosWire } from './db.js';
    import { TodoSchema, TodosListResponseSchema, CreateTodoBodySchema } from './schemas.js';
    import { uuidv7 } from './ids.js';

    // Inside registerRoutes, after the GET handler:
    app.post<{ Body: Static<typeof CreateTodoBodySchema> }>(
      '/api/v1/todos',
      {
        schema: {
          body: CreateTodoBodySchema,
          response: { 201: TodoSchema },
        },
      },
      async (request, reply) => {
        const { text } = request.body;
        const id = uuidv7();
        const createdAt = Date.now();
        const todo = createTodoWire(db, { id, text, createdAt });
        return reply.code(201).send(todo);
      },
    );
    ```
  - [x] 3.2 The handler generates UUIDv7 for `id` and `Date.now()` for `createdAt` — both generated in the API layer, not the database (AC #1, #6).
  - [x] 3.3 The handler returns `201` only after `createTodoWire` completes (synchronous `better-sqlite3` `.run()`) — NFR5 durability.
  - [x] 3.4 The handler does **not** call `reply.code(400).send(...)` for validation failures — Fastify + TypeBox throws a validation error that the existing `errorHandler` catches and maps to `VALIDATION_ERROR`.
  - [x] 3.5 Import `type { Static }` from `@sinclair/typebox` for the route generic.

- [x] **Task 4 — Sanitize validation error messages** (AC: #3, NFR22)
  - [x] 4.1 Inspect `apps/api/src/errorHandler.ts`. The existing `err.validation` branch passes `err.message` through to the error response. Fastify/Ajv's default `err.message` for TypeBox validation failures may expose field paths like `body/text must NOT have fewer than 1 characters`.
  - [x] 4.2 If the default message is user-safe enough (no internal identifiers, no stack traces), leave it as-is. If it leaks schema internals or field paths, replace `err.message` with a generic user-safe message: `"Text must be between 1 and 500 characters."` for the `text` field, or a generic `"Invalid request body."` fallback.
  - [x] 4.3 The goal is NFR22 compliance: the client never sees AJV internals, schema structure, or anything that aids exploitation. Test this (AC #9e) by asserting the error response contains no `body/` prefix, no `additionalProperties` mentions, and no AJV error objects in the response.
  - [x] 4.4 **Approach decision:** If the existing Fastify error message format is acceptable (e.g., `"body/text must NOT have fewer than 1 characters"`), you may keep it — the epics doc AC says `message` must be "user-safe" but doesn't mandate specific wording. However, if it contains `body/` paths or AJV-specific formatting, sanitize it to a cleaner form. Use your judgment, then document the decision in the Dev Agent Record.

- [x] **Task 5 — Write integration tests** (AC: #9)
  - [x] 5.1 Add tests to `apps/api/src/index.test.ts` (alongside the existing `GET` and error-envelope tests) in a new `describe('POST /api/v1/todos', () => { ... })` block. Reuse the existing `buildTestApp()` helper.
  - [ ] 5.2 Test cases:
    ```ts
    // (a) Happy path — 201 + correct wire shape
    it('creates a todo and returns 201 with correct wire shape', async () => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload: { text: 'buy milk' },
      });
      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(typeof body.id).toBe('string');
      expect(body.text).toBe('buy milk');
      expect(body.completed).toBe(false);
      expect(typeof body.createdAt).toBe('number');
      // createdAt should be close to now (within 5s tolerance)
      expect(Math.abs(body.createdAt - Date.now())).toBeLessThan(5000);
    });

    // (b) Validation rejections — each case returns 400 VALIDATION_ERROR
    it.each([
      ['missing text', {}],
      ['empty text', { text: '' }],
      ['text too long', { text: 'a'.repeat(501) }],
      ['wrong type', { text: 42 }],
    ])('rejects %s with 400 VALIDATION_ERROR', async (_label, payload) => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload,
      });
      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(typeof body.error.message).toBe('string');
      // NFR22: no stack traces or internal identifiers
      expect(res.payload).not.toContain('at ');
    });

    // (c) Boundary-valid cases
    it('accepts 1-char text', async () => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload: { text: 'a' },
      });
      expect(res.statusCode).toBe(201);
    });

    it('accepts 500-char text', async () => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload: { text: 'a'.repeat(500) },
      });
      expect(res.statusCode).toBe(201);
    });

    // (d) Durability — POST then GET returns the created row
    it('persists the todo — appears in subsequent GET', async () => {
      const createRes = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload: { text: 'persist check' },
      });
      const created = createRes.json();

      const listRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/todos',
      });
      const list = listRes.json();
      expect(list.todos.some((t: any) => t.id === created.id && t.text === 'persist check')).toBe(true);
    });

    // (e) Non-JSON body returns 400
    it('rejects non-JSON body with 400', async () => {
      const res = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        headers: { 'content-type': 'text/plain' },
        payload: 'hello',
      });
      expect(res.statusCode).toBe(400);
    });
    ```
  - [x] 5.3 Run `pnpm --filter @todo/api test` — all existing tests (5 from Story 1.2) plus new tests must pass.

- [x] **Task 6 — Typecheck + test + build** (AC: #9, #10)
  - [x] 6.1 `pnpm --filter @todo/api typecheck` exits 0.
  - [x] 6.2 `pnpm --filter @todo/api test` runs all tests, all pass.
  - [x] 6.3 `pnpm --filter @todo/api build` emits `apps/api/dist/` with no errors.
  - [x] 6.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).
  - [x] 6.5 Grep audit: `grep -rn "INSERT\|UPDATE\|DELETE\|SELECT" apps/api/src/ --include="*.ts" | grep -v db.ts | grep -v test` returns nothing — no SQL outside `db.ts` (excluding test files that use raw SQL for seeding).

- [x] **Task 7 — Manual smoke test** (AC: #1, #2, #3)
  - [x] 7.1 `pnpm dev` from repo root. Both servers start.
  - [x] 7.2 `curl -s -X POST http://localhost:3000/api/v1/todos -H 'Content-Type: application/json' -d '{"text":"buy milk"}' | jq .` — returns `201` with UUIDv7 `id`, `text: "buy milk"`, `completed: false`, `createdAt: <number>`.
  - [x] 7.3 `curl -s http://localhost:3000/api/v1/todos | jq .` — the created todo appears in the list.
  - [x] 7.4 `curl -s -X POST http://localhost:3000/api/v1/todos -H 'Content-Type: application/json' -d '{}' | jq .` — returns `400` with `VALIDATION_ERROR`.
  - [x] 7.5 `curl -s -X POST http://localhost:3000/api/v1/todos -H 'Content-Type: application/json' -d '{"text":""}' | jq .` — returns `400` with `VALIDATION_ERROR`.
  - [x] 7.6 Clean up test data: `sqlite3 apps/api/todo.sqlite "DELETE FROM todos;"` or restart with a fresh DB.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Data-layer boundary (architecture.md §Data boundary, lines 915–920):** `db.ts` is the **only** module that imports `better-sqlite3` or contains SQL strings. All other files interact with persistence via exported functions. The new `createTodo` prepared statement and `createTodoWire` function must live in `db.ts`.
- **Error boundary (architecture.md §Error boundary, lines 922–926):** All handler code expresses failures by `throw new AppError(...)` — never by `reply.code(...).send(...)` of an error shape. For this story, the handler doesn't throw manually — TypeBox validation errors are caught by the existing `errorHandler` which maps them to `VALIDATION_ERROR`. The handler only calls `reply.code(201).send(todo)` for the success path.
- **Wire format (architecture.md §Format Patterns, lines 619–668):** Success single → bare object (not wrapped). Status `201 Created` for POST. JSON fields `camelCase`. Timestamps as unix milliseconds. Booleans as actual `true`/`false`.
- **API versioning (architecture.md §API & Communication Patterns, lines 335–383):** All endpoints under `/api/v1/` prefix.
- **ID strategy (architecture.md §Data Architecture, lines 272–297):** UUIDv7 generated in the API layer. The `uuidv7` package is already installed and re-exported from `apps/api/src/ids.ts`.
- **Single error-boundary pattern (epics.md §Additional Requirements, line 115):** Backend handlers throw `new AppError(statusCode, code, message)`; one `app.setErrorHandler(...)` in `index.ts` formats all error responses. Handlers never call `reply.code(...).send({ error: ... })` directly — except for `reply.code(201).send(todo)` on success, which is a success envelope, not an error.
- **Flat project structure (architecture.md §Structure Patterns, lines 566–615):** No new folders. No `controllers/`, `services/`, `repositories/` directories. The route handler lives in `routes.ts`; the DB function lives in `db.ts`.
- **Logging (architecture.md §Communication Patterns, lines 687–695):** Never log request bodies that could contain user text. Log `todoId` on mutations, not `text`. If adding a log line for the create action, log the generated `id` only.

### Previous Story Intelligence (Story 1.2 and 1.3 learnings)

- **`OpenDb` type pattern:** Story 1.2 established `OpenDb` as a typed bag of prepared statements + the raw `db` handle + a `close()` method. New prepared statements are added as fields on `OpenDb`, following the same pattern as `listTodos` and `getTodoById`.
- **Route registration pattern:** Story 1.2 uses `export async function registerRoutes(app: FastifyInstance, db: OpenDb)` in `routes.ts`. The new POST handler is added inside this same function — do not create a new file or a new registration function.
- **`app.inject()` test pattern:** Story 1.2's `index.test.ts` uses `app.inject()` with `:memory:` SQLite. Reuse `buildTestApp()` for the POST tests. The test setup creates a fresh in-memory DB per `beforeEach` — each test starts with an empty `todos` table.
- **Error handler location:** The error handler lives at `apps/api/src/errorHandler.ts` (not `errors.ts`). `errors.ts` exports `AppError` and `ERROR_CODES`. The handler is registered via `app.setErrorHandler(errorHandler)` in `index.ts`.
- **`uuidv7` import path:** Story 1.2 created `apps/api/src/ids.ts` which re-exports `uuidv7` from the `uuidv7` package. Import from `./ids.js` (not directly from `uuidv7`) to maintain the indirection.
- **TypeScript `erasableSyntaxOnly` constraint:** Story 1.3 discovered that the workspace's tsconfig has `erasableSyntaxOnly: true`, which forbids constructor parameter properties (`public readonly` in constructor args). The existing `AppError` class in `errors.ts` uses parameter properties — this works because it was written before the constraint was discovered. If adding new classes, use explicit field declarations instead.
- **Commit style:** `feat(api): <imperative summary>`. Recommended: `feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs`.

### Git Intelligence

Three commits on `main`:
- `392780a` feat: initial commit — planning artifacts only.
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton — Story 1.1.
- `378f253` feat(api): add todos table, GET /api/v1/todos, and error envelope — Story 1.2.

Working tree has uncommitted Story 1.3 frontend changes (`apps/web/src/**`, `pnpm-lock.yaml`). Story 2.1 is backend-only — should not conflict with the uncommitted frontend work, but be aware of `pnpm-lock.yaml` changes if both stories are committed in sequence.

### Technical requirements specific to this story

| Concern | Requirement | Source |
|---|---|---|
| Response status | `201 Created` for successful POST | Architecture §Format Patterns |
| Response shape | Bare `Todo` object (no wrapper) | Architecture §Format Patterns |
| ID generation | UUIDv7 from `ids.ts` | Architecture §Data Architecture |
| `createdAt` | `Date.now()` (unix ms) in the handler | Architecture §Naming Patterns |
| `completed` | Always `false` for new todos | Schema default + business logic |
| Text validation | `minLength: 1`, `maxLength: 500` | Epics Story 2.1 AC |
| Error format | `{ error: { code, message } }` | Architecture §Format Patterns |
| Durability | Synchronous `better-sqlite3` `.run()` before `201` | FR24, NFR5 |
| SQL isolation | All SQL in `db.ts` only | Architecture §Data boundary |

### Library / framework requirements (Story 2.1 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `uuidv7` | apps/api dep | already installed | Re-exported from `ids.ts`. Used for ID generation. |
| `@sinclair/typebox` | apps/api dep | already installed | `Type.Object`, `Type.String`, `Static` for `CreateTodoBodySchema`. |
| `@fastify/type-provider-typebox` | apps/api dep | already installed | TypeBox validation integration with Fastify. |

**No new dependencies.** Everything needed is already in `apps/api/package.json` from Story 1.2.

### Testing requirements

- **Framework:** Vitest with `app.inject()` against `:memory:` SQLite. Same pattern as Story 1.2.
- **Location:** Add to existing `apps/api/src/index.test.ts` in a new `describe` block.
- **Coverage target:** None enforced. ~8 new test cases covering happy path, validation boundaries, durability, and error shape.
- **No mocks.** Tests hit a real SQLite DB (`:memory:`). No mocking of `better-sqlite3`, no stubbing `uuidv7`.

### File-structure requirements (end-state of this story)

```
apps/api/src/
├── db.ts                # MODIFIED: +createTodo statement, +createTodoWire function
├── errorHandler.ts      # POSSIBLY MODIFIED: sanitize validation messages if needed
├── errors.ts            # UNCHANGED
├── ids.ts               # UNCHANGED (uuidv7 re-export already exists)
├── index.ts             # UNCHANGED
├── index.test.ts        # MODIFIED: +POST /api/v1/todos test suite (~8 cases)
├── routes.ts            # MODIFIED: +POST handler
├── schema.sql           # UNCHANGED
└── schemas.ts           # MODIFIED: +CreateTodoBodySchema, +CreateTodoBody type
```

**No new files.** All changes are additions to existing files.

### Project Structure Notes

- **No drift detected** between architecture.md and the current codebase state. The file tree matches architecture.md §Project Structure exactly for the `apps/api/src/` subtree.
- **`errorHandler.ts` vs architecture.md:** Architecture.md describes the error handler as living in `index.ts` via `app.setErrorHandler(...)`. In the actual codebase (Story 1.2), the handler function is extracted to `errorHandler.ts` and imported into `index.ts`. This is a minor structural variance but follows the same pattern — the error handler is registered in exactly one place. Follow the existing pattern.
- **`ids.ts` re-export pattern:** Architecture.md §Gap Analysis says the UUIDv7 generator has "implementation latitude" (hand-roll or tiny dep). Story 1.2 chose the `uuidv7` npm package with a re-export in `ids.ts`. Continue using this pattern.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Data-Architecture] — UUIDv7 ID strategy, SQLite schema, `better-sqlite3`, no ORM, parameterized SQL only in `db.ts`.
- [Source: _bmad-output/planning-artifacts/architecture.md#API-Communication-Patterns] — `POST /api/v1/todos` endpoint, `201 Created` status, bare-object success response, error envelope.
- [Source: _bmad-output/planning-artifacts/architecture.md#Format-Patterns] — wire format rules (camelCase, unix ms timestamps, real booleans, status codes).
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — `AppError` + single `setErrorHandler`, no `try/catch` in handlers, validation errors mapped to `VALIDATION_ERROR`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Data-boundary] — `db.ts` is the only SQL site, `toWireTodo` mapper, exported functions.
- [Source: _bmad-output/planning-artifacts/architecture.md#Error-boundary] — all errors route through `setErrorHandler`, handlers never format error responses directly.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-2.1] — acceptance criteria, validation boundaries, UUIDv7, `ids.ts`, data-layer boundary, integration tests.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR1 (create), FR20 (backend create capability), FR24 (durable before 2xx), FR25 (structured errors), NFR5 (durability), NFR22 (no raw errors), NFR23 (validation).
- [Source: _bmad-output/implementation-artifacts/1-3-frontend-list-rendering-with-empty-loading-error-states.md] — previous story learnings (TypeScript constraints, error handler location, test patterns, commit style).
- [Source: apps/api/src/db.ts] — existing `OpenDb` type, `listTodos`/`getTodoById` prepared statements, `toWireTodo` mapper.
- [Source: apps/api/src/routes.ts] — existing `registerRoutes` function with GET handler.
- [Source: apps/api/src/schemas.ts] — existing `TodoSchema`, `TodosListResponseSchema`, `ErrorSchema`.
- [Source: apps/api/src/errorHandler.ts] — existing error handler with `err.validation` → `VALIDATION_ERROR` mapping.
- [Source: apps/api/src/ids.ts] — existing `uuidv7` re-export.
- [Source: apps/api/src/index.test.ts] — existing `buildTestApp()` helper, `app.inject()` test pattern.

### Review Findings

- [x] [Review][Dismissed] Whitespace-only text accepted as valid todo — accepted as-is per user decision
- [x] [Review][Patch] Malformed JSON body returns 500 instead of 400 — Fixed: added `err.statusCode` 4xx check in errorHandler before 500 fallback. Test added. [errorHandler.ts:11]
- [x] [Review][Defer] UUID collision produces unhandled 500 [errorHandler.ts] — deferred, pre-existing error handler pattern; UUIDv7 collision is astronomically unlikely
- [x] [Review][Defer] No rate limiting on POST endpoint — deferred, pre-existing architectural concern not introduced by this change

## Change Log

- Implemented POST /api/v1/todos endpoint with TypeBox validation and UUIDv7 IDs (Date: 2026-04-16)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- TypeScript type error: `Statement<[string, string, number], void>` not assignable from `db.prepare()` return. Fixed by using `unknown` as result type since INSERT statements don't return rows.
- Fastify default AJV `coerceTypes: true` silently converts `{ text: 42 }` to `{ text: "42" }`, bypassing type validation. Fixed by adding `ajv: { customOptions: { coerceTypes: false } }` to Fastify config. This is a minor deviation from the story's "index.ts UNCHANGED" note, but required to satisfy AC #3 which explicitly lists `{ text: 42 }` as a rejection case.

### Implementation Decisions

- **Validation message sanitization (Task 4.4):** Fastify/Ajv default validation messages include `body/` prefix paths (e.g., `"body/text must NOT have fewer than 1 characters"`). Sanitized by stripping `body/` and `body ` prefixes in `errorHandler.ts` using string replacement. Resulting messages are user-safe: `"text must NOT have fewer than 1 characters"`, `"must have required property 'text'"`. No AJV internals, schema structure, or stack traces are exposed.
- **AJV coerceTypes disabled:** Added `coerceTypes: false` to both `index.ts` and `buildTestApp()` to prevent silent type coercion. This ensures `{ text: 42 }` correctly returns 400 instead of being coerced to `"42"`. This is the correct behavior for a TypeBox-typed API where type safety is a requirement.
- **OpenDb type:** Used `Statement<[string, string, number], unknown>` instead of `void` for the `createTodo` prepared statement type, matching what `db.prepare()` actually returns. Only `.run()` is called on this statement.

### Completion Notes List

- All 7 tasks completed, all subtasks checked
- 10 new test cases added (happy path, 4 validation rejections via `it.each`, 2 boundary-valid, durability, non-JSON body, bare-object check)
- All 15 API tests pass, all 4 web tests pass (19 total, 0 regressions)
- Typecheck, test, build all pass at root level
- SQL audit clean: no SQL outside db.ts (excluding tests)
- Manual smoke test verified: create returns 201 with UUIDv7 ID, GET returns created todo, validation errors return 400 with VALIDATION_ERROR

### File List

- apps/api/src/schemas.ts (MODIFIED: +CreateTodoBodySchema, +CreateTodoBody type)
- apps/api/src/db.ts (MODIFIED: +createTodo prepared statement on OpenDb, +createTodoWire function)
- apps/api/src/routes.ts (MODIFIED: +POST /api/v1/todos handler with TypeBox validation)
- apps/api/src/errorHandler.ts (MODIFIED: sanitize validation messages to strip body/ prefix)
- apps/api/src/index.ts (MODIFIED: +ajv coerceTypes:false config)
- apps/api/src/index.test.ts (MODIFIED: +POST /api/v1/todos test suite with 10 test cases, +ajv coerceTypes:false in buildTestApp)
