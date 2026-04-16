# Story 3.1: Backend `PATCH` and `DELETE` Endpoints with NOT_FOUND Handling

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a frontend developer (or curl-wielding reviewer),
I want `PATCH /api/v1/todos/:id` to update completion state and `DELETE /api/v1/todos/:id` to remove a todo, both with proper `NOT_FOUND` handling,
so that the frontend has a complete CRUD contract to implement toggle and delete against.

## Acceptance Criteria

1. **PATCH happy path — active to completed (FR3, FR22).** `PATCH /api/v1/todos/X` with body `{ "completed": true }` on a row with `completed = 0` returns `200 OK` with the full canonical `Todo` wire shape `{ id: "X", text: "...", completed: true, createdAt: ... }`. A subsequent `GET /api/v1/todos` shows the row with `completed: true`.

2. **PATCH happy path — completed to active (FR4).** `PATCH /api/v1/todos/X` with body `{ "completed": false }` on a row with `completed = 1` returns `200 OK` with `completed: false` (bidirectional revert).

3. **DELETE happy path (FR5).** `DELETE /api/v1/todos/X` returns `204 No Content` with an empty body. A subsequent `GET /api/v1/todos` no longer contains the row.

4. **NOT_FOUND for both verbs.** `PATCH /api/v1/todos/nonexistent` with `{ "completed": true }` and `DELETE /api/v1/todos/nonexistent` both return `404 Not Found` with body `{ "error": { "code": "NOT_FOUND", "message": "Todo not found." } }`. The error is produced via `throw new AppError(404, 'NOT_FOUND', 'Todo not found.')` — not via direct `reply.code(404).send(...)`.

5. **PATCH validation (TypeBox).** These invalid bodies return `400 Bad Request` with `VALIDATION_ERROR` envelope:
   - `{}` (missing `completed`)
   - `{ "completed": "true" }` (wrong type — string instead of boolean)
   - `{ "completed": true, "text": "..." }` (unknown field — must be rejected because PATCH only permits `completed`; text edits are out of scope in v1)
   The PATCH schema permits the `completed` field only. The error is produced by the single `setErrorHandler`, not by the handler.

