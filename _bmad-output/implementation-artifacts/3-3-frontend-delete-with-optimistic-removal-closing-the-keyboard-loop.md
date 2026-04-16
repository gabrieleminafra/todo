# Story 3.3: Frontend Delete with Optimistic Removal & Closing the Keyboard Loop

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As Alex,
I want a delete affordance on each todo that removes it instantly, isolates any failure to that single row, and completes my full create/toggle/delete journey using only keyboard input,
so that the product is feature-complete and usable without a mouse.

## Acceptance Criteria

1. **Delete happy path — optimistic removal (FR5, FR14, NFR1).** Given the app showing at least one todo, when I click (or focus and press Enter/Space on) that todo's delete button, then within 100 ms the todo is removed from the rendered list (optimistic removal).

2. **Server rejection — rollback + per-item error (FR16, FR18, FR19).** Given the server rejecting the DELETE (e.g., API stopped, or a `NOT_FOUND`), when I delete a todo, then the optimistic removal is reverted — the todo reappears at its original list position (via `onError` restoring the snapshot); an inline, non-blocking error indicator appears on that todo's row (not globally) using `errorMessages.ts` copy; all other todos remain fully interactive (FR18 — now rigorously exercised: create, toggle, and delete can each fail on any single item without poisoning the list).

3. **Full keyboard loop (FR15).** Given a freshly-loaded app, when I use only the keyboard, then I can: Tab to the new-todo input, type text, press Enter to create (Story 2.2) -> Tab to the first todo's checkbox, press Space to toggle (Story 3.2) -> Tab to its delete button, press Enter or Space to delete (this story). Every interactive element shows a visible `:focus-visible` outline during this flow (NFR11, NFR12). At no point is a mouse or touch event required.

4. **Delete button is a real `<button>` (NFR11, NFR14, FR28).** The delete affordance is a real `<button type="button">` (not a `<div onclick>` or a link). It has an accessible name that identifies which todo it deletes (e.g., `aria-label="Delete: buy milk"`). The delete button is always visible and always in the focus order — no hover-only reveal (touch devices and keyboard users must reach it without hover).

5. **Frontend module boundaries.** `useDeleteTodo` lives in `queries.ts` and follows the optimistic pattern: `onMutate` snapshots `['todos']` + removes by id; `onError` rolls back + records per-id failure state; `onSuccess` invalidates `['todos']`. `deleteTodo` fetch function lives in `api.ts` — handles `204 No Content` (empty body on success). `TodoItem.tsx` consumes both `useToggleTodo()` and `useDeleteTodo()` and calls their respective `mutate(...)` methods — it never calls `fetch` directly.

6. **Tap-target size (NFR15).** The delete button's hit area is at least 44x44 CSS pixels on a touch viewport.

7. **Frontend test suite.** `pnpm --filter @todo/web test` passes with new tests covering: (a) delete happy path (optimistic removal + server confirmation); (b) server-rejection rollback with per-item error + original position restored; (c) keyboard-only full-loop test (create -> toggle -> delete with `userEvent.keyboard`).

## Tasks / Subtasks

