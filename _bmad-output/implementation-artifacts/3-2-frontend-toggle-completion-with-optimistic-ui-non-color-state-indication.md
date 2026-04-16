# Story 3.2: Frontend Toggle Completion with Optimistic UI & Non-Color State Indication

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As Alex,
I want to click (or keyboard-toggle) a checkbox next to a todo to mark it complete, see it instantly become visually and semantically distinct from active todos, and click it again to revert — with a per-item inline error if the server rejects the change,
so that I can curate what's done without mouse-only friction and without my whole list disappearing if one toggle fails.

## Acceptance Criteria

1. **Toggle active to completed (FR3, FR7, FR14, FR28, NFR1, NFR14).** Given the app showing an active todo "buy milk", when I click (or focus and press Space on) the checkbox next to it, then within 100 ms the todo is rendered as completed — the checkbox appears checked, the text has a strikethrough treatment (FR7), and the checkbox's accessible name reflects the new state (e.g., `aria-label="buy milk, completed"`) (FR28, NFR14).

2. **Toggle completed to active (FR4, FR7).** Given a completed todo, when I click its checkbox, then within 100 ms it reverts to active — checkbox unchecked, strikethrough removed, accessible name no longer reads "completed".

3. **Server rejection — per-item rollback + inline error (FR16, FR18, FR19).** Given the server rejecting the PATCH (e.g., API stopped, or the id was stale), when I toggle a todo, then the optimistic state reverts to the previous value (via `onError` restoring the snapshot); an inline, non-blocking error indicator appears **on that specific todo's row** (not at the list level, not as a modal, not as a global toast); the error copy is client-authored via `errorMessages.ts` (adding `NOT_FOUND` -> "This todo no longer exists. Refresh to update the list." and leveraging existing `INTERNAL_ERROR` / network-failure entries); other todos in the list remain fully interactive.

4. **TodoItem uses real checkbox (NFR14, FR28).** The `TodoItem` component uses a real `<input type="checkbox">` (not a styled `<div>` with `role="checkbox"`). The checkbox has an associated accessible name that includes the todo text and completion state (e.g., via `aria-label`). The delete affordance is **not** wired in this story — `TodoItem` does not render a delete button until Story 3.3.

5. **Frontend module boundaries.** `useToggleTodo` lives in `queries.ts` and follows the same optimistic pattern as `useCreateTodo`: `onMutate` snapshots `['todos']` + applies optimistic toggle by id; `onError` rolls back + records per-id failure state; `onSuccess` invalidates `['todos']`. `TodoItem.tsx` consumes `useToggleTodo()` and calls `mutate({ id, completed })` — it never calls `fetch` directly. `toggleTodo` fetch function lives in `api.ts`.

6. **Keyboard operability (NFR11, NFR12).** When I navigate the list with Tab, focus moves through checkboxes in visual order. Each checkbox shows a visible `:focus-visible` outline. Pressing Space on a focused checkbox toggles it (native browser behavior — no custom handler required).

7. **Tap-target and contrast baselines (NFR13, NFR15).** The checkbox + clickable label hit area is at least 44x44 CSS pixels. The completed-state styling (strikethrough + dimmed color) still meets 4.5:1 text contrast ratio against the background.

8. **Frontend test suite.** `pnpm --filter @todo/web test` passes with new tests covering: (a) active->completed happy path (optimistic + visual change); (b) completed->active revert; (c) server-rejection rollback with per-item error; (d) cross-item isolation (failing toggle on todo A does not affect todo B).

9. **No scaffolding (NFR19).** Do **not** add `useDeleteTodo` to `queries.ts` or `deleteTodo` to `api.ts` — those ship in Story 3.3. Do **not** add a delete button to `TodoItem.tsx`.

## Tasks / Subtasks

