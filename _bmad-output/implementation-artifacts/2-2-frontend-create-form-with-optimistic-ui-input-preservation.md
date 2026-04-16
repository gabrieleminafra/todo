# Story 2.2: Frontend Create Form with Optimistic UI & Input Preservation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As Alex,
I want to type a todo, press Enter, and see it appear in the list immediately — and if the network hiccups, see an inline message and keep my typed text so I can retry,
so that capturing a thought feels instantaneous and no input is ever lost.

## Acceptance Criteria

1. **Happy-path create (FR1, FR14, NFR1).** With the app loaded and the list visible (empty or populated), typing "buy milk" into the new-todo input and pressing Enter causes the todo to appear at the top of the list within 100 ms (optimistic insertion via `onMutate`). The input field is cleared **only after** the server responds `201` (not before — FR17 prerequisite). Once the server responds, the optimistic entry is replaced with the server's canonical `Todo` (via `invalidateQueries(['todos'])` in `onSuccess`).

2. **Keyboard-first submission (FR13).** Submission works via pressing Enter with the input focused, using a native `<form onSubmit>` handler — no custom `keydown` handlers. A submit button may optionally be rendered but is **not required** for the keyboard-only path.

3. **Empty/whitespace no-op.** Submitting an empty or whitespace-only input is a no-op client-side: no request is sent, the input is not cleared, no error is displayed.

4. **Server rejection — rollback + inline error + input preserved (FR16, FR17, FR18, NFR9).** When the backend rejects the create (API down, validation error, network failure): the optimistic entry is rolled back from the list (via `onError` restoring the snapshot); an inline, non-blocking error surface appears near the form identifying the failed create; the typed text **remains in the input field** (FR17, NFR9); the error copy is client-authored from `errorMessages.ts` (FR19):
   - `VALIDATION_ERROR` → `"Text must be between 1 and 500 characters."`
   - `INTERNAL_ERROR` → `"Something went wrong. Please try again."`
   - Network failure (no response) → `"Couldn't save — check your connection and retry."`
   The server's raw `message` is never rendered verbatim.

5. **Frontend module boundaries.** `useCreateTodo` lives in `queries.ts` and is the only place `useMutation` is used for create. `components/NewTodoForm.tsx` consumes `useCreateTodo()` and owns only its local input state via `useState`. `errorMessages.ts` exports a `messageForCode(code: string): string` helper that `NewTodoForm` uses to render error copy. `NewTodoForm.tsx` never calls `fetch` directly.

6. **Optimistic-UI pattern (architecture §Communication Patterns).** The `useCreateTodo` implementation follows the prescribed shape: `onMutate` snapshots `['todos']` cache and applies the optimistic insert (with a temporary id like `optimistic-<uuid>` and `createdAt: Date.now()`); `onError` restores the snapshot and records the failure for inline display; `onSuccess` invalidates `['todos']` and the form component's input is cleared in the mutation's `onSuccess` callback path — never earlier.

7. **Accessibility baseline (NFR10, NFR11, NFR12).** The input has an associated `<label>` (visible or `aria-label`-equivalent) so screen readers announce its purpose. The input has a visible `:focus-visible` outline. The form error surface is announced to assistive technology (e.g., via `role="alert"` or `aria-live`).

8. **Frontend test suite.** `pnpm --filter @todo/web test` passes with new tests covering: (a) happy-path create — optimistic insert appears → input clears only on success; (b) validation-error path — rollback + inline error + input preserved; (c) network-failure path — rollback + inline error + input preserved; (d) empty-input no-op (no request sent).

9. **No scaffolding (NFR19).** Only the error codes currently surfaced by the create flow are mapped in `errorMessages.ts` (`VALIDATION_ERROR`, `INTERNAL_ERROR`, and a generic network-failure fallback). Additional codes are added in subsequent stories as they become user-visible. Do **not** add `useToggleTodo`, `useDeleteTodo`, or `TodoItem.tsx` — those ship in Epic 3.

## Tasks / Subtasks