6. **Data-layer boundary (architecture §Data boundary).** `updateTodoCompletion(id, completed)` and `deleteTodo(id)` prepared statements live in `apps/api/src/db.ts` alongside `listTodos`, `getTodoById`, and `createTodo`. Each returns enough information for the handler to detect "row not found" (via the `changes` property of `better-sqlite3`'s `.run()` result). No SQL string appears anywhere else in `apps/api/src/`.

7. **Durability (NFR5, FR24).** `PATCH` returns `200` after the UPDATE `.run()` completes. `DELETE` returns `204` after the DELETE `.run()` completes. All writes are synchronous `better-sqlite3` calls — no async write-behind.

8. **Integration test suite.** `pnpm --filter @todo/api test` passes with new tests covering: (a) PATCH happy path active→completed; (b) PATCH happy path completed→active; (c) DELETE happy path with 204 empty body; (d) `NOT_FOUND` for PATCH on unknown id; (e) `NOT_FOUND` for DELETE on unknown id; (f) `VALIDATION_ERROR` on malformed PATCH body (missing `completed`, wrong type, extra fields); (g) persistence verification (PATCH then GET shows updated state; DELETE then GET confirms removal).

9. **No scaffolding (NFR19).** This story adds **only** the PATCH and DELETE endpoints and their supporting code. Do **not** create frontend files. Do **not** add `useToggleTodo`, `useDeleteTodo` to `queries.ts` — those ship in Stories 3.2 and 3.3. Do **not** add `NOT_FOUND` to `errorMessages.ts` — that ships in Story 3.2.

## Tasks / Subtasks

- [x] **Task 1 — Add `UpdateTodoBodySchema` to `schemas.ts`** (AC: #5)
  - [x] 1.1 Add to `apps/api/src/schemas.ts`:
    ```ts
    export const UpdateTodoBodySchema = Type.Object(
      { completed: Type.Boolean() },
      { additionalProperties: false },
    );
    export type UpdateTodoBody = Static<typeof UpdateTodoBodySchema>;
    ```
    **Critical:** Use `{ additionalProperties: false }` so `{ "completed": true, "text": "..." }` is rejected with `VALIDATION_ERROR`. The `CreateTodoBodySchema` does NOT use `additionalProperties: false` (Fastify strips extra properties by default), but for PATCH we want explicit rejection because text edits are out of scope in v1.
  - [x] 1.2 Leave `TodoSchema`, `TodosListResponseSchema`, `CreateTodoBodySchema`, `ErrorSchema` unchanged.

- [x] **Task 2 — Add `updateTodoCompletion` and `deleteTodo` to `db.ts`** (AC: #6)
  - [x] 2.1 Add two new prepared statements to the `OpenDb` type in `apps/api/src/db.ts`:
    ```ts
    // Add to OpenDb type:
    updateTodoCompletion: Statement<[number, string], unknown>;
    deleteTodo: Statement<[string], unknown>;
    ```
  - [x] 2.2 Inside the `openDb()` function, after the `createTodo` prepared statement:
    ```ts
    const updateTodoCompletion = db.prepare<[number, string]>(
      'UPDATE todos SET completed = ? WHERE id = ?',
    );
    const deleteTodo = db.prepare<[string]>(
      'DELETE FROM todos WHERE id = ?',
    );
    ```
  - [x] 2.3 Return them in the `OpenDb` object:
    ```ts
    return { db, listTodos, getTodoById, createTodo, updateTodoCompletion, deleteTodo, close() { db.close(); } };
    ```
  - [x] 2.4 Add two convenience functions that the route handlers call:
    ```ts
    export function updateTodoCompletionWire(
      db: OpenDb,
      id: string,
      completed: boolean,
    ): Todo | null {
      const result = db.updateTodoCompletion.run(completed ? 1 : 0, id);
      if (result.changes === 0) return null;
      const row = db.getTodoById.get(id) as DbTodo | undefined;
      if (!row) return null;
      return toWireTodo(row);
    }

    export function deleteTodoById(db: OpenDb, id: string): boolean {
      const result = db.deleteTodo.run(id);
      return result.changes > 0;
    }
    ```
    **Key details:**
    - `updateTodoCompletionWire` converts the `boolean` to `0`/`1` for SQLite, runs the UPDATE, checks `changes === 0` to detect not-found, then re-reads the row via `getTodoById` and converts to wire format via `toWireTodo`. This returns the full updated `Todo` so the handler can send it back.
    - `deleteTodoById` runs the DELETE and returns `true` if a row was deleted, `false` if not found.
    - Both use `result.changes` from `better-sqlite3`'s `RunResult` to detect whether the row existed.
  - [x] 2.5 No SQL strings outside `db.ts`. The handlers call `updateTodoCompletionWire(db, ...)` and `deleteTodoById(db, ...)`, never run SQL directly.

- [x] **Task 3 — Add `PATCH /api/v1/todos/:id` route** (AC: #1, #2, #4, #5, #7)
  - [x] 3.1 In `apps/api/src/routes.ts`, add the PATCH handler inside `registerRoutes`, after the POST handler:
    ```ts
    import { updateTodoCompletionWire, deleteTodoById } from './db.js';
    import { UpdateTodoBodySchema } from './schemas.js';
    import { AppError } from './errors.js';

    app.patch<{ Params: { id: string }; Body: Static<typeof UpdateTodoBodySchema> }>(
      '/api/v1/todos/:id',
      {
        schema: {
          body: UpdateTodoBodySchema,
          response: { 200: TodoSchema },
        },
      },
      async (request, reply) => {
        const { id } = request.params;
        const { completed } = request.body;
        const todo = updateTodoCompletionWire(db, id, completed);
        if (!todo) throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
        return reply.code(200).send(todo);
      },
    );
    ```
  - [x] 3.2 The handler throws `AppError` for not-found — it does **not** call `reply.code(404).send(...)` directly. The central error handler formats the response.
  - [x] 3.3 The handler returns `200` only after `updateTodoCompletionWire` completes (synchronous `better-sqlite3`) — NFR5 durability.
  - [x] 3.4 TypeBox validation of the body happens automatically via the schema registration. Invalid bodies are caught by the existing `errorHandler` and mapped to `VALIDATION_ERROR`.

- [x] **Task 4 — Add `DELETE /api/v1/todos/:id` route** (AC: #3, #4, #7)
  - [x] 4.1 In `apps/api/src/routes.ts`, add the DELETE handler after the PATCH handler:
    ```ts
    app.delete<{ Params: { id: string } }>(
      '/api/v1/todos/:id',
      async (request, reply) => {
        const { id } = request.params;
        const deleted = deleteTodoById(db, id);
        if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
        return reply.code(204).send();
      },
    );
    ```
  - [x] 4.2 `DELETE` returns `204 No Content` with no body (per architecture §Format Patterns). Do **not** return the deleted todo.
  - [x] 4.3 The handler throws `AppError` for not-found — same pattern as PATCH.
  - [x] 4.4 No schema registration needed for DELETE — there is no request body and no response body. Fastify handles the 204 empty response natively.
  - [x] 4.5 The handler returns `204` only after `deleteTodoById` completes (synchronous) — NFR5 durability.

- [x] **Task 5 — Write integration tests** (AC: #8)
  - [x] 5.1 Add tests to `apps/api/src/index.test.ts` in two new `describe` blocks: `describe('PATCH /api/v1/todos/:id', ...)` and `describe('DELETE /api/v1/todos/:id', ...)`. Reuse the existing `buildTestApp()` helper.
  - [x] 5.2 **Helper for seeding a test todo:** Create a helper function within the test file (or inline) that creates a todo via the existing POST endpoint or direct DB insert:
    ```ts
    async function seedTodo(app: FastifyInstance, text = 'test todo') {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/todos',
        payload: { text },
      });
      return res.json() as { id: string; text: string; completed: boolean; createdAt: number };
    }
    ```
    Using the POST endpoint for seeding is preferred over raw SQL because it exercises the existing create path and produces realistic IDs.
  - [x] 5.3 **PATCH test cases:**
    ```ts
    // (a) PATCH active→completed — 200 + correct wire shape
    it('toggles active todo to completed', async () => {
      const todo = await seedTodo(ctx.app);
      const res = await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/todos/${todo.id}`,
        payload: { completed: true },
      });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.id).toBe(todo.id);
      expect(body.completed).toBe(true);
      expect(body.text).toBe(todo.text);
      expect(typeof body.createdAt).toBe('number');
    });

    // (b) PATCH completed→active — bidirectional
    it('reverts completed todo to active', async () => {
      const todo = await seedTodo(ctx.app);
      await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/todos/${todo.id}`,
        payload: { completed: true },
      });
      const res = await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/todos/${todo.id}`,
        payload: { completed: false },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().completed).toBe(false);
    });

    // (c) PATCH persists — verify via GET
    it('persists the update — appears in subsequent GET', async () => {
      const todo = await seedTodo(ctx.app);
      await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/todos/${todo.id}`,
        payload: { completed: true },
      });
      const listRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/todos',
      });
      const list = listRes.json();
      const found = list.todos.find((t: any) => t.id === todo.id);
      expect(found.completed).toBe(true);
    });

    // (d) PATCH NOT_FOUND
    it('returns 404 NOT_FOUND for unknown id', async () => {
      const res = await ctx.app.inject({
        method: 'PATCH',
        url: '/api/v1/todos/nonexistent-id',
        payload: { completed: true },
      });
      expect(res.statusCode).toBe(404);
      const body = res.json();
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toBe('Todo not found.');
    });

    // (e) PATCH VALIDATION_ERROR — missing completed
    it.each([
      ['missing completed', {}],
      ['wrong type', { completed: 'true' }],
      ['extra field', { completed: true, text: 'edited' }],
    ])('rejects %s with 400 VALIDATION_ERROR', async (_label, payload) => {
      const todo = await seedTodo(ctx.app);
      const res = await ctx.app.inject({
        method: 'PATCH',
        url: `/api/v1/todos/${todo.id}`,
        payload,
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    });
    ```
  - [x] 5.4 **DELETE test cases:**
    ```ts
    // (f) DELETE happy path — 204 empty body
    it('deletes a todo and returns 204', async () => {
      const todo = await seedTodo(ctx.app);
      const res = await ctx.app.inject({
        method: 'DELETE',
        url: `/api/v1/todos/${todo.id}`,
      });
      expect(res.statusCode).toBe(204);
      expect(res.payload).toBe('');
    });

    // (g) DELETE persists — verify via GET
    it('persists the deletion — absent in subsequent GET', async () => {
      const todo = await seedTodo(ctx.app);
      await ctx.app.inject({
        method: 'DELETE',
        url: `/api/v1/todos/${todo.id}`,
      });
      const listRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/todos',
      });
      const list = listRes.json();
      expect(list.todos.find((t: any) => t.id === todo.id)).toBeUndefined();
    });

    // (h) DELETE NOT_FOUND
    it('returns 404 NOT_FOUND for unknown id', async () => {
      const res = await ctx.app.inject({
        method: 'DELETE',
        url: '/api/v1/todos/nonexistent-id',
      });
      expect(res.statusCode).toBe(404);
      const body = res.json();
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toBe('Todo not found.');
    });
    ```
  - [x] 5.5 Run `pnpm --filter @todo/api test` — all existing tests (15 from Stories 1.2 + 2.1) plus new tests must pass.

- [x] **Task 6 — Typecheck + test + build** (AC: #8, #9)
  - [x] 6.1 `pnpm --filter @todo/api typecheck` exits 0.
  - [x] 6.2 `pnpm --filter @todo/api test` runs all tests, all pass.
  - [x] 6.3 `pnpm --filter @todo/api build` emits `apps/api/dist/` with no errors.
  - [x] 6.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).
  - [x] 6.5 Grep audit: `grep -rn "INSERT\|UPDATE\|DELETE\|SELECT" apps/api/src/ --include="*.ts" | grep -v db.ts | grep -v test` returns nothing — no SQL outside `db.ts` (excluding test files).

- [x] **Task 7 — Manual smoke test** (AC: #1, #2, #3, #4, #5)
  - [x] 7.1 `pnpm dev` from repo root. Both servers start.
  - [x] 7.2 Create a test todo:
    ```bash
    curl -s -X POST http://localhost:3000/api/v1/todos \
      -H 'Content-Type: application/json' \
      -d '{"text":"smoke test"}' | jq .
    ```
    Note the returned `id`.
  - [x] 7.3 PATCH to completed:
    ```bash
    curl -s -X PATCH http://localhost:3000/api/v1/todos/<ID> \
      -H 'Content-Type: application/json' \
      -d '{"completed":true}' | jq .
    ```
    Returns `200` with `completed: true`.
  - [x] 7.4 PATCH back to active:
    ```bash
    curl -s -X PATCH http://localhost:3000/api/v1/todos/<ID> \
      -H 'Content-Type: application/json' \
      -d '{"completed":false}' | jq .
    ```
    Returns `200` with `completed: false`.
  - [x] 7.5 DELETE:
    ```bash
    curl -s -o /dev/null -w "%{http_code}" -X DELETE \
      http://localhost:3000/api/v1/todos/<ID>
    ```
    Returns `204`.
  - [x] 7.6 Verify deletion:
    ```bash
    curl -s http://localhost:3000/api/v1/todos | jq .
    ```
    The deleted todo is absent.
  - [x] 7.7 NOT_FOUND:
    ```bash
    curl -s -X PATCH http://localhost:3000/api/v1/todos/nonexistent \
      -H 'Content-Type: application/json' \
      -d '{"completed":true}' | jq .
    curl -s -X DELETE http://localhost:3000/api/v1/todos/nonexistent | jq .
    ```
    Both return `404` with `NOT_FOUND` envelope.
  - [x] 7.8 PATCH validation:
    ```bash
    curl -s -X PATCH http://localhost:3000/api/v1/todos/<VALID_ID> \
      -H 'Content-Type: application/json' \
      -d '{"completed":"true"}' | jq .
    ```
    Returns `400` with `VALIDATION_ERROR`.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Data-layer boundary (architecture.md §Data boundary):** `db.ts` is the **only** module that imports `better-sqlite3` or contains SQL strings. New `updateTodoCompletion` and `deleteTodo` prepared statements must live in `db.ts`. No SQL appears in `routes.ts` or anywhere else.
- **Error boundary (architecture.md §Error boundary):** All handler code expresses failures by `throw new AppError(...)` — never by `reply.code(404).send(...)`. The central `errorHandler` in `errorHandler.ts` formats all error responses. TypeBox validation errors are caught by the `err.validation` branch and mapped to `VALIDATION_ERROR`.
- **Wire format (architecture.md §Format Patterns):** PATCH success → `200 OK` with bare `Todo` object. DELETE success → `204 No Content` with empty body. JSON fields `camelCase`. Timestamps as unix milliseconds. Booleans as actual `true`/`false`. Error responses → `{ "error": { "code": "...", "message": "..." } }`.
- **API versioning (architecture.md §API & Communication Patterns):** All endpoints under `/api/v1/` prefix.
- **Single error-boundary pattern:** Handlers throw `new AppError(404, 'NOT_FOUND', 'Todo not found.')` for not-found cases. They never call `reply.code(404).send({ error: ... })` directly.
- **Flat project structure (architecture.md §Structure Patterns):** No new folders. No `controllers/`, `services/`, `repositories/` directories. Route handlers live in `routes.ts`; DB functions live in `db.ts`.
- **Logging (architecture.md §Communication Patterns):** Never log request bodies that could contain user text. Log `todoId` on mutations, not `text`. If adding log lines, log the `id` only.
- **DB format conventions:** Booleans stored as `INTEGER 0/1` in SQLite. The `updateTodoCompletion` prepared statement accepts `0`/`1`, and the convenience function converts the wire `boolean` to the DB integer.

### Previous Story Intelligence (Stories 2.1 and 2.2 learnings)

- **`OpenDb` type pattern:** Stories 1.2 and 2.1 established `OpenDb` as a typed bag of prepared statements + the raw `db` handle + a `close()` method. New prepared statements (`updateTodoCompletion`, `deleteTodo`) are added as fields on `OpenDb`, following the same pattern.
- **Route registration pattern:** `routes.ts` uses `export async function registerRoutes(app: FastifyInstance, db: OpenDb)`. New PATCH and DELETE handlers are added inside this same function — do not create new files.
- **`app.inject()` test pattern:** `index.test.ts` uses `app.inject()` with `:memory:` SQLite. Reuse `buildTestApp()`. The test setup creates a fresh in-memory DB per `beforeEach` — each test starts with an empty `todos` table.
- **Error handler location:** The error handler lives at `apps/api/src/errorHandler.ts` (not `errors.ts`). `errors.ts` exports `AppError` and the `ErrorCode` type which already includes `'NOT_FOUND'`. The handler is registered via `app.setErrorHandler(errorHandler)` in `index.ts`.
- **`coerceTypes: false`:** Story 2.1 added `ajv: { customOptions: { coerceTypes: false } }` to Fastify config so `{ "completed": "true" }` (string) is correctly rejected as `VALIDATION_ERROR` instead of being coerced to boolean `true`.
- **Validation message sanitization:** Story 2.1 added `body/` prefix stripping in `errorHandler.ts`. Messages for PATCH validation failures will also be sanitized automatically by the same logic.
- **`getTodoById` prepared statement already exists:** It was created in Story 1.2 and is available in `OpenDb`. The `updateTodoCompletionWire` function uses it to re-read the row after UPDATE, ensuring the returned wire-format todo reflects the actual DB state.
- **`better-sqlite3` `RunResult`:** The `.run()` method on prepared statements returns `{ changes: number, lastInsertRowid: ... }`. Use `result.changes === 0` to detect that no row was affected (not found).
- **TypeScript `erasableSyntaxOnly` constraint:** The workspace tsconfig has `erasableSyntaxOnly: true`. If adding new classes, use explicit field declarations instead of constructor parameter properties.
- **Commit style:** `feat(api): <imperative summary>`. Recommended: `feat(api): add PATCH and DELETE /api/v1/todos/:id with NOT_FOUND handling`.

### Git Intelligence

Five commits on `main`:
- `392780a` feat: initial commit — planning artifacts only.
- `4f4d658` feat: bootstrap pnpm monorepo — Story 1.1.
- `378f253` feat(api): add todos table, GET endpoint — Story 1.2.
- `4734f60` feat(web): list rendering — Story 1.3.
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs — Story 2.1.

Working tree has uncommitted Story 2.2 frontend changes (`apps/web/src/**`). Story 3.1 is backend-only — should not conflict with the uncommitted frontend work. Be aware of `sprint-status.yaml` changes.

### Technical requirements specific to this story

| Concern | Requirement | Source |
|---|---|---|
| PATCH response status | `200 OK` with full `Todo` wire shape | Architecture §Format Patterns, Epics Story 3.1 |
| DELETE response status | `204 No Content` with empty body | Architecture §Format Patterns, Epics Story 3.1 |
| NOT_FOUND error | `404` with `{ error: { code: "NOT_FOUND", message: "Todo not found." } }` | Epics Story 3.1 AC |
| PATCH body schema | `{ completed: boolean }` only; `additionalProperties: false` | Epics Story 3.1 AC |
| Row-not-found detection | `better-sqlite3` `RunResult.changes === 0` | Architecture §Data Architecture |
| Durability | Synchronous `.run()` before sending response | FR24, NFR5 |
| SQL isolation | All SQL in `db.ts` only | Architecture §Data boundary |
| Error pattern | `throw new AppError(...)`, never `reply.code(...).send({ error })` | Architecture §Error boundary |
| Boolean DB conversion | `true`/`false` → `1`/`0` in UPDATE, `0`/`1` → `boolean` in response | Architecture §Naming Patterns |

### Library / framework requirements (Story 3.1 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@sinclair/typebox` | apps/api dep | already installed | `Type.Object`, `Type.Boolean`, `Static` for `UpdateTodoBodySchema`. |
| `@fastify/type-provider-typebox` | apps/api dep | already installed | TypeBox validation integration with Fastify. |
| `better-sqlite3` | apps/api dep | already installed | Prepared statements for UPDATE and DELETE. |

**No new dependencies.** Everything needed is already in `apps/api/package.json`.

### Testing requirements

- **Framework:** Vitest with `app.inject()` against `:memory:` SQLite. Same pattern as Stories 1.2 and 2.1.
- **Location:** Add to existing `apps/api/src/index.test.ts` in two new `describe` blocks.
- **Coverage target:** None enforced. ~10 new test cases covering PATCH happy paths, DELETE happy path, NOT_FOUND for both verbs, VALIDATION_ERROR for PATCH, and persistence verification.
- **No mocks.** Tests hit a real SQLite DB (`:memory:`). No mocking of `better-sqlite3`.
- **Seed pattern:** Use the existing POST endpoint via `app.inject()` to create test todos (produces realistic UUIDv7 IDs and timestamps) rather than raw SQL inserts.
- **204 assertion:** For DELETE, assert `res.payload === ''` (empty string) and `res.statusCode === 204`. Do not try to parse JSON from a 204 response.

### File-structure requirements (end-state of this story)

```
apps/api/src/
├── db.ts                # MODIFIED: +updateTodoCompletion & deleteTodo statements,
│                        #           +updateTodoCompletionWire & deleteTodoById functions
├── errorHandler.ts      # UNCHANGED
├── errors.ts            # UNCHANGED (NOT_FOUND code already exists in ErrorCode type)
├── ids.ts               # UNCHANGED
├── index.ts             # UNCHANGED
├── index.test.ts        # MODIFIED: +PATCH and DELETE test suites (~10 cases)
├── routes.ts            # MODIFIED: +PATCH and DELETE handlers, +imports
├── schema.sql           # UNCHANGED
└── schemas.ts           # MODIFIED: +UpdateTodoBodySchema, +UpdateTodoBody type
```

**No new files.** All changes are additions to existing files.

### Project Structure Notes

- **No drift detected** between architecture.md and the current codebase state for `apps/api/src/`.
- **`errorHandler.ts` vs architecture.md:** Architecture.md describes the error handler as living in `index.ts` via `app.setErrorHandler(...)`. In the actual codebase, the handler function is extracted to `errorHandler.ts` and imported into `index.ts`. Follow the existing pattern — do not move it.
- **`NOT_FOUND` error code already exists** in `errors.ts`'s `ErrorCode` type union (`'VALIDATION_ERROR' | 'NOT_FOUND' | 'INTERNAL_ERROR'`). No changes needed to `errors.ts`.
- **`getTodoById` prepared statement** already exists in `OpenDb` from Story 1.2. It is currently unused in production code but will be used by `updateTodoCompletionWire` to re-read the row after UPDATE.
- **`additionalProperties: false` on PATCH schema:** This is a deliberate choice specific to PATCH. The existing `CreateTodoBodySchema` does NOT use `additionalProperties: false` because Fastify strips extra properties by default. For PATCH, we explicitly reject extra fields to signal that text editing is out of scope. If `coerceTypes: false` interacts with `additionalProperties: false` in unexpected ways, test thoroughly and document.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Data-Architecture] — SQLite schema, `better-sqlite3`, no ORM, parameterized SQL only in `db.ts`, `RunResult.changes` for row detection.
- [Source: _bmad-output/planning-artifacts/architecture.md#API-Communication-Patterns] — `PATCH /api/v1/todos/:id` endpoint, `DELETE /api/v1/todos/:id` endpoint, status codes (200 PATCH, 204 DELETE, 404 NOT_FOUND).
- [Source: _bmad-output/planning-artifacts/architecture.md#Format-Patterns] — wire format rules (camelCase, unix ms, real booleans, bare objects on success, empty body on 204 DELETE, error envelope).
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — `AppError` + single `setErrorHandler`, handlers throw for errors, never format error responses directly.
- [Source: _bmad-output/planning-artifacts/architecture.md#Data-boundary] — `db.ts` is the only SQL site, `toWireTodo` mapper, exported convenience functions.
- [Source: _bmad-output/planning-artifacts/architecture.md#Error-boundary] — all errors route through `setErrorHandler`, handlers never format error responses directly.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-3.1] — all acceptance criteria, PATCH/DELETE contracts, NOT_FOUND handling, validation requirements, data-layer boundary, integration tests.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR3 (mark complete), FR4 (revert), FR5 (delete), FR22 (update completion), FR23 (delete), FR24 (durable before 2xx), FR25 (structured errors), NFR5 (durability), NFR22 (no raw errors).
- [Source: _bmad-output/implementation-artifacts/2-1-backend-post-api-v1-todos-with-validation-uuidv7-ids.md] — previous story learnings (OpenDb pattern, route registration, app.inject test pattern, error handler location, coerceTypes fix, validation sanitization, commit style).
- [Source: _bmad-output/implementation-artifacts/2-2-frontend-create-form-with-optimistic-ui-input-preservation.md] — previous story learnings (ApiError pattern, errorMessages.ts structure, test patterns).
- [Source: apps/api/src/db.ts] — existing `OpenDb` type, prepared statements (`listTodos`, `getTodoById`, `createTodo`), `toWireTodo` mapper, `DbTodo` type.
- [Source: apps/api/src/routes.ts] — existing `registerRoutes` function with GET and POST handlers.
- [Source: apps/api/src/schemas.ts] — existing `TodoSchema`, `TodosListResponseSchema`, `CreateTodoBodySchema`, `ErrorSchema`.
- [Source: apps/api/src/errors.ts] — `AppError` class, `ErrorCode` type (includes `'NOT_FOUND'`).
- [Source: apps/api/src/errorHandler.ts] — error handler with `err.validation` → `VALIDATION_ERROR` mapping, AppError handling, 4xx passthrough, 500 fallback.
- [Source: apps/api/src/index.test.ts] — existing `buildTestApp()` helper, `app.inject()` test pattern, `ctx` with `app` and `db`.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- Fastify's default `removeAdditional: true` Ajv option was silently stripping extra properties before `additionalProperties: false` could reject them. Fixed by adding `removeAdditional: false` to both `index.ts` and `buildTestApp()` in tests.

### Completion Notes List

- Added `UpdateTodoBodySchema` with `additionalProperties: false` to `schemas.ts`
- Added `updateTodoCompletion` and `deleteTodo` prepared statements to `OpenDb` in `db.ts`
- Added `updateTodoCompletionWire` and `deleteTodoById` convenience functions in `db.ts`
- Added PATCH `/api/v1/todos/:id` handler in `routes.ts` — returns 200 with full Todo wire shape, throws `AppError` for NOT_FOUND
- Added DELETE `/api/v1/todos/:id` handler in `routes.ts` — returns 204 empty body, throws `AppError` for NOT_FOUND
- Added `removeAdditional: false` to Ajv config in `index.ts` to enable strict `additionalProperties: false` rejection on PATCH schema
- Added 10 integration tests: PATCH active→completed, completed→active, persistence, NOT_FOUND, 3 validation cases; DELETE happy path, persistence, NOT_FOUND
- All 26 tests pass (16 existing + 10 new), no regressions
- Typecheck, build, and SQL audit all pass
- Manual smoke test verified all endpoints via curl

### Review Findings

- [x] [Review][Patch] `seedTodo` test helper should assert `res.statusCode === 201` before type-casting response — fixed [apps/api/src/index.test.ts:16]
- [x] [Review][Defer] No `params` schema on PATCH/DELETE routes — `:id` param is unvalidated at framework level (any string up to 100 chars hits SQLite); pre-existing pattern across all routes — deferred, pre-existing
- [x] [Review][Defer] `CreateTodoBodySchema` lacks `additionalProperties: false` — POST silently accepts extra fields (harmless but inconsistent with PATCH); pre-existing design choice — deferred, pre-existing

### Change Log

- 2026-04-16: Implemented PATCH and DELETE `/api/v1/todos/:id` with NOT_FOUND handling, TypeBox validation, integration tests, and `removeAdditional: false` Ajv config fix

### File List

- apps/api/src/schemas.ts (MODIFIED: +UpdateTodoBodySchema, +UpdateTodoBody type)
- apps/api/src/db.ts (MODIFIED: +updateTodoCompletion & deleteTodo prepared statements, +updateTodoCompletionWire & deleteTodoById functions, updated OpenDb type)
- apps/api/src/routes.ts (MODIFIED: +PATCH and DELETE handlers, +imports for updateTodoCompletionWire, deleteTodoById, UpdateTodoBodySchema, AppError)
- apps/api/src/index.ts (MODIFIED: +removeAdditional: false in Ajv config)
- apps/api/src/index.test.ts (MODIFIED: +seedTodo helper, +PATCH describe block with 7 tests, +DELETE describe block with 3 tests, +removeAdditional: false in test Ajv config)