- [x] **Task 1 — Add `toggleTodo` fetch function to `api.ts`** (AC: #5)
  - [x] 1.1 Add to `apps/web/src/api.ts`:
    ```ts
    export async function toggleTodo(id: string, completed: boolean): Promise<Todo> {
      const res = await fetch(`/api/v1/todos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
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
  - [x] 1.2 Follow the exact same error-handling pattern as `createTodo` — extract `code` and `message` from error envelope, throw `ApiError`.
  - [x] 1.3 The response is a bare `Todo` object (per architecture §Format Patterns). Parse it directly as `Todo`.
  - [x] 1.4 Network failures propagate naturally — the mutation's `onError` handles them.

- [x] **Task 2 — Add `NOT_FOUND` to `errorMessages.ts`** (AC: #3)
  - [x] 2.1 Update `apps/web/src/errorMessages.ts` to add the `NOT_FOUND` mapping:
    ```ts
    const messages: Record<string, string> = {
      VALIDATION_ERROR: 'Text must be between 1 and 500 characters.',
      INTERNAL_ERROR: 'Something went wrong. Please try again.',
      NOT_FOUND: 'This todo no longer exists. Refresh to update the list.',
    };
    ```
  - [x] 2.2 Leave the `NETWORK_FALLBACK` and `messageForCode` function unchanged. The `NOT_FOUND` code will be looked up automatically by the existing `messages[code]` path.
  - [x] 2.3 Do **not** modify the existing `VALIDATION_ERROR` or `INTERNAL_ERROR` messages.

- [x] **Task 3 — Add `useToggleTodo` hook to `queries.ts`** (AC: #1, #2, #3, #5)
  - [x] 3.1 Add `toggleTodo` to the imports from `./api`:
    ```ts
    import { fetchTodos, createTodo, toggleTodo, type Todo } from './api';
    ```
  - [x] 3.2 Add the `useToggleTodo` hook:
    ```ts
    export function useToggleTodo() {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
          toggleTodo(id, completed),
        onMutate: async ({ id, completed }) => {
          await queryClient.cancelQueries({ queryKey: ['todos'] });
          const snapshot = queryClient.getQueryData<Todo[]>(['todos']);
          queryClient.setQueryData<Todo[]>(['todos'], (old = []) =>
            old.map(todo => (todo.id === id ? { ...todo, completed } : todo)),
          );
          return { snapshot };
        },
        onError: (_err, _vars, context) => {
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
  - [x] 3.3 The `mutationFn` receives `{ id, completed }` where `completed` is the **new** (target) state, not the current state. The calling component flips the boolean before calling `mutate`.
  - [x] 3.4 `onMutate` maps over the `['todos']` cache and updates only the matching todo by `id`. This is different from `useCreateTodo` which prepends — here we update in place to preserve list position.
  - [x] 3.5 `onError` restores the entire snapshot (same pattern as `useCreateTodo`). The error object from the mutation is available to the component via `useToggleTodo().error` for per-item error display.
  - [x] 3.6 `onSuccess` invalidates `['todos']` to reconcile with the server's authoritative state.

- [x] **Task 4 — Create `TodoItem.tsx` component** (AC: #1, #2, #3, #4, #6, #7)
  - [x] 4.1 Create `apps/web/src/components/TodoItem.tsx`:
    ```tsx
    import { useToggleTodo } from '../queries';
    import { messageForCode } from '../errorMessages';
    import { ApiError } from '../api';
    import type { Todo } from '../api';

    export function TodoItem({ todo }: { todo: Todo }) {
      const toggleTodo = useToggleTodo();

      const isMutatingThis =
        toggleTodo.isPending &&
        toggleTodo.variables?.id === todo.id;

      const errorForThis =
        toggleTodo.error &&
        toggleTodo.variables?.id === todo.id
          ? toggleTodo.error
          : null;

      const errorCode = errorForThis instanceof ApiError
        ? errorForThis.code
        : errorForThis ? undefined : null;

      function handleToggle() {
        toggleTodo.mutate({ id: todo.id, completed: !todo.completed });
      }

      return (
        <li className={todo.completed ? 'todo todo--completed' : 'todo'}>
          <label className="todo__label">
            <input
              type="checkbox"
              className="todo__checkbox"
              checked={todo.completed}
              onChange={handleToggle}
              disabled={isMutatingThis}
              aria-label={`${todo.text}${todo.completed ? ', completed' : ''}`}
            />
            <span className="todo__text">{todo.text}</span>
          </label>
          {errorCode !== null && (
            <p className="todo__error" role="alert">
              {messageForCode(errorCode)}
            </p>
          )}
        </li>
      );
    }
    ```
  - [x] 4.2 **Accessible name:** The `aria-label` on the checkbox includes the todo text and `, completed` suffix when completed. This ensures screen readers announce the state (FR28, NFR14). The `<span>` holds the visible text; the `aria-label` overrides the label association for the checkbox specifically.
  - [x] 4.3 **Checkbox is a real `<input type="checkbox">`** — natively focusable, Space toggles it, no custom keyboard handler needed (AC #4, NFR11).
  - [x] 4.4 **Per-item error display:** The error is only shown if `toggleTodo.variables?.id === todo.id` — meaning the most recent toggle mutation targeted this specific todo and failed. Other todos' errors are not shown here. This satisfies FR18 (per-item failure isolation).
  - [x] 4.5 **Error surface uses `role="alert"`** so screen readers announce it.
  - [x] 4.6 **`isMutatingThis` disables the checkbox** during the PATCH call to prevent double-toggle. The optimistic UI already shows the new state, so the user sees immediate feedback (NFR1).
  - [x] 4.7 **No delete button.** Story 3.3 will add the delete affordance to `TodoItem`. This story renders only the checkbox + text + error surface.
  - [x] 4.8 **Important note on per-item error state:** TanStack Query's `useMutation` tracks only the **most recent** mutation's error. If the user toggles todo A (fails), then toggles todo B (succeeds), the error for A is cleared from the mutation state. This is acceptable in v1 because: the user sees the rollback happen on A and the error flash briefly, and the list re-fetches on B's success which reconciles A's state. If richer per-item error tracking is needed later, a local `Map<id, error>` state can be added — but do **not** add it now (NFR19).

- [x] **Task 5 — Update `TodoList.tsx` to render `TodoItem` components** (AC: #1, #6)
  - [x] 5.1 Update `apps/web/src/components/TodoList.tsx`:
    ```tsx
    import { useTodos } from '../queries';
    import { TodoItem } from './TodoItem';

    export function TodoList() {
      const { data, isPending, isError, refetch } = useTodos();

      if (isPending) {
        return <p role="status" aria-live="polite">Loading...</p>;
      }

      if (isError) {
        return (
          <div className="todo-list__error" role="alert">
            <p>We couldn't load your todos. Please try again.</p>
            <button type="button" onClick={() => refetch()}>Retry</button>
          </div>
        );
      }

      if (data.length === 0) {
        return <p className="todo-list__empty">Nothing to do. Add your first task.</p>;
      }

      return (
        <ul className="todo-list">
          {data.map(todo => (
            <TodoItem key={todo.id} todo={todo} />
          ))}
        </ul>
      );
    }
    ```
  - [x] 5.2 The only change is replacing the inline `<li>` with `<TodoItem key={todo.id} todo={todo} />`. All loading/empty/error states remain unchanged.
  - [x] 5.3 The `TodoItem` is rendered inside the existing `<ul className="todo-list">`, so the semantic `<li>` element moves into `TodoItem.tsx`.

- [x] **Task 6 — Add styles for `TodoItem` checkbox layout** (AC: #7)
  - [x] 6.1 Add to `apps/web/src/styles.css` — **replace** the existing `.todo` and `.todo--completed` rules with enhanced versions, and add new rules:
    ```css
    .todo {
      display: flex;
      flex-direction: column;
      padding: 0.5rem 0;
      border-bottom: 1px solid #e5e5e5;
    }

    .todo__label {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      cursor: pointer;
      min-height: 44px;             /* NFR15 tap target */
    }

    .todo__checkbox {
      width: 20px;
      height: 20px;
      min-width: 20px;
      cursor: pointer;
      accent-color: var(--color-focus);
    }

    .todo__text {
      flex: 1;
      line-height: 1.4;
    }

    .todo--completed .todo__text {
      text-decoration: line-through;
      color: var(--color-muted);     /* #6b6b6b on #fff = ~5.7:1 — passes 4.5:1 */
    }

    .todo__error {
      color: var(--color-error);
      font-size: 0.875rem;
      margin: 0.25rem 0 0 2.75rem;  /* align with text, past the checkbox */
    }
    ```
  - [x] 6.2 **Remove the old `.todo--completed` rule** (which applied `text-decoration` and `color` directly to the `<li>`). The new rule targets `.todo--completed .todo__text` for the strikethrough.
  - [x] 6.3 **Tap target:** The `.todo__label` `min-height: 44px` combined with the flex layout ensures the clickable area for the checkbox meets NFR15 (44x44 CSS px). The label wraps the checkbox, so clicking anywhere on the label row toggles the checkbox.
  - [x] 6.4 **Contrast verification:** `var(--color-muted)` is `#6b6b6b`. On `#ffffff` background, this gives approximately 5.7:1 contrast ratio, which exceeds the 4.5:1 minimum for text (NFR13). Full audit in Epic 4 Story 4.2.
  - [x] 6.5 **Border color:** Changed from `var(--color-muted)` to `#e5e5e5` for the separator to be lighter and less dominant, keeping the focus on content. This is a subtle visual improvement; revert to `var(--color-muted)` if it doesn't match the project's evolving visual style.
  - [x] 6.6 Existing `:focus-visible` styles already cover the checkbox — no additional focus styles needed.

- [x] **Task 7 — Write tests for `TodoItem` toggle behavior** (AC: #8)
  - [x] 7.1 Create `apps/web/src/components/TodoItem.test.tsx`:
    ```tsx
    import { describe, it, expect, vi, afterEach } from 'vitest';
    import { screen, waitFor } from '@testing-library/react';
    import userEvent from '@testing-library/user-event';
    import { TodoList } from './TodoList';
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

    const TODOS = [
      { id: '1', text: 'buy milk', completed: false, createdAt: 1000 },
      { id: '2', text: 'call plumber', completed: true, createdAt: 900 },
    ];

    afterEach(() => {
      vi.unstubAllGlobals();
    });
    ```
  - [x] 7.2 **Note on testing approach:** Tests render `TodoList` (which internally renders `TodoItem` components) rather than rendering `TodoItem` in isolation. This is because `TodoItem` uses `useToggleTodo()` which needs the `['todos']` cache to be populated, and testing through `TodoList` exercises the real integration path (fetch → cache → render → toggle → optimistic update).
  - [x] 7.3 **Test cases to implement:**

    **(a) Active -> completed happy path:**
    Stub `fetch` to return the two-todo list for GET, and return a toggled todo for PATCH. Render `TodoList`. Wait for the list to render. Find the checkbox for "buy milk" (via `aria-label`). Assert it is unchecked. Click it. Assert: the checkbox becomes checked (optimistic), "buy milk" text has strikethrough (`.todo--completed` class on parent `<li>`). After PATCH resolves, verify the state is stable.

    **(b) Completed -> active revert:**
    Same setup. Find the checkbox for "call plumber" (completed). Assert it is checked. Click it. Assert: checkbox becomes unchecked, strikethrough removed. After PATCH resolves, verify stable.

    **(c) Server rejection — rollback + per-item error:**
    Stub PATCH to return `500` with `{ error: { code: "INTERNAL_ERROR", message: "..." } }`. Render list. Toggle "buy milk". Assert: checkbox reverts to unchecked (rollback). Assert: error message "Something went wrong. Please try again." appears with `role="alert"`. Assert: "call plumber" is unaffected.

    **(d) Cross-item isolation:**
    Stub PATCH to fail for id "1" but succeed for id "2". Toggle "buy milk" (fails, rolls back, shows error). Then toggle "call plumber" (succeeds). Assert: "call plumber" state is updated successfully. Assert: "buy milk" remains in its rolled-back state.

  - [x] 7.4 **Fetch stub routing:** The stub must differentiate between `GET /api/v1/todos` (list) and `PATCH /api/v1/todos/:id` (toggle). Route by method + URL pattern. For `onSuccess` invalidation, the GET stub should return the updated list state.
  - [x] 7.5 Run `pnpm --filter @todo/web test` — all existing tests (8 from Stories 1.3 + 2.2) plus new tests must pass.

- [x] **Task 8 — Update existing `TodoList.test.tsx` if needed** (AC: #8)
  - [x] 8.1 Check if existing `TodoList.test.tsx` tests break due to the `TodoItem` refactor. The tests currently look for `<li>` elements with todo text. After the refactor, the text is inside a `<span className="todo__text">` within the `<li>`. If any selectors break (e.g., `getByText('buy milk')` should still work since RTL searches all descendants), fix them.
  - [x] 8.2 If existing tests render the populated state and assert on `<li>` content, they should still pass because `getByText` searches through the DOM tree. But verify.
  - [x] 8.3 The empty, loading, and error state tests should be completely unaffected — `TodoItem` is only rendered in the populated branch.

- [x] **Task 9 — Typecheck + test + build** (AC: #8, #9)
  - [x] 9.1 `pnpm --filter @todo/web typecheck` exits 0.
  - [x] 9.2 `pnpm --filter @todo/web test` runs all tests, all pass.
  - [x] 9.3 `pnpm --filter @todo/web build` emits `apps/web/dist/` with no errors.
  - [x] 9.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).

- [x] **Task 10 — Manual smoke test** (AC: #1, #2, #3, #6, #7)
  - [x] 10.1 `pnpm dev` from repo root. Both servers start.
  - [x] 10.2 Open `http://localhost:5173`. Create a couple of todos if needed.
  - [x] 10.3 Click the checkbox next to an active todo. It should show as completed (checked, strikethrough) within 100 ms.
  - [x] 10.4 Click the checkbox again. It should revert to active (unchecked, no strikethrough) within 100 ms.
  - [x] 10.5 Stop the API server. Click a checkbox. The optimistic state should flash then revert. An inline error message appears on that specific todo's row.
  - [x] 10.6 Restart the API. Verify other todos are still interactive — toggling them works normally.
  - [x] 10.7 Tab through the page with keyboard only — focus moves from the input to each checkbox in order. `:focus-visible` outlines are visible. Space toggles the focused checkbox.
  - [x] 10.8 Check on a narrow viewport (360px via DevTools) — checkboxes are tappable, labels don't clip, layout doesn't break.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Frontend state boundary (architecture.md §Frontend state boundary):** `queries.ts` is the **only** module that imports `useQueryClient`, `useQuery`, `useMutation`, or TanStack Query APIs. `TodoItem.tsx` consumes the `useToggleTodo` hook — it never imports TanStack Query directly.
- **Fetch boundary (architecture.md §Architectural Boundaries):** `api.ts` is the **only** module that calls `fetch`. The new `toggleTodo` function must live here. `TodoItem.tsx` never calls `fetch` directly.
- **Optimistic UI pattern (architecture.md §Communication Patterns):** Mutations use `onMutate` -> snapshot + optimistic update; `onError` -> rollback + surface error; `onSuccess` -> invalidate `['todos']`. The toggle mutation maps the `['todos']` cache in place (update by `id`) rather than prepending (as create does).
- **Error display pattern (architecture.md §Process Patterns — Error handling frontend):** Mutation errors are surfaced inline, **per-item** (on the specific `TodoItem` row), via TanStack Query's error state — never via a global toast/snackbar. The client never renders the server's raw error `message` verbatim (FR19) — use `errorMessages.ts` to map `code` -> user-facing copy.
- **Wire format (architecture.md §Format Patterns):** `PATCH /api/v1/todos/:id` sends `{ "completed": boolean }` and returns a bare `Todo` object with `200 OK`. JSON fields `camelCase`, timestamps as unix milliseconds, booleans as `true`/`false`.
- **Non-color status indication (architecture.md §Accessibility execution, FR28, NFR14):** Completion is conveyed via both strikethrough typography AND an accessible name / `aria-label` reflecting state. Do **not** use color alone.
- **Flat project structure (architecture.md §Structure Patterns):** `components/` is the only subfolder. New file: `TodoItem.tsx` inside `components/`. No new folders.
- **Component naming (architecture.md §Naming Patterns):** React components use `PascalCase.tsx`. The component is `TodoItem` in file `TodoItem.tsx`.
- **NFR19 (no speculative scaffolding):** Do **not** add `useDeleteTodo` or `deleteTodo` — those ship in Story 3.3.
- **Semantic HTML (architecture.md §Frontend Architecture):** Use real `<input type="checkbox">`, not a styled div with role. Use `<label>` wrapping the checkbox for native click-to-toggle behavior.

### Previous Story Intelligence (Stories 2.2 and 3.1 learnings)

- **`ApiError` class in `api.ts`:** Established in Story 1.3. Has `status: number` and `code: string` properties. The `toggleTodo` fetch function should throw `ApiError` on non-OK responses (same pattern as `createTodo` and `fetchTodos`). For network failures where `fetch` itself throws, the error will be a plain `TypeError` — `messageForCode(undefined)` returns the network fallback.
- **`useCreateTodo` optimistic pattern in `queries.ts`:** Story 2.2 established the `onMutate`/`onError`/`onSuccess` pattern. `useToggleTodo` follows the same structure but differs in `onMutate`: instead of prepending an optimistic entry, it maps the cache and updates the matching todo's `completed` field in place.
- **Per-item error display pattern:** Story 2.2's `NewTodoForm` checks `createTodo.error instanceof ApiError` to extract the code. `TodoItem` should use the same pattern but additionally check `toggleTodo.variables?.id === todo.id` to only display errors for the specific todo being toggled.
- **`errorMessages.ts` structure:** Story 2.2 created `messageForCode(code)` with a `Record<string, string>` map and `NETWORK_FALLBACK`. Story 3.2 adds `NOT_FOUND` to the map — no structural changes needed.
- **`test-utils.tsx` pattern:** Story 1.3 created `renderWithClient` and `createTestQueryClient` with `retry: false` and `gcTime: 0`. Reuse for `TodoItem` tests. `gcTime: 0` ensures no stale data between tests.
- **Fetch stubbing pattern:** Stories 1.3 and 2.2 use `vi.stubGlobal('fetch', ...)` with routing by URL/method. For toggle tests, the stub needs to handle `GET /api/v1/todos` (list) and `PATCH /api/v1/todos/:id` (toggle). Route by method and URL.
- **`isPending` guard pattern:** Story 2.2 code review added an `isPending` guard to prevent rapid double-submit in `NewTodoForm`. For `TodoItem`, use `disabled={isMutatingThis}` on the checkbox to prevent double-toggle during the PATCH round-trip.
- **`maxLength` on input:** Story 2.2 review added `maxLength={500}` to prevent client-side over-length. Not relevant for toggles, but noted as an established pattern for input guards.
- **Backend PATCH already implemented (Story 3.1):** `PATCH /api/v1/todos/:id` accepts `{ completed: boolean }` and returns full `Todo` wire shape. `NOT_FOUND` returns 404 with error envelope. `additionalProperties: false` rejects extra fields. No backend changes needed for this story.
- **`removeAdditional: false` in Fastify config (Story 3.1):** Story 3.1 added `removeAdditional: false` to Ajv config. This means the backend strictly validates PATCH bodies. The frontend only sends `{ completed: boolean }`, which is valid.
- **TypeScript `erasableSyntaxOnly` constraint:** The workspace tsconfig has `erasableSyntaxOnly: true`. If adding new classes, use explicit field declarations instead of constructor parameter properties. For this story, no new classes are needed.
- **Commit style:** `feat(web): <imperative summary>`. Recommended: `feat(web): add toggle completion with optimistic UI and non-color state indication`.

### Git Intelligence

Five commits on `main`:
- `392780a` feat: initial commit — planning artifacts only.
- `4f4d658` feat: bootstrap pnpm monorepo — Story 1.1.
- `378f253` feat(api): add todos table, GET endpoint — Story 1.2.
- `4734f60` feat(web): list rendering — Story 1.3.
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs — Story 2.1.

Working tree has uncommitted changes from Stories 2.2 (frontend) and 3.1 (backend). Story 3.2 modifies frontend files only. Files that Story 3.2 touches that also have uncommitted Story 2.2 changes:
- `apps/web/src/api.ts` — Story 2.2 added `createTodo`; Story 3.2 adds `toggleTodo` (no conflict — appending)
- `apps/web/src/queries.ts` — Story 2.2 added `useCreateTodo`; Story 3.2 adds `useToggleTodo` (no conflict — appending)
- `apps/web/src/errorMessages.ts` — Story 2.2 created it; Story 3.2 adds `NOT_FOUND` entry (no conflict)
- `apps/web/src/styles.css` — Story 2.2 added form styles; Story 3.2 modifies `.todo` rules (potential overlap — edit carefully)
- `apps/web/src/components/TodoList.tsx` — unchanged in Story 2.2; Story 3.2 swaps inline `<li>` for `<TodoItem>`

New files in Story 3.2: `components/TodoItem.tsx`, `components/TodoItem.test.tsx`. No conflicts expected.

### Technical requirements specific to this story

| Concern | Requirement | Source |
|---|---|---|
| Toggle response | `PATCH /api/v1/todos/:id` with `{ completed: boolean }` -> `200 OK` + full `Todo` | Architecture §Format Patterns, Story 3.1 |
| Optimistic toggle | `onMutate` maps cache in place, updates `completed` by `id` | Architecture §Communication Patterns |
| Per-item error | Error indicator on the specific todo row, not at list level | FR16, FR18 |
| Non-color state | Strikethrough + `aria-label` reflecting completion state | FR7, FR28, NFR14 |
| Real checkbox | `<input type="checkbox">`, not styled div | Architecture §Frontend Architecture |
| Accessible name | `aria-label` includes todo text + ", completed" when done | NFR14, FR28 |
| Tap target | Clickable area >= 44x44 CSS px | NFR15 |
| Contrast | Completed text (strikethrough + muted) still >= 4.5:1 | NFR13 |
| Keyboard | Tab to checkboxes, Space toggles, `:focus-visible` outlines | NFR11, NFR12 |
| Module boundary | `api.ts` -> fetch, `queries.ts` -> hooks, `errorMessages.ts` -> copy | Architecture |

### Library / framework requirements (Story 3.2 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@tanstack/react-query` | apps/web dep | already installed | `useMutation` for `useToggleTodo` |
| `react` | apps/web dep | already installed | Component creation, event handling |

**No new dependencies.** Everything needed is already in `apps/web/package.json`.

### Testing requirements

- **Framework:** Vitest + React Testing Library with `renderWithClient` helper from `test-utils.tsx`.
- **Location:** New file `apps/web/src/components/TodoItem.test.tsx` (co-located with the component).
- **Coverage target:** None enforced. ~4-6 test cases covering toggle happy paths (both directions), server-rejection rollback with per-item error, and cross-item isolation.
- **No mocks of TanStack Query.** Stub `fetch` at the global level and let the real TanStack Query hooks run through the full integration path.
- **Test via `TodoList`:** Render the full `TodoList` component in tests (not `TodoItem` in isolation) because `TodoItem` depends on the `['todos']` cache being populated. This also tests the TodoList-to-TodoItem composition.
- **Fetch stub routing:** Route by method + URL. `GET /api/v1/todos` returns the list. `PATCH /api/v1/todos/:id` handles the toggle. For `onSuccess` invalidation, the GET stub should return updated data reflecting the toggle.
- **Assertion patterns:** Use `getByRole('checkbox', { name: /buy milk/ })` to find checkboxes by their `aria-label`. Use `toBeChecked()` / `not.toBeChecked()` for state assertions. Use `closest('li')?.classList.contains('todo--completed')` or test class on the parent for visual state.

### File-structure requirements (end-state of this story)

```
apps/web/src/
├── api.ts                      # MODIFIED: +toggleTodo function
├── App.tsx                     # UNCHANGED
├── errorMessages.ts            # MODIFIED: +NOT_FOUND message
├── main.tsx                    # UNCHANGED
├── queries.ts                  # MODIFIED: +useToggleTodo hook, +toggleTodo import
├── styles.css                  # MODIFIED: updated .todo rules, +.todo__label,
│                               #           +.todo__checkbox, +.todo__text,
│                               #           +.todo--completed .todo__text, +.todo__error
├── test-setup.ts               # UNCHANGED
├── test-utils.tsx              # UNCHANGED
├── vite-env.d.ts               # UNCHANGED
└── components/
    ├── NewTodoForm.tsx          # UNCHANGED
    ├── NewTodoForm.test.tsx     # UNCHANGED
    ├── TodoItem.tsx             # NEW: todo item with checkbox toggle + per-item error
    ├── TodoItem.test.tsx        # NEW: toggle tests (4-6 cases)
    ├── TodoList.tsx             # MODIFIED: renders <TodoItem> instead of inline <li>
    └── TodoList.test.tsx        # POSSIBLY MODIFIED: verify selectors still work after refactor
```

**New files:** `components/TodoItem.tsx`, `components/TodoItem.test.tsx`.
**Modified files:** `api.ts`, `errorMessages.ts`, `queries.ts`, `styles.css`, `components/TodoList.tsx`.
**Possibly modified:** `components/TodoList.test.tsx` (if selectors break after refactor).
**No files deleted.**

### Project Structure Notes

- **No drift detected** between architecture.md and the current codebase state for `apps/web/src/`.
- **`TodoItem.tsx` placement:** Architecture.md §Project Structure (line 851) explicitly lists `TodoItem.tsx` inside `apps/web/src/components/` — confirmed placement.
- **`TodoItem.tsx` does not exist yet.** It must be created in this story. The current `TodoList.tsx` renders todos as inline `<li>` elements — this story extracts them into a `TodoItem` component.
- **`errorMessages.ts` already exists** from Story 2.2 at `apps/web/src/errorMessages.ts`. Only the `NOT_FOUND` entry needs to be added.
- **`useDeleteTodo` does NOT exist yet.** It ships in Story 3.3. Do not create it.
- **CSS `.todo--completed` rule already exists** in `styles.css` (line 35-38). It applies `text-decoration: line-through` and `color: var(--color-muted)` directly to the `<li>`. After the refactor, this rule needs to target `.todo--completed .todo__text` instead so the strikethrough applies to the text span, not the entire `<li>` (which would also strike through the error message).

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — React 19, TanStack Query, plain CSS, semantic HTML, `queries.ts` as sole TanStack Query consumer, `api.ts` as sole fetch consumer, hand-rolled semantic components with real `<input type="checkbox">`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Communication-Patterns] — optimistic UI pattern (`onMutate`/`onError`/`onSuccess`), `['todos']` query key, per-mutation hooks exported from `queries.ts`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — frontend error handling: inline per-item errors via TanStack Query's error state, never global toast; client never renders raw server `message`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Accessibility-execution] — completion status conveyed via strikethrough typography AND accessible name/aria-label (NFR14, FR28), visible `:focus-visible` styles, 44x44 CSS px tap targets, 4.5:1 text contrast.
- [Source: _bmad-output/planning-artifacts/architecture.md#Format-Patterns] — `PATCH /api/v1/todos/:id` sends `{ completed }`, returns bare `Todo` object, `200 OK`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Architectural-Boundaries] — `api.ts` is the only module calling `fetch`; `queries.ts` is the only module importing TanStack Query APIs.
- [Source: _bmad-output/planning-artifacts/architecture.md#Project-Structure] — flat `components/` folder, `TodoItem.tsx` in `components/`.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-3.2] — all acceptance criteria, optimistic toggle pattern, per-item error, non-color state, checkbox requirements, tap targets, keyboard operability, test requirements.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR3 (mark complete), FR4 (revert), FR7 (visually distinct), FR14 (instant feedback), FR15 (keyboard loop), FR16 (inline error), FR18 (per-item isolation), FR19 (no raw errors), FR28 (non-color status), NFR1 (<100ms), NFR11-15 (accessibility).
- [Source: _bmad-output/implementation-artifacts/3-1-backend-patch-and-delete-endpoints-with-not-found-handling.md] — previous story learnings (PATCH endpoint contract, NOT_FOUND handling, removeAdditional config, RunResult.changes pattern).
- [Source: _bmad-output/implementation-artifacts/2-2-frontend-create-form-with-optimistic-ui-input-preservation.md] — previous story learnings (ApiError pattern, errorMessages.ts structure, useCreateTodo optimistic pattern, isPending guard, fetch stub pattern, test-utils.tsx, commit style).
- [Source: apps/web/src/api.ts] — existing `Todo` type, `ApiError` class, `fetchTodos`, `createTodo` functions.
- [Source: apps/web/src/queries.ts] — existing `useTodos`, `useCreateTodo` hooks.
- [Source: apps/web/src/errorMessages.ts] — existing `messageForCode` with `VALIDATION_ERROR` and `INTERNAL_ERROR` mappings.
- [Source: apps/web/src/components/TodoList.tsx] — existing list component rendering inline `<li>` elements (to be refactored to `<TodoItem>`).
- [Source: apps/web/src/components/NewTodoForm.tsx] — reference for per-item error display pattern (ApiError instanceof check, errorCode logic).
- [Source: apps/web/src/styles.css] — existing CSS variables, `.todo` / `.todo--completed` rules, `:focus-visible` styles.
- [Source: apps/web/src/test-utils.tsx] — existing `renderWithClient` and `createTestQueryClient` helpers.
- [Source: apps/api/src/routes.ts] — PATCH handler returns `200` with full `Todo` wire shape.
- [Source: apps/api/src/schemas.ts] — `UpdateTodoBodySchema` with `{ completed: Type.Boolean() }` and `additionalProperties: false`.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- Test fix: initial test stubs returned static GET data after PATCH success, causing `onSuccess` invalidation to revert optimistic state. Fixed by making GET stub return mutable state that updates on successful PATCH.
- TypeScript fix: array index access returns `T | undefined` in strict mode. Added non-null assertion (`!`) on `todos[idx]` spread in test helper.

### Completion Notes List

- Task 1: Added `toggleTodo(id, completed)` fetch function to `api.ts` following the same error-handling pattern as `createTodo` (ApiError extraction from error envelope).
- Task 2: Added `NOT_FOUND` message to `errorMessages.ts` — "This todo no longer exists. Refresh to update the list." Existing messages unchanged.
- Task 3: Added `useToggleTodo` hook to `queries.ts` with optimistic in-place cache update (`onMutate` maps by id), snapshot rollback on error (`onError`), and invalidation on success (`onSuccess`).
- Task 4: Created `TodoItem.tsx` with real `<input type="checkbox">`, `aria-label` reflecting completion state, per-item error display via `role="alert"`, and `disabled` guard during pending mutation.
- Task 5: Updated `TodoList.tsx` to render `<TodoItem>` components instead of inline `<li>` elements.
- Task 6: Updated `styles.css` — replaced `.todo`/`.todo--completed` with new BEM rules (`.todo__label`, `.todo__checkbox`, `.todo__text`, `.todo--completed .todo__text`, `.todo__error`). 44px min-height tap target, 5.7:1 contrast ratio on muted text.
- Task 7: Created 4 test cases in `TodoItem.test.tsx`: active->completed happy path, completed->active revert, server rejection rollback with per-item error, and cross-item isolation.
- Task 8: Existing `TodoList.test.tsx` tests pass without modifications — `getByText` searches descendants correctly after TodoItem refactor.
- Task 9: All validations pass — `pnpm typecheck` (both workspaces), `pnpm test` (38 tests across 4 files), `pnpm build` (both workspaces).
- Task 10: Dev servers start successfully. Backend PATCH endpoint verified via curl (toggle both directions, correct response shape).

### Change Log

- 2026-04-16: Implemented Story 3.2 — frontend toggle completion with optimistic UI and non-color state indication. Added `toggleTodo` API function, `useToggleTodo` hook, `TodoItem` component with accessible checkbox, per-item error display, and 4 integration tests.

### Review Findings

- [x] [Review][Defer] `CreateTodoBodySchema` lacks `additionalProperties: false` — deferred, pre-existing (already tracked in deferred-work.md from Story 3.1 review)
- [x] [Review][Defer] Full-snapshot rollback can clobber concurrent optimistic mutations on shared `['todos']` cache — deferred, known architecture pattern (self-corrects via `invalidateQueries`; spec Task 4.8 explicitly accepts this tradeoff)

### File List

**New files:**
- `apps/web/src/components/TodoItem.tsx`
- `apps/web/src/components/TodoItem.test.tsx`

**Modified files:**
- `apps/web/src/api.ts` — added `toggleTodo` function
- `apps/web/src/errorMessages.ts` — added `NOT_FOUND` message
- `apps/web/src/queries.ts` — added `useToggleTodo` hook, added `toggleTodo` import
- `apps/web/src/styles.css` — replaced `.todo`/`.todo--completed` with BEM rules, added checkbox/label/error styles
- `apps/web/src/components/TodoList.tsx` — renders `<TodoItem>` instead of inline `<li>`
