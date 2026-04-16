# Deferred Work

## Deferred from: code review of 1-3-frontend-list-rendering-with-empty-loading-error-states (2026-04-16)

- **Production QueryClient default retry:** The production `QueryClient` in `main.tsx` uses TanStack Query's default retry (3 attempts, exponential backoff). Non-transient errors (400, 403, 404) waste all retries and delay the error UI by ~7 seconds. Spec Task 3.3 explicitly prohibits retry overrides in this story. Consider adding a `shouldRetry` predicate or reducing retry count when the retry UX is revisited.
- **Success-path `res.json()` unguarded:** In `api.ts`, the error path wraps `res.json()` in a try/catch, but the success path does not. If a CDN or proxy returns an HTML 200 page, `res.json()` throws a raw `SyntaxError` instead of an `ApiError`. TanStack Query catches the error and shows the error UI, but the error type is unhelpful for debugging. Spec AC7 prescribes this exact code pattern; fixing this would extend the spec.

## Deferred from: code review of 2-1-backend-post-api-v1-todos-with-validation-uuidv7-ids (2026-04-16)

- **UUID collision produces unhandled 500:** If `uuidv7()` returns a previously-used ID (astronomically unlikely), the SQLite UNIQUE constraint throws and falls through to the 500 catch-all. The error message may leak table/column names. Pre-existing error handler pattern — no constraint-specific branch exists.
- **No rate limiting on POST endpoint:** The POST /api/v1/todos endpoint has no rate limiting. An attacker could flood the endpoint to fill the SQLite database. Pre-existing architectural concern not introduced by this change.