- [x] **Task 1 — Add `deleteTodo` fetch function to `api.ts`** (AC: #5)
  - [x] 1.1 Add to `apps/web/src/api.ts`:
    ```ts
    export async function deleteTodo(id: string): Promise<void> {
      const res = await fetch(`/api/v1/todos/${id}`, {
        method: 'DELETE',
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
      // 204 No Content — no body to parse
    }
    ```
  - [ ] 1.2 **Critical: `DELETE` returns `204 No Content` with NO BODY.** The function returns `Promise<void>`, not `Promise<Todo>`. Do NOT attempt to parse JSON on a successful 204 response — it will throw. Only parse JSON on error responses (non-ok status).
  - [ ] 1.3 Follow the exact same error-handling pattern as `createTodo` and `toggleTodo` — extract `code` and `message` from error envelope, throw `ApiError`. Network failures propagate naturally.
  - [ ] 1.4 No `Content-Type` header needed for DELETE — there is no request body.

- [ ] **Task 2 — Add `useDeleteTodo` hook to `queries.ts`** (AC: #1, #2, #5)
  - [ ] 2.1 Add `deleteTodo` to the imports from `./api`:
    ```ts
    import { fetchTodos, createTodo, toggleTodo, deleteTodo, type Todo } from './api';
    ```
  - [ ] 2.2 Add the `useDeleteTodo` hook:
    ```ts
    export function useDeleteTodo() {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => deleteTodo(id),
        onMutate: async (id: string) => {
          await queryClient.cancelQueries({ queryKey: ['todos'] });
          const snapshot = queryClient.getQueryData<Todo[]>(['todos']);
          queryClient.setQueryData<Todo[]>(['todos'], (old = []) =>
            old.filter(todo => todo.id !== id),
          );
          return { snapshot };
        },
        onError: (_err, _id, context) => {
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
  - [ ] 2.3 **Key difference from toggle:** `onMutate` uses `filter` to remove the todo by id (not `map` to update in place). The snapshot captures the full list including the deleted todo, so `onError` rollback restores it at its original position.
  - [ ] 2.4 `mutationFn` receives just `id: string` (not an object like toggle), since delete needs no additional data.
  - [ ] 2.5 `onSuccess` invalidates `['todos']` to reconcile with the server. Since the todo is already removed from cache, this is a no-op for visual state but ensures consistency.

- [ ] **Task 3 — Update `TodoItem.tsx` to add delete button** (AC: #1, #2, #3, #4, #5, #6)
  - [ ] 3.1 Update `apps/web/src/components/TodoItem.tsx` to import `useDeleteTodo`:
    ```tsx
    import { useToggleTodo, useDeleteTodo } from '../queries';
    ```
  - [ ] 3.2 Inside the `TodoItem` component, add the delete mutation:
    ```tsx
    const deleteMutation = useDeleteTodo();
    ```
  - [ ] 3.3 Add a pending guard for delete:
    ```tsx
    const isDeletingThis =
      deleteMutation.isPending &&
      deleteMutation.variables === todo.id;
    ```
  - [ ] 3.4 Add error detection for delete (alongside existing toggle error):
    ```tsx
    const deleteErrorForThis =
      deleteMutation.error &&
      deleteMutation.variables === todo.id
        ? deleteMutation.error
        : null;

    const deleteErrorCode = deleteErrorForThis instanceof ApiError
      ? deleteErrorForThis.code
      : deleteErrorForThis ? undefined : null;
    ```
  - [ ] 3.5 **Handle errors from BOTH mutations.** The error display must show errors from either toggle or delete. Combine them:
    ```tsx
    // Show the first available error (toggle or delete) for this item
    const displayErrorCode = errorCode !== null ? errorCode : deleteErrorCode;
    ```
    Then render the error surface using `displayErrorCode` instead of just `errorCode`.
  - [ ] 3.6 Add the delete handler:
    ```tsx
    function handleDelete() {
      deleteMutation.mutate(todo.id);
    }
    ```
  - [ ] 3.7 Add the delete button to the JSX — inside the `<li>`, after the `<label>` and before the error surface. The button goes inside a wrapper `<div>` alongside the label to maintain the row layout:
    ```tsx
    return (
      <li className={todo.completed ? 'todo todo--completed' : 'todo'}>
        <div className="todo__row">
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
          <button
            type="button"
            className="todo__delete"
            onClick={handleDelete}
            disabled={isDeletingThis}
            aria-label={`Delete: ${todo.text}`}
          >
            Delete
          </button>
        </div>
        {displayErrorCode !== null && (
          <p className="todo__error" role="alert">
            {messageForCode(displayErrorCode)}
          </p>
        )}
      </li>
    );
    ```
  - [ ] 3.8 **Accessible name:** The delete button uses `aria-label="Delete: {todo.text}"` so screen readers announce which todo is being deleted. The visible text "Delete" is overridden by the `aria-label` for screen readers.
  - [ ] 3.9 **`type="button"`** prevents form submission (defensive — there's no enclosing form, but it's correct semantics).
  - [ ] 3.10 **`disabled={isDeletingThis}`** prevents rapid double-delete during the DELETE round-trip. The optimistic removal already hides the todo, so this is a race-condition guard.
  - [ ] 3.11 **Important note on dual-mutation errors:** TanStack Query's `useMutation` tracks only the **most recent** mutation's error per hook. So `toggleTodo.error` and `deleteMutation.error` are independent — they can coexist if both the last toggle and last delete targeted the same todo and both failed. The `displayErrorCode` logic shows the first available error. This is acceptable in v1; the user sees the rollback and the error message. If richer multi-error display is needed, it's a future enhancement — do **not** over-engineer.

- [ ] **Task 4 — Add styles for the delete button and row layout** (AC: #4, #6)
  - [ ] 4.1 Add to `apps/web/src/styles.css`:
    ```css
    .todo__row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .todo__delete {
      flex-shrink: 0;
      min-width: 44px;
      min-height: 44px;                /* NFR15 tap target */
      padding: 0.25rem 0.5rem;
      font-size: 0.875rem;
      font-family: inherit;
      color: var(--color-muted);
      background: none;
      border: 1px solid transparent;
      border-radius: 4px;
      cursor: pointer;
    }

    .todo__delete:hover {
      color: var(--color-error);
      border-color: var(--color-error);
    }

    .todo__delete:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    ```
  - [ ] 4.2 **Update `.todo__label`:** The label currently has `flex: 1` behavior implicitly (it fills the available space). After wrapping in `.todo__row`, the label should take up the remaining space. Add `flex: 1; min-width: 0;` to `.todo__label` to prevent it from pushing the delete button off-screen on narrow viewports.
  - [ ] 4.3 **Row layout change:** The current `.todo` uses `flex-direction: column` for label + error stacking. Keep that. Insert `.todo__row` inside as a horizontal flex container for label + delete button. The error message stays outside `.todo__row` at the `.todo` level.
  - [ ] 4.4 **Tap target:** The delete button has `min-width: 44px` and `min-height: 44px` — meets NFR15 (44x44 CSS px).
  - [ ] 4.5 **Always visible:** The delete button is always rendered (not hover-only). On mobile/touch devices, hover-only reveal is not accessible. The button is visually subtle (`color: var(--color-muted)`, transparent border) to avoid visual noise, but turns red on hover for desktop affordance.
  - [ ] 4.6 **Contrast:** Delete button text uses `var(--color-muted)` (#6b6b6b) on white = ~5.7:1, which meets the 3:1 minimum for non-text UI components (NFR13). Full audit in Epic 4.
  - [ ] 4.7 **Update `.todo__error` margin** if needed: the error message is currently aligned past the checkbox (`margin-left: 2.75rem`). After adding the `.todo__row` wrapper, verify the alignment still works. Adjust if needed to keep error text aligned with the todo text.

- [ ] **Task 5 — Write tests for delete behavior** (AC: #7)
  - [ ] 5.1 Add new test cases to the existing `apps/web/src/components/TodoItem.test.tsx` (which already tests toggle). Add a new `describe('TodoItem delete', ...)` block.
  - [ ] 5.2 **Update the `stubFetch` helper** to also handle `DELETE /api/v1/todos/:id` requests. Add a `deleteHandler` parameter or extend the routing:
    ```ts
    function stubFetch(handlers: {
      patch?: (url: string, init: RequestInit) => Response | Promise<Response>;
      delete?: (url: string) => Response | Promise<Response>;
    }) {
      // existing mutable todos state...
      // Route DELETE requests to the delete handler
      if (method === 'DELETE' && url.includes('/api/v1/todos/')) {
        const id = url.split('/').pop()!;
        const response = handlers.delete?.(url) ?? new Response(null, { status: 204 });
        // If DELETE succeeds, remove from mutable state
        if (response instanceof Response && response.status === 204) {
          const idx = todos.findIndex(t => t.id === id);
          if (idx !== -1) todos.splice(idx, 1);
        }
        return Promise.resolve(response);
      }
    }
    ```
    **Note:** The refactor must preserve all existing toggle tests. The existing `stubFetch` takes a single `patchHandler` function — refactor to accept an object with both `patch` and `delete` handlers.
  - [ ] 5.3 **Test cases:**

    **(a) Delete happy path — optimistic removal + server confirmation:**
    Stub DELETE to return `204 No Content` (empty response). Render `TodoList`. Wait for list. Find "buy milk" in the DOM. Click its delete button. Assert: "buy milk" is removed from the list. Assert: "call plumber" remains in the list.

    **(b) Server rejection — rollback + per-item error + original position:**
    Stub DELETE to return `500` with error envelope. Render `TodoList`. Click delete on "buy milk". Assert: "buy milk" reappears in the list (rollback). Assert: error message appears with `role="alert"`. Assert: "call plumber" is unaffected.

    **(c) Keyboard-only full loop — create -> toggle -> delete:**
    Stub GET to return empty list initially, then populated after POST. Stub POST to succeed. Stub PATCH to succeed. Stub DELETE to return 204. Tab to the input (or it auto-focuses). Type "test todo". Press Enter (creates). Tab to the checkbox. Press Space (toggles). Tab to delete button. Press Enter (deletes). Assert: the todo is removed from the list.

  - [ ] 5.4 **Fetch stub for DELETE 204:** The successful DELETE response must be `new Response(null, { status: 204 })` — NOT `jsonResponse({}, { status: 204 })`. A 204 has no body; attempting to create a JSON response would confuse the test.
  - [ ] 5.5 **Keyboard loop test note:** The keyboard test exercises the full integration path. It may be more complex due to needing all four stubs (GET, POST, PATCH, DELETE). Keep it focused — verify the loop works, not every edge case (those are covered by other tests).
  - [ ] 5.6 Run `pnpm --filter @todo/web test` — all existing tests (toggle tests + form tests + list tests) plus new delete tests must pass.

- [ ] **Task 6 — Update existing toggle tests if needed** (AC: #7)
  - [ ] 6.1 The `stubFetch` refactor in Task 5 changes the function signature. Update all existing toggle test calls to use the new signature. For example, if the old call was `stubFetch((url, init) => ...)`, the new call should be `stubFetch({ patch: (url, init) => ... })`.
  - [ ] 6.2 The existing `TodoItem.test.tsx` toggle tests should still pass because the `TodoItem` component now renders both checkbox and delete button — the checkbox interactions are unchanged.
  - [ ] 6.3 Verify that existing toggle tests don't break due to the new delete button being in the DOM (e.g., if tests assert on the exact number of buttons or elements).

- [ ] **Task 7 — Typecheck + test + build** (AC: #7)
  - [ ] 7.1 `pnpm --filter @todo/web typecheck` exits 0.
  - [ ] 7.2 `pnpm --filter @todo/web test` runs all tests, all pass.
  - [ ] 7.3 `pnpm --filter @todo/web build` emits `apps/web/dist/` with no errors.
  - [ ] 7.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).

- [ ] **Task 8 — Manual smoke test** (AC: #1, #2, #3, #4, #6)
  - [ ] 8.1 `pnpm dev` from repo root. Both servers start.
  - [ ] 8.2 Open `http://localhost:5173`. Create a couple of todos if needed.
  - [ ] 8.3 Click the "Delete" button on a todo. It should disappear from the list within 100 ms.
  - [ ] 8.4 Refresh the page. The deleted todo should not reappear (persisted on server).
  - [ ] 8.5 Stop the API server. Click "Delete" on a todo. The todo should flash-disappear then reappear (rollback). An inline error message appears on that todo's row.
  - [ ] 8.6 Restart the API. Verify other todos are still interactive — toggling and deleting them works normally.
  - [ ] 8.7 **Full keyboard loop:** Tab to the input (or it auto-focuses). Type "keyboard test". Press Enter — todo appears in the list. Tab to its checkbox. Press Space — todo toggles to completed (strikethrough). Tab to its delete button. Press Enter — todo disappears. Every element shows `:focus-visible` outline when focused.
  - [ ] 8.8 Check on a narrow viewport (360px via DevTools) — delete buttons are visible and tappable (not clipped or hidden), layout doesn't break, hit areas are sufficient.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Frontend state boundary (architecture.md SS Frontend state boundary):** `queries.ts` is the **only** module that imports `useQueryClient`, `useQuery`, `useMutation`, or TanStack Query APIs. `TodoItem.tsx` consumes the `useDeleteTodo` hook — it never imports TanStack Query directly.
- **Fetch boundary (architecture.md SS Architectural Boundaries):** `api.ts` is the **only** module that calls `fetch`. The new `deleteTodo` function must live here. `TodoItem.tsx` never calls `fetch` directly.
- **Optimistic UI pattern (architecture.md SS Communication Patterns):** Mutations use `onMutate` -> snapshot + optimistic update; `onError` -> rollback + surface error; `onSuccess` -> invalidate `['todos']`. The delete mutation uses `filter` to remove the todo (not `map` to update in place as toggle does).
- **Error display pattern (architecture.md SS Process Patterns -- Error handling frontend):** Mutation errors are surfaced inline, **per-item** (on the specific `TodoItem` row), via TanStack Query's error state — never via a global toast/snackbar. The client never renders the server's raw error `message` verbatim (FR19) — use `errorMessages.ts` to map `code` -> user-facing copy.
- **Wire format (architecture.md SS Format Patterns):** `DELETE /api/v1/todos/:id` returns `204 No Content` with **no body**. Do NOT parse JSON from a 204 response. Errors return the standard `{ "error": { "code": "...", "message": "..." } }` envelope with appropriate status codes.
- **Semantic HTML (architecture.md SS Frontend Architecture):** Delete affordance is a real `<button type="button">`, not a styled div or link. Natively focusable, Enter/Space activates — no custom keyboard handler needed.
- **Flat project structure (architecture.md SS Structure Patterns):** No new files except test additions. All changes to existing files in `apps/web/src/` and `apps/web/src/components/`.
- **NFR19 (no speculative scaffolding):** This story completes Epic 3's frontend surface. Do **not** add any Epic 4 scaffolding (responsive breakpoint handling, axe-core tests, Dockerfile, etc.).

### Previous Story Intelligence (Stories 3.1 and 3.2 learnings)

- **`ApiError` class in `api.ts`:** Established in Story 1.3. Has `status: number` and `code: string` properties. The `deleteTodo` fetch function should throw `ApiError` on non-OK responses (same pattern as `createTodo` and `toggleTodo`). For network failures where `fetch` itself throws, the error will be a plain `TypeError` — `messageForCode(undefined)` returns the network fallback.
- **`useToggleTodo` optimistic pattern in `queries.ts`:** Story 3.2 established the toggle-specific `onMutate` pattern (map in place by id). `useDeleteTodo` differs: it uses `filter` to remove the todo entirely. The snapshot approach is identical — `onError` restores the full list snapshot.
- **Per-item error display in `TodoItem.tsx`:** Story 3.2 established the pattern of checking `toggleTodo.variables?.id === todo.id` to display errors for the specific todo. For delete, the pattern is similar but checks `deleteMutation.variables === todo.id` (note: `variables` is just a string for delete, not an object).
- **Dual mutation error handling:** `TodoItem` now manages two independent mutations (toggle and delete). Each `useMutation` hook tracks its own `error` and `variables` independently. The component should display errors from either mutation — whichever is non-null for this todo's id. Use a combined `displayErrorCode` that checks toggle error first, then delete error.
- **`errorMessages.ts` already has `NOT_FOUND`:** Story 3.2 added `NOT_FOUND` -> "This todo no longer exists. Refresh to update the list." This covers the delete-not-found scenario too — no changes needed to `errorMessages.ts`.
- **`test-utils.tsx` pattern:** `renderWithClient` and `createTestQueryClient` with `retry: false` and `gcTime: 0`. Reuse for delete tests.
- **Fetch stubbing pattern in `TodoItem.test.tsx`:** Story 3.2 created a `stubFetch` function that takes a `patchHandler` and manages mutable `todos` state. This needs to be extended to also route DELETE requests. The refactor should be backward-compatible with existing toggle tests.
- **`isPending` guard pattern:** Story 3.2 added `disabled={isMutatingThis}` on the checkbox during PATCH. Apply the same pattern to the delete button with `disabled={isDeletingThis}`.
- **Backend DELETE already implemented (Story 3.1):** `DELETE /api/v1/todos/:id` returns `204 No Content` on success, `404 NOT_FOUND` if the todo doesn't exist. No backend changes needed for this story.
- **`removeAdditional: false` in Fastify config (Story 3.1):** Only relevant for PATCH body validation, not DELETE (which has no body).
- **TypeScript `erasableSyntaxOnly` constraint:** The workspace tsconfig has `erasableSyntaxOnly: true`. No new classes needed for this story.
- **CSS BEM pattern from Story 3.2:** `.todo__label`, `.todo__checkbox`, `.todo__text`, `.todo--completed .todo__text`, `.todo__error`. New CSS follows the same BEM convention: `.todo__row`, `.todo__delete`.
- **Commit style:** `feat(web): <imperative summary>`. Recommended: `feat(web): add delete with optimistic removal and full keyboard loop`.

### Git Intelligence

Five commits on `main`:
- `392780a` feat: initial commit — planning artifacts only.
- `4f4d658` feat: bootstrap pnpm monorepo — Story 1.1.
- `378f253` feat(api): add todos table, GET endpoint — Story 1.2.
- `4734f60` feat(web): list rendering — Story 1.3.
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs — Story 2.1.

Working tree has uncommitted changes from Stories 2.2 (frontend), 3.1 (backend), and 3.2 (frontend). Story 3.3 modifies frontend files only. Files that Story 3.3 touches that also have uncommitted changes:
- `apps/web/src/api.ts` — Stories 2.2 and 3.2 added `createTodo` and `toggleTodo`; Story 3.3 adds `deleteTodo` (no conflict — appending)
- `apps/web/src/queries.ts` — Stories 2.2 and 3.2 added `useCreateTodo` and `useToggleTodo`; Story 3.3 adds `useDeleteTodo` (no conflict — appending)
- `apps/web/src/styles.css` — Stories 2.2 and 3.2 added form and checkbox styles; Story 3.3 adds row and delete button styles (additions only, no conflicts)
- `apps/web/src/components/TodoItem.tsx` — Story 3.2 created it; Story 3.3 adds delete button and dual-error handling (modifies existing component)
- `apps/web/src/components/TodoItem.test.tsx` — Story 3.2 created it; Story 3.3 adds delete tests and refactors `stubFetch` (modifies existing test file)

Files NOT modified by this story: `errorMessages.ts` (already has `NOT_FOUND`), `TodoList.tsx` (unchanged), `NewTodoForm.tsx` (unchanged), `App.tsx` (unchanged), `main.tsx` (unchanged).

No backend changes. `apps/api/src/routes.ts` already has the DELETE endpoint from Story 3.1.

### Technical requirements specific to this story

| Concern | Requirement | Source |
|---|---|---|
| Delete response | `DELETE /api/v1/todos/:id` -> `204 No Content` (empty body) | Architecture SS Format Patterns, Story 3.1 |
| Error response | Non-204 -> error envelope `{ error: { code, message } }` | Architecture SS Format Patterns |
| Optimistic delete | `onMutate` filters todo out of cache by `id` | Architecture SS Communication Patterns |
| Per-item error | Error indicator on the specific todo row, not at list level | FR16, FR18 |
| Real button | `<button type="button">`, not div or link | Architecture SS Frontend Architecture |
| Accessible name | `aria-label="Delete: {todo.text}"` on delete button | NFR14, FR28 |
| Always visible | Delete button not hidden behind hover — touch and keyboard users need it | PRD SS Responsive & Touch Posture |
| Tap target | Delete button hit area >= 44x44 CSS px | NFR15 |
| Keyboard loop | Tab: input -> checkbox -> delete button -> next todo's checkbox -> ... | FR15, NFR11 |
| Focus visible | `:focus-visible` outline on delete button | NFR12 |
| Module boundary | `api.ts` -> fetch, `queries.ts` -> hooks, `TodoItem.tsx` -> UI | Architecture |

### Library / framework requirements (Story 3.3 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@tanstack/react-query` | apps/web dep | already installed | `useMutation` for `useDeleteTodo` |
| `react` | apps/web dep | already installed | Component updates, event handling |

**No new dependencies.** Everything needed is already in `apps/web/package.json`.

### Testing requirements

- **Framework:** Vitest + React Testing Library with `renderWithClient` helper from `test-utils.tsx`.
- **Location:** Add to existing `apps/web/src/components/TodoItem.test.tsx` (co-located with the component).
- **Coverage target:** None enforced. ~3-4 new test cases covering delete happy path, server-rejection rollback, and keyboard full-loop.
- **No mocks of TanStack Query.** Stub `fetch` at the global level and let the real TanStack Query hooks run through the full integration path.
- **Test via `TodoList`:** Render the full `TodoList` component in tests (not `TodoItem` in isolation) because `TodoItem` depends on the `['todos']` cache being populated.
- **Fetch stub refactoring:** The existing `stubFetch` function needs to be extended to handle DELETE requests. Refactor to accept handlers for both PATCH and DELETE. The `stubFetch` currently takes a single `patchHandler` — change to an object `{ patch, delete }` and update all existing calls. The mutable `todos` state should also handle DELETE (splice by id on successful 204).
- **DELETE stub response:** Use `new Response(null, { status: 204 })` for successful delete — NOT a JSON response. A 204 has no body.
- **Assertion patterns:** Use `queryByText('buy milk')` (not `getByText`) to assert absence after deletion. Use `findByText` when waiting for async operations.
- **Keyboard loop test:** Use `userEvent.setup()` with `userEvent.tab()` and `userEvent.keyboard('{Enter}')` / `userEvent.keyboard('{ }')` (Space). This test needs all four HTTP methods stubbed (GET, POST, PATCH, DELETE). Keep stubs simple — focus on the loop, not edge cases.

### File-structure requirements (end-state of this story)

```
apps/web/src/
├── api.ts                      # MODIFIED: +deleteTodo function
├── App.tsx                     # UNCHANGED
├── errorMessages.ts            # UNCHANGED (NOT_FOUND already present from 3.2)
├── main.tsx                    # UNCHANGED
├── queries.ts                  # MODIFIED: +useDeleteTodo hook, +deleteTodo import
├── styles.css                  # MODIFIED: +.todo__row, +.todo__delete, +.todo__delete:hover,
│                               #           +.todo__delete:disabled, updated .todo__label flex
├── test-setup.ts               # UNCHANGED
├── test-utils.tsx              # UNCHANGED
├── vite-env.d.ts               # UNCHANGED
└── components/
    ├── NewTodoForm.tsx          # UNCHANGED
    ├── NewTodoForm.test.tsx     # UNCHANGED
    ├── TodoItem.tsx             # MODIFIED: +delete button, +useDeleteTodo, +dual-error handling,
    │                           #           +todo__row wrapper div
    ├── TodoItem.test.tsx        # MODIFIED: +delete tests (~3-4 cases), refactored stubFetch,
    │                           #           updated existing toggle test calls
    ├── TodoList.tsx             # UNCHANGED
    └── TodoList.test.tsx        # UNCHANGED
```

**No new files.** All changes are modifications to existing files.
**Modified files:** `api.ts`, `queries.ts`, `styles.css`, `components/TodoItem.tsx`, `components/TodoItem.test.tsx`.
**No files deleted.**

### Project Structure Notes

- **No drift detected** between architecture.md and the current codebase state for `apps/web/src/`.
- **`TodoItem.tsx` already exists** from Story 3.2 at `apps/web/src/components/TodoItem.tsx`. It currently renders checkbox + text + per-item toggle error. This story adds the delete button and dual-error handling.
- **`useDeleteTodo` does NOT exist yet.** It must be created in this story in `queries.ts`.
- **`deleteTodo` fetch function does NOT exist yet.** It must be created in `api.ts`.
- **`errorMessages.ts` already has `NOT_FOUND`** from Story 3.2. No changes needed — the same "This todo no longer exists. Refresh to update the list." message applies to delete failures too.
- **CSS `.todo__row` is new.** The current `TodoItem` renders `<label>` directly inside `<li>`. After this story, a `<div class="todo__row">` wraps the label and delete button in a horizontal flex row. The error message stays outside the row.
- **Delete button always visible.** Architecture.md SS Frontend Architecture specifies "hand-rolled semantic HTML" and PRD SS Responsive & Touch Posture requires touch-accessible equivalents for hover-only affordances. The delete button must be always visible and always in the tab order — not hover-revealed.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — React 19, TanStack Query, plain CSS, semantic HTML, `queries.ts` as sole TanStack Query consumer, `api.ts` as sole fetch consumer, hand-rolled semantic `<button>` for delete.
- [Source: _bmad-output/planning-artifacts/architecture.md#Communication-Patterns] — optimistic UI pattern (`onMutate`/`onError`/`onSuccess`), `['todos']` query key, per-mutation hooks exported from `queries.ts`, delete uses `filter` to remove.
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — frontend error handling: inline per-item errors via TanStack Query's error state, never global toast; client never renders raw server `message`.
- [Source: _bmad-output/planning-artifacts/architecture.md#Format-Patterns] — `DELETE /api/v1/todos/:id` returns `204 No Content` with no body. Error responses use `{ error: { code, message } }` envelope.
- [Source: _bmad-output/planning-artifacts/architecture.md#Accessibility-execution] — visible `:focus-visible` styles, 44x44 CSS px tap targets, keyboard operability (Tab/Enter/Space).
- [Source: _bmad-output/planning-artifacts/architecture.md#Architectural-Boundaries] — `api.ts` is the only module calling `fetch`; `queries.ts` is the only module importing TanStack Query APIs.
- [Source: _bmad-output/planning-artifacts/architecture.md#Project-Structure] — flat `components/` folder, `TodoItem.tsx` in `components/`.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-3.3] — all acceptance criteria, optimistic delete pattern, keyboard loop, per-item error, delete button requirements, tap targets, test requirements.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR5 (delete), FR14 (instant feedback), FR15 (keyboard loop), FR16 (inline error), FR18 (per-item isolation), FR19 (no raw errors), NFR1 (<100ms), NFR11-15 (accessibility).
- [Source: _bmad-output/implementation-artifacts/3-2-frontend-toggle-completion-with-optimistic-ui-non-color-state-indication.md] — previous story learnings (TodoItem component structure, per-item error pattern, CSS BEM conventions, stubFetch test pattern, isPending guard, dual-mutation considerations).
- [Source: _bmad-output/implementation-artifacts/3-1-backend-patch-and-delete-endpoints-with-not-found-handling.md] — backend DELETE endpoint contract (204, NOT_FOUND), removeAdditional config.
- [Source: apps/web/src/api.ts] — existing `Todo` type, `ApiError` class, `fetchTodos`, `createTodo`, `toggleTodo` functions.
- [Source: apps/web/src/queries.ts] — existing `useTodos`, `useCreateTodo`, `useToggleTodo` hooks.
- [Source: apps/web/src/errorMessages.ts] — existing `messageForCode` with `VALIDATION_ERROR`, `INTERNAL_ERROR`, and `NOT_FOUND` mappings.
- [Source: apps/web/src/components/TodoItem.tsx] — current component with checkbox toggle + per-item toggle error (to be extended with delete button).
- [Source: apps/web/src/components/TodoItem.test.tsx] — current toggle tests with `stubFetch` helper (to be extended with delete tests).
- [Source: apps/web/src/components/TodoList.tsx] — renders `<TodoItem>` components, passes `todo` prop.
- [Source: apps/web/src/components/NewTodoForm.tsx] — reference for error display pattern, form submission.
- [Source: apps/web/src/styles.css] — existing CSS variables, `.todo` / `.todo__label` / `.todo__checkbox` / `.todo__text` / `.todo--completed .todo__text` / `.todo__error` rules, `:focus-visible` styles.
- [Source: apps/web/src/test-utils.tsx] — existing `renderWithClient` and `createTestQueryClient` helpers.
- [Source: apps/api/src/routes.ts] — DELETE handler returns `204` with empty body; `404 NOT_FOUND` for unknown id.

### Review Findings

- [x] [Review][Decision] Hardcoded `#e5e5e5` border replaces CSS variable `var(--color-muted)` — reverted to `var(--color-muted)` [apps/web/src/styles.css:31]
- [x] [Review][Patch] Long unbroken text overflows todo row layout — fixed: added `overflow-wrap: anywhere` to `.todo__text` [apps/web/src/styles.css:61]
- [x] [Review][Defer] TOCTOU in `updateTodoCompletionWire` — UPDATE then SELECT without transaction; benign with synchronous better-sqlite3 [apps/api/src/db.ts:82] — deferred, pre-existing (Story 3.1)
- [x] [Review][Defer] Toggle/delete on optimistically-created todo sends `optimistic-*` id to server, gets 404 — deferred, pre-existing (Story 2.2 optimistic pattern)
- [x] [Review][Defer] Rapid double-submit of NewTodoForm can bypass `isPending` stale-closure guard — deferred, pre-existing (Story 2.2)
- [x] [Review][Defer] `api.ts` has 3 identical error-handling blocks extractable to a shared helper — deferred, pre-existing (Stories 2.2/3.2)

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