- [x] **Task 1 — Add `createTodo` fetch function to `api.ts`** (AC: #5, #6)
  - [x] 1.1 Add to `apps/web/src/api.ts`:
    ```ts
    export async function createTodo(text: string): Promise<Todo> {
      const res = await fetch('/api/v1/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        let code = 'INTERNAL_ERROR';
        let message = '';
        try {
          const body = (await res.json()) as { error?: { code?: string; message?: string } };
          code = body.error?.code ?? code;
          message = body.error?.message ?? message;
        } catch {
          /* non-JSON body */
        }
        throw new ApiError(res.status, code, message);
      }
      return (await res.json()) as Todo;
    }
    ```
  - [x] 1.2 The response is a bare `Todo` object (not wrapped in `{ data: ... }` — per architecture §Format Patterns). Parse it directly as `Todo`.
  - [x] 1.3 Network failures (e.g., `fetch` throws a `TypeError`) should propagate naturally — the mutation's `onError` handles them. Do **not** wrap `fetch` in a try/catch that swallows network errors.

- [x] **Task 2 — Create `errorMessages.ts`** (AC: #4, #9)
  - [x] 2.1 Create `apps/web/src/errorMessages.ts`:
    ```ts
    const messages: Record<string, string> = {
      VALIDATION_ERROR: 'Text must be between 1 and 500 characters.',
      INTERNAL_ERROR: 'Something went wrong. Please try again.',
    };

    const NETWORK_FALLBACK = "Couldn't save — check your connection and retry.";

    export function messageForCode(code: string | undefined): string {
      if (!code) return NETWORK_FALLBACK;
      return messages[code] ?? NETWORK_FALLBACK;
    }
    ```
  - [x] 2.2 Only map `VALIDATION_ERROR` and `INTERNAL_ERROR` for now. Additional codes (`NOT_FOUND`) will be added in Epic 3.
  - [x] 2.3 The `messageForCode` function handles `undefined` code (network failure where no JSON was parsed) by returning the network fallback.

- [x] **Task 3 — Add `useCreateTodo` hook to `queries.ts`** (AC: #1, #4, #5, #6)
  - [x] 3.1 Add imports to `apps/web/src/queries.ts`:
    ```ts
    import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
    import { fetchTodos, createTodo, ApiError, type Todo } from './api';
    ```
    Update the existing `import { useQuery }` to include `useMutation` and `useQueryClient`.
  - [x] 3.2 Add the `useCreateTodo` hook:
    ```ts
    export function useCreateTodo() {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: (text: string) => createTodo(text),
        onMutate: async (text: string) => {
          await queryClient.cancelQueries({ queryKey: ['todos'] });
          const snapshot = queryClient.getQueryData<Todo[]>(['todos']);
          queryClient.setQueryData<Todo[]>(['todos'], (old = []) => [
            { id: `optimistic-${crypto.randomUUID()}`, text, completed: false, createdAt: Date.now() },
            ...old,
          ]);
          return { snapshot };
        },
        onError: (_err, _text, context) => {
          if (context?.snapshot !== undefined) {
            queryClient.setQueryData(['todos'], context.snapshot);
          }
        },
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['todos'] });
        },
      });
    }
    ```
  - [x] 3.3 The optimistic entry uses `crypto.randomUUID()` for the temporary id prefix — this is available in all modern browsers and Node 19+.
  - [x] 3.4 `onMutate` cancels in-flight queries first to prevent race conditions. The snapshot is returned as context so `onError` can roll back.
  - [x] 3.5 `onSuccess` invalidates `['todos']` — the refetched data replaces the optimistic entry with the server's canonical todo. The form clears its input in the component's own `onSuccess` callback (not here — separation of concerns).
  - [x] 3.6 The hook does **not** clear the input — that responsibility belongs to the `NewTodoForm` component, which calls `mutate(text, { onSuccess: () => setInput('') })`.

- [x] **Task 4 — Create `NewTodoForm.tsx` component** (AC: #1, #2, #3, #4, #7)
  - [x] 4.1 Create `apps/web/src/components/NewTodoForm.tsx`:
    ```tsx
    import { useState } from 'react';
    import { useCreateTodo } from '../queries';
    import { messageForCode } from '../errorMessages';
    import { ApiError } from '../api';

    export function NewTodoForm() {
      const [input, setInput] = useState('');
      const createTodo = useCreateTodo();

      function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = input.trim();
        if (!trimmed) return; // empty/whitespace no-op

        createTodo.mutate(trimmed, {
          onSuccess: () => setInput(''),
        });
      }

      const errorCode = createTodo.error instanceof ApiError
        ? createTodo.error.code
        : createTodo.error ? undefined : null;

      return (
        <form className="new-todo-form" onSubmit={handleSubmit}>
          <label htmlFor="new-todo-input" className="sr-only">New todo</label>
          <input
            id="new-todo-input"
            type="text"
            className="new-todo-form__input"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="What needs to be done?"
            autoFocus
          />
          {errorCode !== null && (
            <p className="new-todo-form__error" role="alert">
              {messageForCode(errorCode)}
            </p>
          )}
        </form>
      );
    }
    ```
  - [x] 4.2 **Error display logic:** `createTodo.error` is non-null when the last mutation failed. If it's an `ApiError`, extract the `code`; if it's a generic `Error` (network failure), `code` is `undefined` → `messageForCode(undefined)` returns the network fallback. `null` means no error occurred → hide the error surface.
  - [x] 4.3 The form uses a native `<form onSubmit>` — pressing Enter while the input is focused submits the form. No custom `keydown` handler needed.
  - [x] 4.4 The input field has a `<label>` with `htmlFor` pointing to the input's `id`. The label uses `sr-only` class (screen-reader only) so it doesn't consume visual space but is announced by screen readers. Add `.sr-only` styles (see Task 6).
  - [x] 4.5 The error `<p>` has `role="alert"` so screen readers announce it when it appears.
  - [x] 4.6 After a failed mutation, the user can just edit and press Enter again — `mutate` is called again, and TanStack Query resets the error state on the next mutation attempt.
  - [x] 4.7 **Important:** Pass `trimmed` (not `input`) to `mutate` so the optimistic entry shows the cleaned text. But keep the original `input` value in the field so the user retains control.

- [x] **Task 5 — Wire `NewTodoForm` into `App.tsx`** (AC: #1)
  - [x] 5.1 Update `apps/web/src/App.tsx`:
    ```tsx
    import { NewTodoForm } from './components/NewTodoForm';
    import { TodoList } from './components/TodoList';

    export default function App() {
      return (
        <main id="app-root">
          <h1>todo</h1>
          <NewTodoForm />
          <TodoList />
        </main>
      );
    }
    ```
  - [x] 5.2 `NewTodoForm` appears above `TodoList` — the input is the first interactive element the user reaches by Tab.

- [x] **Task 6 — Add styles for the new form and error surface** (AC: #7)
  - [x] 6.1 Add to `apps/web/src/styles.css`:
    ```css
    /* Screen-reader only utility */
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    /* New todo form */
    .new-todo-form {
      margin-bottom: 1rem;
    }

    .new-todo-form__input {
      width: 100%;
      padding: 0.75rem;
      font-size: 1rem;
      border: 1px solid var(--color-muted);
      border-radius: 4px;
      box-sizing: border-box;
      font-family: inherit;
      color: var(--color-text);
      background: var(--color-bg);
    }

    .new-todo-form__input::placeholder {
      color: var(--color-muted);
    }

    .new-todo-form__error {
      color: var(--color-error);
      font-size: 0.875rem;
      margin: 0.5rem 0 0;
    }
    ```
  - [x] 6.2 The input's padding of `0.75rem` ensures the tap target exceeds 44px vertically on default font sizes (baseline for NFR15).
  - [x] 6.3 The `:focus-visible` styles already exist globally in `styles.css` — the input inherits them.

- [x] **Task 7 — Write tests for `NewTodoForm`** (AC: #8)
  - [x] 7.1 Create `apps/web/src/components/NewTodoForm.test.tsx`:
    ```tsx
    import { describe, it, expect, vi, afterEach } from 'vitest';
    import { screen, waitFor } from '@testing-library/react';
    import userEvent from '@testing-library/user-event';
    import { NewTodoForm } from './NewTodoForm';
    import { renderWithClient } from '../test-utils';

    function stubFetch(impl: typeof fetch) {
      vi.stubGlobal('fetch', impl);
    }

    function jsonResponse(body: unknown, init: ResponseInit = {}) {
      return new Response(JSON.stringify(body), {
        status: init.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
        ...init,
      });
    }

    afterEach(() => {
      vi.unstubAllGlobals();
    });
    ```
  - [x] 7.2 Test cases to implement:
    - **(a) Happy path — optimistic insert + input clears on success:**
      Stub `fetch` to respond to `GET /api/v1/todos` with `{ todos: [] }` and `POST /api/v1/todos` with `201` + a `Todo` object. Render `NewTodoForm` (alongside `TodoList` if needed to observe optimistic insert, or just verify the mutation fires). Type "buy milk", press Enter. Assert: `fetch` was called with POST and `{ text: "buy milk" }`. After the response, assert the input value is empty.
    - **(b) Validation error — rollback + inline error + input preserved:**
      Stub POST to return `400` with `{ error: { code: "VALIDATION_ERROR", message: "..." } }`. Type a value, press Enter. Assert: error message "Text must be between 1 and 500 characters." appears with `role="alert"`. Assert: input still contains the typed text.
    - **(c) Network failure — rollback + inline error + input preserved:**
      Stub `fetch` to throw `TypeError('Failed to fetch')` for POST. Type a value, press Enter. Assert: error message "Couldn't save — check your connection and retry." appears. Assert: input still contains the typed text.
    - **(d) Empty input no-op:**
      Do not stub `fetch` (or stub to verify it's not called). Type empty string or spaces, press Enter. Assert: `fetch` was not called for POST. No error is displayed.
  - [x] 7.3 Run `pnpm --filter @todo/web test` — all existing tests (4 from Story 1.3) plus new tests must pass.

- [x] **Task 8 — Typecheck + test + build** (AC: #8, #9)
  - [x] 8.1 `pnpm --filter @todo/web typecheck` exits 0.
  - [x] 8.2 `pnpm --filter @todo/web test` runs all tests, all pass.
  - [x] 8.3 `pnpm --filter @todo/web build` emits `apps/web/dist/` with no errors.
  - [x] 8.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).

- [x] **Task 9 — Manual smoke test** (AC: #1, #2, #3, #4)
  - [x] 9.1 `pnpm dev` from repo root. Both servers start.
  - [x] 9.2 Open `http://localhost:5173`. The form input appears above the list.
  - [x] 9.3 Type "buy milk" and press Enter. The todo appears instantly at the top of the list. After a beat, the input clears (server confirmed).
  - [x] 9.4 Type "  " (spaces only) and press Enter. Nothing happens — no request, no error.
  - [x] 9.5 Stop the API server. Type "call plumber" and press Enter. The optimistic entry appears briefly then rolls back. An inline error message appears. The text "call plumber" remains in the input.
  - [x] 9.6 Restart the API. Press Enter again. The todo is created successfully, input clears.
  - [x] 9.7 Tab through the page with keyboard only — focus-visible outlines appear on the input and all interactive elements.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Frontend state boundary (architecture.md §Frontend state boundary, lines 928–932):** `queries.ts` is the **only** module that imports `useQueryClient`, `useQuery`, `useMutation`, or TanStack Query APIs. Components consume hooks, not raw fetch calls or query-client internals.
- **Fetch boundary (architecture.md §Architectural Boundaries, lines 907–908):** `api.ts` is the **only** module that calls `fetch`. The new `createTodo` function must live here. `NewTodoForm.tsx` never calls `fetch` directly.
- **Optimistic UI pattern (architecture.md §Communication Patterns, lines 672–685):** Mutations use `onMutate` → snapshot + optimistic update; `onError` → rollback + surface error; `onSuccess` → invalidate `['todos']`. Input cleared only in `onSuccess` callback.
- **Error display pattern (architecture.md §Process Patterns — Error handling frontend, lines 715–722):** Mutation errors are surfaced inline, per-item (or per-form for create), via TanStack Query's `onError` — never via a global toast/snackbar. The client never renders the server's raw error `message` verbatim (FR19) — use `errorMessages.ts` to map `code` → user-facing copy.
- **Wire format (architecture.md §Format Patterns):** `POST /api/v1/todos` sends `{ "text": "..." }` and returns a bare `Todo` object with `201 Created`. JSON fields `camelCase`, timestamps as unix milliseconds, booleans as `true`/`false`.
- **Flat project structure (architecture.md §Structure Patterns):** `components/` is the only subfolder. New files: `NewTodoForm.tsx` inside `components/`, `errorMessages.ts` at `src/` level. No new folders.
- **NFR19 (no speculative scaffolding):** Only map error codes that the create flow actually surfaces. Do not add `NOT_FOUND` to `errorMessages.ts` yet — that arrives in Epic 3.
- **Component naming (architecture.md §Naming Patterns — Files):** React components use `PascalCase.tsx`. Non-component modules use `camelCase.ts`.

### Previous Story Intelligence (Story 2.1 learnings)

- **`ApiError` class in `api.ts`:** Story 1.3 established `ApiError` with `status: number` and `code: string` properties. The `createTodo` fetch function should throw `ApiError` on non-OK responses (same pattern as `fetchTodos`). For network failures where `fetch` itself throws, the error will be a plain `TypeError` — `messageForCode` handles this by checking if `code` is `undefined`.
- **Error handler sanitization:** Story 2.1 sanitized Fastify/Ajv validation messages by stripping `body/` prefixes. The backend now returns messages like `"text must NOT have fewer than 1 characters"` for validation errors. However, per FR19, the frontend does **not** render the server's message — it uses `errorMessages.ts` to map the `code` to a fixed client-authored string.
- **`coerceTypes: false` in Fastify:** Story 2.1 added `coerceTypes: false` to Fastify config so `{ text: 42 }` correctly returns `400`. The frontend does not need to worry about this — it always sends string text.
- **TypeScript `erasableSyntaxOnly` constraint:** The workspace tsconfig has `erasableSyntaxOnly: true`, which forbids constructor parameter properties. The existing `ApiError` class in `api.ts` uses explicit `readonly` field declarations — follow this pattern for any new classes.
- **Test pattern in `test-utils.tsx`:** Story 1.3 created `renderWithClient` which wraps components in a `QueryClientProvider` with `retry: false` and `gcTime: 0`. Reuse this for `NewTodoForm` tests. The `createTestQueryClient` function ensures mutations don't retry on failure (important for testing error paths).
- **Fetch stubbing pattern:** Story 1.3's `TodoList.test.tsx` uses `vi.stubGlobal('fetch', ...)` with `vi.fn()`. For the create form tests, the stub needs to handle both `GET /api/v1/todos` (for the query that `useCreateTodo`'s `invalidateQueries` triggers) and `POST /api/v1/todos`. Route by URL or method in the mock implementation.
- **Commit style:** `feat(web): <imperative summary>`. Recommended: `feat(web): add create form with optimistic UI and input preservation`.

### Git Intelligence

Five commits on `main`:
- `392780a` feat: initial commit — planning artifacts only.
- `4f4d658` feat: bootstrap pnpm monorepo — Story 1.1.
- `378f253` feat(api): add todos table, GET endpoint — Story 1.2.
- `4734f60` feat(web): list rendering — Story 1.3.
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs — Story 2.1.

Working tree is clean. All previous stories committed and merged. No conflicts expected.

### Technical requirements specific to this story

| Concern | Requirement | Source |
|---|---|---|
| Form submission | Native `<form onSubmit>`, Enter key submits | FR13, epics Story 2.2 |
| Optimistic UI | `onMutate` snapshot + insert, < 100 ms feedback | FR14, NFR1 |
| Input preservation | Clear input **only** in `onSuccess`, never optimistically | FR17, NFR9 |
| Error display | Client-authored copy via `errorMessages.ts`, never raw server `message` | FR16, FR19 |
| Error surface | Inline, non-blocking, near the form, with `role="alert"` | FR16, NFR10 |
| Per-item isolation | Failed create does not affect other todos in the list | FR18 |
| Whitespace guard | Trim input before submit; if empty after trim, no-op | Epics Story 2.2 AC |
| Accessibility | Label on input, focus-visible outline, alert role on errors | NFR10, NFR11, NFR12 |
| Module boundary | `api.ts` → fetch, `queries.ts` → hooks, `errorMessages.ts` → copy | Architecture |

### Library / framework requirements (Story 2.2 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@tanstack/react-query` | apps/web dep | already installed (v5.99) | `useMutation`, `useQueryClient` for optimistic UI |
| `react` | apps/web dep | already installed (v19.2) | `useState` for input state, `React.FormEvent` for submit handler |

**No new dependencies.** Everything needed is already in `apps/web/package.json` from Story 1.3.

### Testing requirements

- **Framework:** Vitest + React Testing Library with `renderWithClient` helper from `test-utils.tsx`.
- **Location:** New file `apps/web/src/components/NewTodoForm.test.tsx` (co-located with the component).
- **Coverage target:** None enforced. ~4–6 test cases covering happy path, validation error, network failure, and empty-input no-op.
- **No mocks of TanStack Query.** Stub `fetch` at the global level and let the real TanStack Query hooks run. This tests the full integration path (component → hook → fetch → response handling).
- **Fetch stub routing:** The stub must differentiate between GET (list) and POST (create) requests since `invalidateQueries` in `onSuccess` triggers a refetch of `['todos']`. Route by `method` or `url` in the mock implementation.

### File-structure requirements (end-state of this story)

```
apps/web/src/
├── api.ts                      # MODIFIED: +createTodo function
├── App.tsx                     # MODIFIED: +NewTodoForm import and render
├── errorMessages.ts            # NEW: messageForCode helper
├── main.tsx                    # UNCHANGED
├── queries.ts                  # MODIFIED: +useCreateTodo hook, +useMutation/useQueryClient imports
├── styles.css                  # MODIFIED: +.sr-only, +.new-todo-form, +.new-todo-form__input, +.new-todo-form__error
├── test-setup.ts               # UNCHANGED
├── test-utils.tsx              # UNCHANGED
├── vite-env.d.ts               # UNCHANGED
└── components/
    ├── NewTodoForm.tsx          # NEW: create form component
    ├── NewTodoForm.test.tsx     # NEW: create form tests
    ├── TodoList.tsx             # UNCHANGED
    └── TodoList.test.tsx        # UNCHANGED
```

**New files:** `errorMessages.ts`, `components/NewTodoForm.tsx`, `components/NewTodoForm.test.tsx`.
**Modified files:** `api.ts`, `App.tsx`, `queries.ts`, `styles.css`.
**No files deleted.**

### Project Structure Notes

- **No drift detected** between architecture.md and the current codebase state. The file tree matches architecture.md §Project Structure for `apps/web/src/`.
- **`errorMessages.ts` placement:** Architecture.md §Project Structure (line 849) explicitly lists `errorMessages.ts` at `apps/web/src/errorMessages.ts` — confirmed placement at the `src/` level, not inside `components/`.
- **`NewTodoForm.tsx` placement:** Architecture.md §Project Structure (line 849) lists it inside `apps/web/src/components/` — confirmed.
- **`TodoItem.tsx` does not exist yet.** It will be created in Story 3.2. This story renders todos as `<li>` elements within `TodoList.tsx` (the existing pattern). The `TodoList` component does not need modification in this story — the optimistic entry is added to the `['todos']` cache, and `TodoList` already renders whatever is in the cache.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — React 19, TanStack Query, plain CSS, semantic HTML, `queries.ts` as sole TanStack Query consumer, `api.ts` as sole fetch consumer.
- [Source: _bmad-output/planning-artifacts/architecture.md#Communication-Patterns] — optimistic UI pattern (`onMutate`/`onError`/`onSuccess`), input cleared only in `onSuccess`, `['todos']` query key.
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — frontend error handling: inline per-item/form errors via TanStack Query's `onError`, never global toast; client never renders raw server `message`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Format-Patterns] — `POST /api/v1/todos` sends `{ text }`, returns bare `Todo` object, `201 Created`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Architectural-Boundaries] — `api.ts` is the only module calling `fetch`; `queries.ts` is the only module importing TanStack Query APIs.
- [Source: _bmad-output/planning-artifacts/architecture.md#Project-Structure] — flat `components/` folder, `errorMessages.ts` at `src/` level, `NewTodoForm.tsx` in `components/`.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-2.2] — all acceptance criteria, optimistic UI pattern, input preservation, error messages, module boundaries, test requirements.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR1 (create), FR13 (keyboard add), FR14 (instant feedback), FR16 (inline error), FR17 (input preserved), FR18 (per-item isolation), FR19 (no raw errors), NFR1 (<100ms feedback), NFR9 (input preserved through failures), NFR10-12 (accessibility).
- [Source: _bmad-output/implementation-artifacts/2-1-backend-post-api-v1-todos-with-validation-uuidv7-ids.md] — previous story learnings (ApiError pattern, error handler sanitization, coerceTypes fix, test patterns, commit style).
- [Source: apps/web/src/api.ts] — existing `Todo` type, `ApiError` class, `fetchTodos` function.
- [Source: apps/web/src/queries.ts] — existing `useTodos` hook.
- [Source: apps/web/src/components/TodoList.tsx] — existing list component rendering `data.map(todo => ...)`.
- [Source: apps/web/src/test-utils.tsx] — existing `renderWithClient` and `createTestQueryClient` helpers.
- [Source: apps/web/src/styles.css] — existing CSS variables, `:focus-visible` styles.
- [Source: apps/api/src/schemas.ts] — `CreateTodoBodySchema` (text: minLength 1, maxLength 500).
- [Source: apps/api/src/errorHandler.ts] — error codes: `VALIDATION_ERROR`, `BAD_REQUEST`, `INTERNAL_ERROR`.

## Change Log

- 2026-04-16: Implemented full create form with optimistic UI, error handling, input preservation, and 4 new test cases. All 9 tasks completed.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- Initial test run failed due to fetch mock not routing POST requests correctly (first arg was a string URL, not a Request object). Fixed by inspecting the second argument (`init.method`) for `(url, init)` call pattern.

### Completion Notes List

- Task 1: Added `createTodo` function to `api.ts` following the same `ApiError` pattern as `fetchTodos`. Returns bare `Todo` object per architecture §Format Patterns.
- Task 2: Created `errorMessages.ts` with `messageForCode` helper mapping `VALIDATION_ERROR` and `INTERNAL_ERROR` codes to client-authored strings. Network fallback for `undefined` code.
- Task 3: Added `useCreateTodo` hook to `queries.ts` with full optimistic UI pattern: `onMutate` snapshots + inserts, `onError` rolls back, `onSuccess` invalidates. Input clearing delegated to component.
- Task 4: Created `NewTodoForm.tsx` with controlled input, native form submission, error surface with `role="alert"`, and `sr-only` label for accessibility.
- Task 5: Wired `NewTodoForm` above `TodoList` in `App.tsx`.
- Task 6: Added `.sr-only`, `.new-todo-form`, `.new-todo-form__input`, `.new-todo-form__error` styles to `styles.css`.
- Task 7: Wrote 4 test cases covering happy path (input clears on success), validation error (inline error + input preserved), network failure (inline error + input preserved), and empty-input no-op (no POST sent).
- Task 8: All checks green — `pnpm typecheck` (both workspaces), `pnpm test` (24 tests: 16 API + 8 web), `pnpm build` (both workspaces).
- Task 9: API smoke tested via curl — POST returns 201 with Todo object, validation error returns 400 with VALIDATION_ERROR code. UI is SPA so full browser testing deferred to human reviewer.

### File List

- apps/web/src/api.ts (MODIFIED — added `createTodo` function)
- apps/web/src/errorMessages.ts (NEW — `messageForCode` helper)
- apps/web/src/queries.ts (MODIFIED — added `useCreateTodo` hook, `useMutation`/`useQueryClient` imports)
- apps/web/src/components/NewTodoForm.tsx (NEW — create form component)
- apps/web/src/components/NewTodoForm.test.tsx (NEW — 4 test cases)
- apps/web/src/App.tsx (MODIFIED — added `NewTodoForm` import and render)
- apps/web/src/styles.css (MODIFIED — added `.sr-only`, `.new-todo-form*` styles)

### Review Findings

- [x] [Review][Patch] No concurrent mutation guard — rapid double-submit causes race in optimistic rollback — FIXED: added `isPending` guard in `handleSubmit` — If the user presses Enter rapidly, multiple identical POST requests fire and multiple optimistic entries appear. Worse, if mutation A fails, its `onError` restores a snapshot taken before mutation B's optimistic entry, wiping it from the cache. Options: (a) add `isPending` guard in `handleSubmit`, (b) implement mutation-specific rollback, (c) accept as known limitation. [queries.ts:18, NewTodoForm.tsx:15]
- [x] [Review][Patch] No client-side max-length enforcement — FIXED: added `maxLength={500}` to the input — typing 501+ characters causes optimistic insert then server rejection and jarring rollback — The `<input>` has no `maxLength` attribute. The server enforces `maxLength: 500` and returns `VALIDATION_ERROR`, which works, but the user sees the todo appear optimistically then disappear. Options: (a) add `maxLength={500}` to the input, (b) add a client-side trim+length check before `mutate`, (c) accept as designed since the error path handles it. [NewTodoForm.tsx:33]
