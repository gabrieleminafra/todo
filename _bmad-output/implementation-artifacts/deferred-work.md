# Deferred Work

## Deferred from: code review of 1-3-frontend-list-rendering-with-empty-loading-error-states (2026-04-16)

- **Production QueryClient default retry:** The production `QueryClient` in `main.tsx` uses TanStack Query's default retry (3 attempts, exponential backoff). Non-transient errors (400, 403, 404) waste all retries and delay the error UI by ~7 seconds. Spec Task 3.3 explicitly prohibits retry overrides in this story. Consider adding a `shouldRetry` predicate or reducing retry count when the retry UX is revisited.
- **Success-path `res.json()` unguarded:** In `api.ts`, the error path wraps `res.json()` in a try/catch, but the success path does not. If a CDN or proxy returns an HTML 200 page, `res.json()` throws a raw `SyntaxError` instead of an `ApiError`. TanStack Query catches the error and shows the error UI, but the error type is unhelpful for debugging. Spec AC7 prescribes this exact code pattern; fixing this would extend the spec.

## Deferred from: code review of 2-1-backend-post-api-v1-todos-with-validation-uuidv7-ids (2026-04-16)

- **UUID collision produces unhandled 500:** If `uuidv7()` returns a previously-used ID (astronomically unlikely), the SQLite UNIQUE constraint throws and falls through to the 500 catch-all. The error message may leak table/column names. Pre-existing error handler pattern — no constraint-specific branch exists.
- **No rate limiting on POST endpoint:** The POST /api/v1/todos endpoint has no rate limiting. An attacker could flood the endpoint to fill the SQLite database. Pre-existing architectural concern not introduced by this change.

## Deferred from: code review of 3-1-backend-patch-and-delete-endpoints-with-not-found-handling (2026-04-16)

- **No `params` schema on PATCH/DELETE routes:** The `:id` param is unvalidated at the framework level — any string up to find-my-way's `maxParamLength` (100 chars) flows to SQLite. Parameterized queries prevent injection, but format validation (e.g., UUID pattern) would reject garbage IDs at the routing layer. Pre-existing pattern across all routes.
- **`CreateTodoBodySchema` lacks `additionalProperties: false`:** POST silently accepts extra JSON fields (they are ignored by the handler). Inconsistent with the PATCH schema which rejects extra fields. Pre-existing design choice from Story 2.1.

## Deferred from: code review of 3-2-frontend-toggle-completion-with-optimistic-ui-non-color-state-indication (2026-04-16)

- **Full-snapshot rollback can clobber concurrent optimistic mutations:** Both `useCreateTodo` and `useToggleTodo` snapshot the entire `['todos']` cache in `onMutate`. If two mutations overlap (e.g., toggle A then toggle B while A is in-flight), A's `onError` rollback restores its snapshot, wiping B's optimistic update. The UI self-corrects when B's `onSuccess` triggers `invalidateQueries`, but there's a brief visual flicker. Same pattern across all mutations. Spec Task 4.8 explicitly accepts this tradeoff for v1; a `Map<id, error>` solution is noted for future if needed.

## Deferred from: code review of 3-3-frontend-delete-with-optimistic-removal-closing-the-keyboard-loop (2026-04-16)

- **TOCTOU in `updateTodoCompletionWire`:** `UPDATE ... SET completed` followed by a separate `SELECT` to return the updated row. If a concurrent DELETE removes the row between these two synchronous statements, the function returns `null` and the handler throws 404 despite the update succeeding. Benign with `better-sqlite3`'s synchronous API under Node's single-threaded model — would require transaction or `RETURNING` clause if migrated to async DB access. Pre-existing from Story 3.1.
- **Toggle/delete on optimistically-created todo sends invalid id to server:** Before a POST resolves, the optimistic todo has id `optimistic-<uuid>`. Clicking its checkbox or delete button sends PATCH/DELETE with that id, which the server 404s. The UI self-heals (rollback + invalidateQueries), but the user's delete intent is silently lost. Would require disabling interactions on optimistic items or tracking in-flight creates. Pre-existing from Story 2.2 optimistic pattern.
- **Rapid double-submit of NewTodoForm:** `handleSubmit` checks `createTodo.isPending`, but the value is captured from the render closure. Two Enter presses in the same frame both see `isPending === false`, firing two POSTs and creating duplicate todos. Would require a `useRef`-based guard or a visible submit button with `disabled`. Pre-existing from Story 2.2.
- **`api.ts` error-handling duplication:** `createTodo`, `toggleTodo`, and `deleteTodo` each contain an identical 10-line error-handling block. Extractable to a shared `throwIfNotOk(res)` helper. No functional impact — purely a DRY concern. Pre-existing pattern established in Story 2.2.
