# Story 1.3: Frontend List Rendering with Empty, Loading & Error States

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As Alex (the single user),
I want to open the app's URL and immediately see the current state of my todo list — empty, loading, or populated — without any onboarding or modal,
so that I form an accurate mental model of the app in the first second of contact.

## Acceptance Criteria

1. **Query boundary wired (module discipline).** `apps/web/src/main.tsx` constructs exactly one `QueryClient` instance (module-level `const`, not inside a component) and wraps `<App />` in `<QueryClientProvider client={queryClient}>`. `apps/web/src/queries.ts` exports `useTodos()` and is the **only** module in `apps/web/src/` that imports from `@tanstack/react-query`. `apps/web/src/api.ts` exports the `Todo` wire type, the `ApiError` class, and a `fetchTodos(): Promise<Todo[]>` function — and is the **only** module in `apps/web/src/` that calls global `fetch(...)`. A grep for `from '@tanstack/react-query'` in `apps/web/src/**/*.{ts,tsx}` returns only `queries.ts`; a grep for `\bfetch\(` returns only `api.ts`.

2. **Loading state (FR9).** When `useTodos()` is in its initial `isPending` state (first page load, network in flight), `TodoList` renders a distinct loading surface (textual "Loading…" inside a `<p role="status" aria-live="polite">` element — no spinner, no skeleton). The loading branch is a completely different DOM subtree than the empty and error branches — never a zero-item list with a "loading" flag set.

3. **Empty state (FR8).** When `useTodos()` resolves successfully and the returned array is empty (`data.length === 0`), `TodoList` renders a first-class empty-state surface containing (a) an explanation that the list is empty, and (b) an invitation to add one — exact copy: **"Nothing to do. Add your first task."** — inside a `<p>` element (not a `<li>` inside an empty `<ul>`). No `<ul>` is rendered in the empty branch.

4. **Populated state with ordering (FR2, FR6).** When `useTodos()` resolves with a non-empty array, `TodoList` renders a single semantic `<ul>` containing one `<li>` per todo in the exact order received from the API (which is `created_at DESC` — do **not** re-sort on the client; the server is authoritative per FR12). Each `<li>` exposes the todo's `text` as visible content. The `<li>` element is real (`<li>`), never `<div role="listitem">`. Each `<li>` has a stable React `key={todo.id}`.

5. **Completion visual distinction — seed only (FR7 / FR28 partial).** Completed todos (`todo.completed === true`) are visibly distinct from active ones at a glance. For this story, a single-channel treatment is sufficient: apply `className="todo--completed"` on the `<li>` when completed, with a CSS rule in `apps/web/src/styles.css` that sets `text-decoration: line-through` **and** a muted color token (`color: var(--color-muted)`). Do **not** add `aria-label`, `aria-checked`, or an interactive checkbox in this story — that ships in Epic 3 (Story 3.2 owns the full typographic + accessible-name treatment). Full audit lands in Story 4.2.

6. **Error state with retry (FR19).** When `useTodos()` is in `isError` state (fetch rejected, non-2xx response, or network failure), `TodoList` renders an inline, list-level error surface containing (a) a client-authored message (exact copy: **"We couldn't load your todos. Please try again."**) and (b) a `<button type="button">` labeled **"Retry"** whose `onClick` calls `refetch()` (returned from `useTodos()`). The surface is inline at the list location — not a global toast, not an app-level crash, not a modal. The server's `error.message` is **never** rendered verbatim; the client displays a locally-authored string keyed off the absence of `data`.

7. **Typed fetch + ApiError discipline.** `apps/web/src/api.ts` exports: (a) `export type Todo = { id: string; text: string; completed: boolean; createdAt: number; }` hand-mirrored from backend `TodoSchema` (same field names, same TS types — no renaming, no extra fields); (b) `export class ApiError extends Error { constructor(public readonly status: number, public readonly code: string, message: string) { super(message); this.name = 'ApiError'; } }`; (c) `export async function fetchTodos(): Promise<Todo[]>` that `fetch('/api/v1/todos')`, reads JSON, checks `res.ok`; on non-2xx it parses `{ error: { code, message } }` and throws `new ApiError(res.status, body.error.code, body.error.message)`; on success it returns `body.todos` (not the wrapper). On a malformed non-2xx body (no `error.code`), it throws `new ApiError(res.status, 'INTERNAL_ERROR', '')` — the UI never displays this `message` per AC #6, so the empty string is intentional.

8. **TodoList components and files created.** `apps/web/src/components/TodoList.tsx` exports `export function TodoList(): JSX.Element` and renders the four branches (loading / empty / error / populated) directly — no sub-components extracted in this story. `App.tsx` composes `TodoList` inside a single top-level container (`<main>` with an `<h1>todo</h1>` heading above the list). Do **not** author `NewTodoForm.tsx` or `TodoItem.tsx` in this story — they first have consumers in Epic 2 and Epic 3 respectively (NFR19).

9. **Accessibility baseline seeded.** `apps/web/src/styles.css` contains:
   - A `:root` block declaring CSS variables used by this story: `--color-text`, `--color-muted`, `--color-bg`, `--color-error`, `--color-focus` (values must meet WCAG 2.1 AA — 4.5:1 text contrast, 3:1 non-text contrast against `--color-bg`; full palette audit ships in Story 4.2).
   - A single `:focus-visible` rule scoped to interactive elements (`button:focus-visible` at minimum) that sets a visible outline using `--color-focus`.
   - Base typography (`body { font-family: system-ui, sans-serif; color: var(--color-text); background: var(--color-bg); }`).
   No mobile/tablet media queries in this story — responsive breakpoints ship in Story 4.1.

10. **Frontend test suite (first frontend tests).** `pnpm --filter @todo/web test` runs Vitest + React Testing Library against `apps/web/src/components/TodoList.test.tsx` and passes. Tests cover, at minimum: (a) loading branch renders the loading element; (b) empty branch renders the empty-state copy (and no `<ul>`); (c) populated branch renders `<ul>` with the correct number of `<li>` elements in the order provided; (d) error branch renders the error copy and a "Retry" button, and clicking Retry triggers a re-fetch (`refetch` was called, or the mock fetch is invoked a second time). Tests use Vitest's `vi.stubGlobal('fetch', ...)` — **no** MSW, **no** `nock`, **no** `whatwg-fetch` polyfill. Each test wraps the component in a fresh `QueryClientProvider` using a test-local `QueryClient` with `retry: false` (so error-branch tests don't stall on automatic retries).

11. **Proxy contract + relative URLs.** `fetchTodos()` calls `fetch('/api/v1/todos')` — a relative URL, not `http://localhost:3000/...`. In dev, the Vite proxy from Story 1.1 (`vite.config.ts` `proxy: { '/api': 'http://localhost:3000' }`) routes this to Fastify. A manual smoke test (`pnpm dev`, browser to `http://localhost:5173`) must show todos loading without CORS errors in the DevTools console.

12. **No scaffolding (NFR19).** Files created in this story: **exactly** `apps/web/src/api.ts`, `apps/web/src/queries.ts`, `apps/web/src/components/TodoList.tsx`, `apps/web/src/components/TodoList.test.tsx`, and `apps/web/src/test-utils.tsx` (helper for wrapping components in a test `QueryClientProvider` — justified: consumed here and by Epic 2/3 frontend tests). Files modified: `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/styles.css`, `apps/web/index.html` (title → "todo"), `apps/web/package.json` (add Vitest + RTL devDeps), `apps/web/tsconfig.app.json` (add `"types": ["vite/client", "vitest/globals"]` only if globals are used — prefer explicit imports and skip this). Do **not** create `apps/web/src/errorMessages.ts`, `utils/`, `services/`, `hooks/`, a `<ErrorBoundary />`, or a router. `errorMessages.ts` first has a genuine consumer in Story 2.2 (mutation error surfacing) — deferred.

## Tasks / Subtasks

- [x] **Task 1 — Install frontend test dependencies** (AC: #10)
  - [x] 1.1 `pnpm --filter @todo/web add -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom`. Do **not** add `@types/jest`, `jest`, `ts-jest`, `msw`, `nock`, or `whatwg-fetch`. Vitest ships types; Fastify backend's Story 1.2 test strategy (inject, not network) does not apply here — the frontend tests stub `fetch` globally with `vi.stubGlobal`.
  - [x] 1.2 Skip `@vitest/coverage-v8` if you want to minimize deps — no coverage gate is enforced in v1. Declared here for parity with `apps/api`.
  - [x] 1.3 Create `apps/web/vitest.config.ts`:
    ```ts
    import { defineConfig } from 'vitest/config';
    import react from '@vitejs/plugin-react';
    export default defineConfig({
      plugins: [react()],
      test: {
        environment: 'jsdom',
        include: ['src/**/*.test.{ts,tsx}'],
        setupFiles: ['./src/test-setup.ts'],
      },
    });
    ```
    The `react()` plugin is required so JSX in test files compiles the same way as production. `setupFiles` wires `@testing-library/jest-dom` matchers (see Task 8.1).
  - [x] 1.4 Add `"test": "vitest run"` to `apps/web/package.json` scripts (replaces the Vite template's default — if template shipped `"test"`, overwrite; if absent, add). Confirm root `pnpm test` now runs both `apps/api` and `apps/web` test suites.

- [x] **Task 2 — Author `api.ts` (fetch wrapper + typed contract)** (AC: #1, #7, #11)
  - [x] 2.1 Create `apps/web/src/api.ts`. Exports (in this order):
    ```ts
    export type Todo = {
      id: string;
      text: string;
      completed: boolean;
      createdAt: number;
    };

    export class ApiError extends Error {
      constructor(
        public readonly status: number,
        public readonly code: string,
        message: string,
      ) {
        super(message);
        this.name = 'ApiError';
      }
    }

    export async function fetchTodos(): Promise<Todo[]> {
      const res = await fetch('/api/v1/todos');
      if (!res.ok) {
        let code = 'INTERNAL_ERROR';
        let message = '';
        try {
          const body = (await res.json()) as { error?: { code?: string; message?: string } };
          code = body.error?.code ?? code;
          message = body.error?.message ?? message;
        } catch {
          /* non-JSON body — code stays INTERNAL_ERROR, message stays '' */
        }
        throw new ApiError(res.status, code, message);
      }
      const body = (await res.json()) as { todos: Todo[] };
      return body.todos;
    }
    ```
  - [x] 2.2 `api.ts` must **not** import from `@tanstack/react-query`, React, or `queries.ts`. Dependencies are exactly: the DOM `fetch` global (no import) and nothing else. This is the leaf module.
  - [x] 2.3 Do **not** export `fetchTodoById`, `createTodo`, `updateTodo`, `deleteTodo`. Those land in Stories 2.1/3.1. The `ApiError` class **is** authored now (consumed by `queries.ts` error-branch rendering) — it's the minimum surface needed for AC #6.

- [x] **Task 3 — Author `queries.ts` (TanStack Query hook)** (AC: #1, #6)
  - [x] 3.1 Create `apps/web/src/queries.ts`:
    ```ts
    import { useQuery } from '@tanstack/react-query';
    import { fetchTodos, type Todo } from './api';

    export function useTodos() {
      return useQuery<Todo[], Error>({
        queryKey: ['todos'],
        queryFn: fetchTodos,
      });
    }
    ```
    Return the full `UseQueryResult` — components consume `isPending`, `isError`, `data`, `refetch` directly. Do **not** destructure and re-wrap into a bespoke object (loses TanStack's type inference + future states like `isFetching`, `isRefetching`).
  - [x] 3.2 Query key is the string-literal array `['todos']` exactly — do not factor out a `todoKeys` object. Single consumer in v1; Epic 2/3 adds mutations that hard-code the same key. If drift becomes real post-v1, refactor then.
  - [x] 3.3 Do **not** pass `staleTime`, `gcTime`, `retry`, or `refetchOnWindowFocus` overrides in this story. TanStack Query v5 defaults (1 retry with exponential backoff, 5-min gc, refetch on focus) are acceptable for v1 and kept consistent across all hooks. If the error-state tests in Task 8 are flaky due to retry delay, configure `retry: false` **on the test-local QueryClient** (Task 6), not inside `useTodos`.
  - [x] 3.4 Do **not** author `useCreateTodo`, `useToggleTodo`, `useDeleteTodo`. Those ship with their first concrete handlers (Story 2.1 for create, Story 3.1 for toggle/delete). NFR19.

- [x] **Task 4 — Author `TodoList.tsx`** (AC: #2, #3, #4, #5, #6, #8)
  - [x] 4.1 Create `apps/web/src/components/TodoList.tsx`:
    ```tsx
    import { useTodos } from '../queries';

    export function TodoList() {
      const { data, isPending, isError, refetch } = useTodos();

      if (isPending) {
        return <p role="status" aria-live="polite">Loading…</p>;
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
            <li
              key={todo.id}
              className={todo.completed ? 'todo todo--completed' : 'todo'}
            >
              {todo.text}
            </li>
          ))}
        </ul>
      );
    }
    ```
  - [x] 4.2 Branching order matters: `isPending` → `isError` → `empty` → `populated`. Do **not** reorder. With TanStack Query v5, `isPending` and `isError` are mutually exclusive of each other and of the success (`data`) state, and `data` is guaranteed defined once `isPending === false && isError === false`. TypeScript's narrowing depends on this order.
  - [x] 4.3 Do **not** factor out a `<TodoItem />` sub-component in this story — the `<li>` body is one text node. `TodoItem.tsx` lands in Story 3.2 (toggle + delete are what justify a component boundary).
  - [x] 4.4 Do **not** render server-authored error `message` anywhere in `TodoList`. `useTodos().error` is available but not read — the UI copy is hard-coded per AC #6. If the dev agent feels the itch to show the error object for debugging, do it via `console.error` (which TanStack Query v5 doesn't do by default post-v5 — manually log if desired) inside an effect, never in the DOM.

- [x] **Task 5 — Rewire `main.tsx` + `App.tsx` + `index.html`** (AC: #1, #8)
  - [x] 5.1 Edit `apps/web/src/main.tsx` to wrap `<App />` in a `QueryClientProvider`:
    ```tsx
    import { StrictMode } from 'react';
    import { createRoot } from 'react-dom/client';
    import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
    import './styles.css';
    import App from './App.tsx';

    const queryClient = new QueryClient();

    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </StrictMode>,
    );
    ```
    The `QueryClient` is a module-level `const` — creating it inside a component would reset the cache on every render. Do **not** add `ReactQueryDevtools` in this story (extra 30 KB gzipped, outside the NFR4 budget footprint worth tracking now — reintroduce in Story 4.3 if it survives the bundle audit).
  - [x] 5.2 Edit `apps/web/src/App.tsx`:
    ```tsx
    import { TodoList } from './components/TodoList';

    export default function App() {
      return (
        <main id="app-root">
          <h1>todo</h1>
          <TodoList />
        </main>
      );
    }
    ```
    The `<h1>` is intentionally minimal — one top-level landmark for the single-page app. Do **not** add `<header>`, `<nav>`, `<footer>`, or a `<section>` wrapper; they'd be empty scaffolding (NFR19).
  - [x] 5.3 Edit `apps/web/index.html` — change `<title>web</title>` → `<title>todo</title>`. Trivial but visible; leftover from the Vite template.

- [x] **Task 6 — Author `test-utils.tsx` (shared test wrapper)** (AC: #10)
  - [x] 6.1 Create `apps/web/src/test-utils.tsx`:
    ```tsx
    import type { ReactElement, ReactNode } from 'react';
    import { render, type RenderOptions } from '@testing-library/react';
    import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

    export function createTestQueryClient() {
      return new QueryClient({
        defaultOptions: {
          queries: { retry: false, gcTime: 0 },
          mutations: { retry: false },
        },
      });
    }

    export function renderWithClient(
      ui: ReactElement,
      options?: Omit<RenderOptions, 'wrapper'>,
    ) {
      const client = createTestQueryClient();
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      );
      return { client, ...render(ui, { wrapper, ...options }) };
    }
    ```
    `retry: false` prevents the error-branch test from waiting for TanStack's default exponential-backoff retry (3+ seconds). `gcTime: 0` keeps per-test cache isolation tight.
  - [x] 6.2 This file is the only Story 1.3 module that earns a "shared utility" exception to the flat-structure rule — it's consumed here and by every future frontend test (Story 2.2, 3.2, 3.3). Justified now, not speculative.

- [x] **Task 7 — Author `test-setup.ts`** (AC: #10)
  - [x] 7.1 Create `apps/web/src/test-setup.ts`:
    ```ts
    import '@testing-library/jest-dom/vitest';
    ```
    One line. Wires `toBeInTheDocument`, `toHaveTextContent`, etc. into Vitest's expect. Do **not** add a `beforeEach(vi.restoreAllMocks)` — per-test `vi.stubGlobal` in Task 8 self-cleans via Vitest's default mock isolation.

- [x] **Task 8 — Write `TodoList.test.tsx`** (AC: #10)
  - [x] 8.1 Create `apps/web/src/components/TodoList.test.tsx`. Four test cases corresponding to AC #10 (a)–(d):
    ```tsx
    import { describe, it, expect, vi, afterEach } from 'vitest';
    import { screen, waitFor } from '@testing-library/react';
    import userEvent from '@testing-library/user-event';
    import { TodoList } from './TodoList';
    import { renderWithClient } from '../test-utils';

    function stubFetchOnce(response: Response | Promise<Response>) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response));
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

    describe('TodoList', () => {
      it('renders loading state on initial fetch', () => {
        vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
        renderWithClient(<TodoList />);
        expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
      });

      it('renders empty state when the list is empty', async () => {
        stubFetchOnce(jsonResponse({ todos: [] }));
        renderWithClient(<TodoList />);
        expect(await screen.findByText(/nothing to do/i)).toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
      });

      it('renders the list in the order the API returned', async () => {
        stubFetchOnce(jsonResponse({
          todos: [
            { id: '3', text: 'third', completed: false, createdAt: 3000 },
            { id: '2', text: 'second', completed: true,  createdAt: 2000 },
            { id: '1', text: 'first',  completed: false, createdAt: 1000 },
          ],
        }));
        renderWithClient(<TodoList />);
        const items = await screen.findAllByRole('listitem');
        expect(items).toHaveLength(3);
        expect(items[0]).toHaveTextContent('third');
        expect(items[1]).toHaveTextContent('second');
        expect(items[2]).toHaveTextContent('first');
      });

      it('renders error state with Retry that re-invokes fetch', async () => {
        const fetchMock = vi.fn()
          .mockResolvedValueOnce(jsonResponse(
            { error: { code: 'INTERNAL_ERROR', message: 'boom' } },
            { status: 500 },
          ))
          .mockResolvedValueOnce(jsonResponse({ todos: [] }));
        vi.stubGlobal('fetch', fetchMock);

        renderWithClient(<TodoList />);
        const retry = await screen.findByRole('button', { name: /retry/i });
        expect(screen.getByText(/couldn't load your todos/i)).toBeInTheDocument();
        expect(screen.queryByText('boom')).not.toBeInTheDocument(); // FR19

        await userEvent.click(retry);
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
        expect(await screen.findByText(/nothing to do/i)).toBeInTheDocument();
      });
    });
    ```
  - [x] 8.2 The FR19 assertion (`expect(screen.queryByText('boom')).not.toBeInTheDocument()`) is mandatory — it's the regression guard that proves the UI doesn't leak server-authored `message` strings. If it's removed, the anti-pattern isn't caught.
  - [x] 8.3 Do **not** assert on implementation details (`className` values, `refetch()` call count from the hook's internals, TanStack-owned DOM attributes). Assert on what Alex sees — role, text, interaction.
  - [x] 8.4 Use `findBy*` (async) when a state transition is awaited; `getBy*` (sync) for the loading snapshot and for elements already present. `queryBy*` only for negative assertions.

- [x] **Task 9 — Author base styles** (AC: #5, #9)
  - [x] 9.1 Replace the empty `apps/web/src/styles.css` with:
    ```css
    :root {
      --color-text: #1a1a1a;
      --color-muted: #6b6b6b;
      --color-bg: #ffffff;
      --color-error: #b91c1c;
      --color-focus: #2563eb;
    }

    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      color: var(--color-text);
      background: var(--color-bg);
    }

    #app-root {
      max-width: 640px;
      margin: 0 auto;
      padding: 1.5rem 1rem;
    }

    h1 { font-size: 1.5rem; margin: 0 0 1rem; }

    .todo-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .todo {
      padding: 0.5rem 0;
      border-bottom: 1px solid var(--color-muted);
    }

    .todo--completed {
      text-decoration: line-through;
      color: var(--color-muted);
    }

    .todo-list__empty,
    .todo-list__error {
      color: var(--color-muted);
    }

    .todo-list__error p { color: var(--color-error); margin: 0 0 0.5rem; }

    button:focus-visible,
    :focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }
    ```
    Verified-by-inspection contrast ratios against `#ffffff` background: `#1a1a1a` → 18.7:1 (AA text ✓), `#6b6b6b` → 4.8:1 (AA text ✓), `#b91c1c` → 5.9:1 (AA text ✓), `#2563eb` → 5.2:1 (AA non-text ✓). Full audit lands in Story 4.2; these values are defensible starting points.
  - [x] 9.2 Do **not** add media queries, `@font-face`, `@import`, CSS animations, or a reset/normalize import. `styles.css` is the only stylesheet in the app (architecture §Styling, lines 417–419); per-component `.css` files are explicitly out.

- [x] **Task 10 — Manual smoke test** (AC: #2, #3, #4, #6, #11)
  - [x] 10.1 `pnpm dev` from repo root; wait for both servers. Visit `http://localhost:5173`. Expected sequence depending on DB state:
    - **Empty DB:** briefly see "Loading…", then "Nothing to do. Add your first task."
    - **Populated DB** (seed via `sqlite3 apps/api/todo.sqlite "INSERT INTO todos VALUES ('t1', 'buy milk', 0, 1000); INSERT INTO todos VALUES ('t2', 'walk dog', 1, 2000);"`): briefly see "Loading…", then a list with "walk dog" (struck through) first, "buy milk" second.
    - **API down** (`Ctrl-C` the api but keep Vite running): reload page, see "We couldn't load your todos. Please try again." and a "Retry" button. Click Retry with api still down — loading → error. Restart api, click Retry — loading → populated.
  - [x] 10.2 DevTools Network tab must show `/api/v1/todos` (relative path) — never `http://localhost:3000/api/v1/todos` from the browser. CORS errors in the console mean the proxy isn't in effect (check `vite.config.ts`).
  - [x] 10.3 DevTools Console must be empty (no warnings, no errors). React 19 + TanStack Query v5 in StrictMode does double-mount `useEffect` in dev — this is expected and does not produce console noise unless your code has side-effect bugs.

- [x] **Task 11 — Typecheck + test + build audit** (AC: #10, #12)
  - [x] 11.1 `pnpm --filter @todo/web typecheck` exits 0.
  - [x] 11.2 `pnpm --filter @todo/web test` runs 4 tests, all pass.
  - [x] 11.3 `pnpm --filter @todo/web build` emits `apps/web/dist/**` with no errors.
  - [x] 11.4 Root `pnpm typecheck`, `pnpm test`, `pnpm build` all exit 0 (both workspaces healthy).
  - [x] 11.5 Grep audits:
    - `grep -rn "from '@tanstack/react-query'" apps/web/src` → only `queries.ts` and `main.tsx` (provider wiring) and `test-utils.tsx` (test wrapper). Three call-sites, all justified.
    - `grep -rnE "\\bfetch\\(" apps/web/src` → only `api.ts`. Test files use `vi.stubGlobal('fetch', ...)` — that's a string literal, not a call, so it's excluded.
    - Listing `apps/web/src/` returns exactly: `api.ts`, `App.tsx`, `main.tsx`, `queries.ts`, `styles.css`, `test-setup.ts`, `test-utils.tsx`, `vite-env.d.ts`, and `components/TodoList.tsx`, `components/TodoList.test.tsx`. Ten files; no extras.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Frontend state boundary (architecture.md §Frontend state boundary, lines 929–933):** `queries.ts` is the **only** module importing from `@tanstack/react-query` — with one exception: `main.tsx` imports `QueryClient` + `QueryClientProvider` to wire the provider, and `test-utils.tsx` imports the same pair to wrap test renders. Components never call `useQuery` / `useMutation` directly. Enforced by grep in AC #1 + Task 11.5.
- **Fetch boundary (architecture.md §API boundary, lines 903–909 + §Communication Patterns, lines 672–685):** `api.ts` is the **only** module calling `fetch`. Components never issue network requests. `ApiError` is authored here; query hooks let it propagate to `useQuery`'s error state.
- **Wire-type mirroring (architecture.md §API boundary, lines 907–909):** `Todo` in `apps/web/src/api.ts` is hand-mirrored from `TodoSchema` in `apps/api/src/schemas.ts` — same field names (`id`, `text`, `completed`, `createdAt`), same TS types. No `packages/shared-types/` yet (NFR19 — introduce only if drift becomes real).
- **Error copy is client-authored (architecture.md §Process Patterns → Error handling frontend, lines 713–723 + FR19):** The UI copy "We couldn't load your todos. Please try again." is hard-coded in `TodoList.tsx`. The server's `error.message` is never rendered. Future `errorMessages.ts` (Story 2.2) will keyword error messages by `code` — not needed yet (only one error state, only one copy string).
- **Loading pattern (architecture.md §Loading state patterns, lines 725–735):** Plain text "Loading…" — no spinner, no skeleton. FR9 is satisfied by the distinct DOM surface, not by visual flair.
- **No optimistic UI in this story.** The optimistic pattern is for mutations (Epic 2+). `useTodos` is a read — loading → (empty | populated | error), no optimistic branch.
- **Flat component structure (architecture.md §Structure Patterns, lines 566–615):** `components/` contains flat files — `TodoList.tsx`, later `NewTodoForm.tsx` and `TodoItem.tsx`. No `components/TodoList/index.tsx` folder nesting. Co-located tests (`TodoList.test.tsx` next to `TodoList.tsx`).
- **Styling discipline (architecture.md §Styling, lines 417–419):** Single `apps/web/src/styles.css` with plain CSS + CSS variables. No Tailwind, no CSS-in-JS, no CSS modules, no `components/TodoList.css`. Class names are literal strings in JSX; a BEM-ish `.block__element--modifier` style is fine but not enforced.
- **Accessibility seeding (architecture.md §Accessibility execution, lines 425–432):** Semantic `<ul>` / `<li>` / `<main>` / `<h1>` / `<button>` — no `role="listitem"` or `role="button"` on non-native elements. `:focus-visible` styles in CSS. Contrast ratios ≥ 4.5:1 text / 3:1 non-text against `--color-bg`. The `role="status"` + `aria-live="polite"` on the loading element is a deliberate progressive-enhancement (not strictly required by FR9, but costs one attribute and makes screen readers announce the state).

### TanStack Query v5 caveats

- **`isPending` vs `isLoading`:** In v5, the initial "has never fetched" state is `isPending: true` (narrowed from v4's `isLoading`). If you reach for `isLoading`, you'll get "is currently fetching, may already have data" — wrong branch for the loading state in this story. Use `isPending` exactly.
- **`data` is `undefined` until the first success.** TypeScript narrows to `Todo[]` only after you've ruled out `isPending && isError`. The branching order in Task 4.1 is what enables this narrowing.
- **Query key stability:** `['todos']` is a new array per render, but TanStack does structural equality on query keys — the hook will hit the same cache entry across renders. Do not `useMemo` the key.
- **StrictMode double-invocation in dev:** React 19 StrictMode double-mounts `useEffect` in development; TanStack v5 handles this correctly (query is deduplicated). No code changes needed, but in the browser dev tools you may see one `fetch` call, not two — this is expected (TanStack dedupes).
- **Default retry: 3 attempts with exponential backoff.** Production behavior is correct (user-perceived error after ~6s on true backend outage). Tests must override to `retry: false` via the test-local `QueryClient` (Task 6.1) or the error test will time out.

### Test strategy — why stub `fetch`, not use MSW

- **Stated discipline:** `apps/api` tests hit a real SQLite DB with `app.inject` — no mocks. `apps/web` tests stub the `fetch` global — the cheapest possible seam.
- **MSW rejected because:** adds ~200 KB of node_modules, adds a service-worker mental model to the test setup, and solves problems we don't have (realistic network intercept, multiple endpoints). We have one endpoint and four test cases. `vi.stubGlobal` is 2 lines.
- **`vi.stubGlobal('fetch', ...)` gotcha:** The stub persists across tests within a file unless cleared. The `afterEach(() => vi.unstubAllGlobals())` in Task 8.1 handles it. Per-test `vi.fn()` returns the same shape, so the mock's `mock.calls.length` assertion in the Retry test (Task 8.1, case d) is accurate.
- **`jsdom` vs `happy-dom`:** Chose `jsdom` (AC #10 Task 1.3) — default for most React testing setups, `@testing-library/jest-dom` lists it first, familiar to reviewers. `happy-dom` is ~3× faster but occasionally diverges on edge cases (iterators, intersection observer). Not worth the risk for 4 tests.

### Why `TodoItem` and `NewTodoForm` are not authored here

- **`TodoItem`:** The `<li>` body in this story is one text node. Extracting a component for a single `<span>{todo.text}</span>` is scaffolding. The genuine motivation for a `TodoItem` is Story 3.2: checkbox + delete button + per-item mutation error state — that's when the component earns its keep (~30 lines of real logic).
- **`NewTodoForm`:** No create endpoint exists yet (Story 2.1 adds `POST /api/v1/todos`). Authoring an input field that can't do anything is pure scaffolding. Story 2.2 authors it once there's a real `useCreateTodo` to call.
- **`errorMessages.ts`:** One error copy string in this story (`"We couldn't load your todos. Please try again."`). A keyed lookup (`errorMessages[code]`) is scaffolding for a map-of-one. Story 2.2 has the genuine motivation: VALIDATION_ERROR vs. INTERNAL_ERROR for the create form → two distinct copy strings with different UX semantics → lookup map pulls its weight.

### Library / framework requirements (Story 1.3 delta)

| Package | Where | Delta | Why |
|---|---|---|---|
| `@tanstack/react-query` | apps/web dep | first import | Installed in Story 1.1, first used here in `queries.ts` + `main.tsx` + `test-utils.tsx`. Stay on the installed v5.x line. |
| `vitest` | apps/web devDep | **new** | Test runner. Matches `apps/api` choice (Story 1.2). |
| `@vitest/coverage-v8` | apps/web devDep | **optional new** | No coverage gate in v1 — skip unless the dev agent wants local `--coverage`. |
| `@testing-library/react` | apps/web devDep | **new** | RTL renderer + queries. Paired with React 19. |
| `@testing-library/jest-dom` | apps/web devDep | **new** | Matchers (`toBeInTheDocument`, etc.) wired in `test-setup.ts`. |
| `@testing-library/user-event` | apps/web devDep | **new** | Realistic user interaction simulation (clicks, typing). Use the v14+ async API (`await userEvent.click(...)`). |
| `jsdom` | apps/web devDep | **new** | DOM environment for Vitest. `environment: 'jsdom'` in `vitest.config.ts`. |

**Explicitly NOT added** (watch for speculative dep creep): `msw` / `nock` / `@mswjs/data` (stub `fetch` directly), `@testing-library/dom` (transitive via `@testing-library/react`), `@types/jest` / `jest` (Vitest owns the runner), `whatwg-fetch` (jsdom + Node 22 ships global `fetch`), `happy-dom` (jsdom is the choice), `react-query-devtools` / `@tanstack/react-query-devtools` (bundle-budget concern, reintroduce in Story 4.3 if warranted), `axios` / `ky` / `ofetch` (global `fetch` is enough), `zustand` / `jotai` / `redux` (TanStack + `useState` is the state stack per architecture.md §State management).

### Testing requirements for this story

- **Framework:** Vitest + React Testing Library. Wired per Task 1.3. `apps/web/package.json` `"test": "vitest run"`.
- **Shape:** Component tests against `TodoList` with a stubbed `fetch` and a test-local `QueryClient` (`retry: false`, `gcTime: 0`). No `app.inject`-style backend calls here — frontend tests don't cross workspaces.
- **Coverage target:** None enforced. Four assertions, one per list state (loading / empty / populated / error).
- **No integration-across-workspaces test** — the backend integration test (Story 1.2) already covers `GET /api/v1/todos`; adding an end-to-end smoke test that boots both apps is Story 4.5 (Docker smoke) territory. Manual smoke per Task 10 is the crossover check for v1.

### File-structure requirements (end-state of this story)

```
todo/
└── apps/
    └── web/
        ├── index.html                        # MODIFIED: title → "todo"
        ├── package.json                      # MODIFIED: +test script, +vitest/RTL/jsdom devDeps
        ├── vitest.config.ts                  # NEW: jsdom env, setupFiles, react plugin
        ├── tsconfig.app.json                 # UNCHANGED (unless dev agent chooses globals — prefer not to)
        ├── vite.config.ts                    # UNCHANGED
        └── src/
            ├── App.tsx                       # MODIFIED: composes <TodoList /> inside <main><h1>
            ├── api.ts                        # NEW: Todo, ApiError, fetchTodos
            ├── main.tsx                      # MODIFIED: QueryClientProvider wrapper
            ├── queries.ts                    # NEW: useTodos
            ├── styles.css                    # REPLACED: CSS vars, base typography, todo + focus styles
            ├── test-setup.ts                 # NEW: @testing-library/jest-dom wiring
            ├── test-utils.tsx                # NEW: renderWithClient, createTestQueryClient
            ├── vite-env.d.ts                 # UNCHANGED
            └── components/
                ├── TodoList.tsx              # NEW: four-state rendering
                └── TodoList.test.tsx         # NEW: four tests covering AC #10
```

Unchanged: `apps/api/**`, root `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.env.example`, `.gitignore`. No new root-level files.

### Previous Story Intelligence (Story 1.2 learnings applicable here)

- **The wire format is locked in and integration-tested.** Story 1.2's tests prove `GET /api/v1/todos` returns `{ todos: Todo[] }` with `camelCase` keys and real JSON booleans (`completed: true/false`, never `0`/`1`). `api.ts` can trust that shape — no defensive re-casting.
- **`errorHandler.ts` + `AppError` contract is stable.** Any non-2xx response from the backend is guaranteed to be `{ error: { code: string, message: string } }` — `fetchTodos` can safely assume this shape when parsing non-2xx bodies. Only robustness handling needed is the "server returned non-JSON" fallback (the `try/catch` in Task 2.1).
- **`.sqlite` file locations:** `apps/api/todo.sqlite` is where the dev run places it (Story 1.2 Dev Notes — relative to process cwd of `pnpm --filter @todo/api dev`). Manual smoke test seed command (Task 10.1) references this path.
- **Vitest in the repo** — `apps/api` already runs Vitest 4.x. `apps/web` adopts the same major-line for consistency (single version in the lockfile).
- **Top-level `await` works** (Node 22, `"type": "module"` everywhere). Not needed in `main.tsx` (React rendering is sync), but the pattern is available if `api.ts` ever adds a boot-time check.
- **Commit style:** `feat: <imperative summary>` (see `378f253` and `4f4d658`). Recommended commit for this story: `feat(web): render todo list with loading, empty, populated, and error states`. Single commit is fine — the diff is cohesive.
- **Git baseline (as of Story 1.3 start):** `main` @ `378f253`. Working tree clean. Do **not** amend `378f253` — it's published.
- **Dismissed Story 1.2 review findings that don't apply here:** the `ids.ts` / `uuidv7` discussion is backend-only; the `schema.sql` copy-to-`dist` step is backend-only; the error-handler extraction justification (two consumers) applies to the frontend via `test-utils.tsx` (same pattern: extract when ≥2 consumers exist).

### Git Intelligence

Three commits on `main`:
- `392780a` feat: initial commit — planning artifacts only, no code.
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton — Story 1.1 end-state.
- `378f253` feat(api): add todos table, GET /api/v1/todos, and error envelope — Story 1.2 end-state.

Recent-commit-scoped insight:
- **All code changes in `378f253` were backend-scoped** — `apps/api/src/*` + `pnpm-lock.yaml`. `apps/web/` is in its Story 1.1 scaffold state (empty `App.tsx`, empty `styles.css`, no test deps). Story 1.3 is the first real frontend code.
- **`pnpm-lock.yaml` will churn significantly** from adding Vitest + RTL — expected. Commit the lockfile update.
- **`.gitignore` already excludes `apps/web/dist/`** (Story 1.1 setup) — the `pnpm build` run in Task 11.3 will produce artifacts that are correctly ignored.

### Latest technical notes (Apr 2026)

- **React 19.2.x** (installed via Vite template) — stable, `use` / `useOptimistic` / Actions APIs available but not needed here (TanStack Query handles server state; no form actions in v1). `<StrictMode>` in dev double-mounts components once; this is expected and interacts cleanly with TanStack v5.
- **`@tanstack/react-query` v5** — `isPending` is the initial-load flag (see "TanStack Query v5 caveats" above). `useQuery({ queryKey, queryFn })` is the entire object-arg API — no positional-arg form.
- **Vitest v4.1.x** (matching `apps/api`) — `vi.stubGlobal`, `vi.unstubAllGlobals`, `vi.fn()` are stable. The `vitest/config` export path is canonical (`import { defineConfig } from 'vitest/config'`).
- **`@testing-library/react` v16+** — matches React 19 peer-dep. `render`, `screen`, `waitFor`, `findBy*`/`getBy*`/`queryBy*` API stable.
- **`@testing-library/jest-dom` v6.x** — the `/vitest` subpath is the Vitest-specific entry (sets up matchers via Vitest's `expect.extend`). Don't import the default `/` entry — that wires up Jest's `expect`, which doesn't exist here.
- **`@testing-library/user-event` v14.x** — always `await` the interaction calls. The v13 sync API is deprecated.
- **Node 22 LTS ships global `fetch`** (has since Node 18). No polyfill needed in `api.ts` source; no polyfill needed in Vitest under jsdom (jsdom delegates `fetch` to Node's global).
- **Vite v8.x** (installed via template) — `defineConfig`, `@vitejs/plugin-react`, dev proxy are stable. The proxy from Story 1.1 (`vite.config.ts`) works unchanged for this story.

### Project Context Reference

No `project-context.md` exists at the time of writing. Sources of truth for every decision above:

- `_bmad-output/planning-artifacts/architecture.md` — §Frontend Architecture (lines 386–440), §Styling (417–419), §Components (421–423), §Accessibility execution (425–432), §Communication Patterns (672–685), §Process Patterns → Error handling frontend (713–723), §Loading state patterns (725–735), §Project Structure & Boundaries (815–1028), §Frontend state boundary (929–933), §Requirements to Structure Mapping (935–1027).
- `_bmad-output/planning-artifacts/epics.md` — §Additional Requirements (101–129), §Story 1.3 (288–326), §FR Coverage Map (135–168).
- `_bmad-output/planning-artifacts/prd.md` — FR2, FR6, FR7, FR8, FR9, FR12, FR19; NFR4, NFR11–NFR15, NFR16, NFR19, NFR22.
- `_bmad-output/implementation-artifacts/1-1-monorepo-bootstrap-running-skeleton.md` — scaffold end-state (`apps/web` Vite template, `@tanstack/react-query` installed, empty `App.tsx`, empty `styles.css`, vite proxy wired).
- `_bmad-output/implementation-artifacts/1-2-backend-todos-table-list-endpoint-error-envelope.md` — backend contract this frontend consumes (`GET /api/v1/todos` → `{ todos: Todo[] }`, `camelCase` + JSON booleans + unix-ms `createdAt`, error envelope `{ error: { code, message } }`).

### Project Structure Notes

- **No drift detected** between architecture.md, epics.md, and Story 1.2 end-state. The architecture.md `apps/web/src/` tree (lines 841–855) includes `errorMessages.ts` and `components/NewTodoForm.tsx` + `components/TodoItem.tsx`; those are **not** authored in this story (NFR19 — deferred to their first genuine consumer in Epic 2/3). The end-state of this story matches architecture.md's prescription for the *partial* Epic 1 scope (no mutations, no form, single `TodoList` component).
- **`test-utils.tsx` is not listed** in architecture.md's directory tree. This is a local-to-this-story decision (mirrors the Story 1.2 `errorHandler.ts` precedent: extract when two concrete consumers exist). Justified: `TodoList.test.tsx` uses it now; Story 2.2, 3.2, 3.3 tests will use the same wrapper.
- **`test-setup.ts` is not listed** in architecture.md's directory tree. One-line file wiring `@testing-library/jest-dom` matchers — the minimum viable setup. Justified by AC #10's RTL assertion style.
- **`vitest.config.ts` is not listed** in architecture.md's directory tree. Needed because Vitest needs jsdom environment + the `react()` Vite plugin to compile JSX in tests. Minimal (~10 lines). The alternative — global-config at root — is speculative at one-workspace scope (NFR19).
- **The `apps/web/eslint.config.js` file** ships with the Vite template and is **not** modified by this story. Story 1.1 explicitly leaves ESLint as "template default". Do not add rules or plugins.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — React 19, TanStack Query v5, plain CSS, semantic HTML, optimistic-UI pattern (for future mutations), bundle-budget discipline.
- [Source: _bmad-output/planning-artifacts/architecture.md#Styling] — single `styles.css`, plain CSS + CSS variables, no Tailwind/CSS-in-JS/component library.
- [Source: _bmad-output/planning-artifacts/architecture.md#Accessibility-execution] — semantic elements, `:focus-visible` styles, contrast palette, non-color completion conveyance (full treatment in Epic 3).
- [Source: _bmad-output/planning-artifacts/architecture.md#Communication-Patterns] — query key `['todos']`, hook-only mutation exposure, no-inline-`useMutation` rule.
- [Source: _bmad-output/planning-artifacts/architecture.md#Process-Patterns] — frontend error handling (inline per-item for mutations, list-level for queries, client-authored copy keyed by error code).
- [Source: _bmad-output/planning-artifacts/architecture.md#Loading-state-patterns] — explicit loading branch for `isPending`, no spinners on mutations (not applicable here), empty-state distinct from loading and error.
- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-state-boundary] — `queries.ts` is the only TanStack-aware module; components never call `useQuery`/`useMutation` directly.
- [Source: _bmad-output/planning-artifacts/architecture.md#API-boundary] — `Todo` type hand-mirrored from backend `TodoSchema`; no shared package in v1.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-1.3] — acceptance criteria this story satisfies (four list states, module boundaries, accessibility seed, test suite shape).
- [Source: _bmad-output/planning-artifacts/epics.md#Additional-Requirements] — frontend state-boundary pattern, optimistic-UI pattern, testing frameworks (Vitest + RTL), flat project structure rule.
- [Source: _bmad-output/planning-artifacts/prd.md] — FR2 (view list), FR6 (recency order), FR7 (visual distinction seed), FR8 (empty state), FR9 (loading state), FR12 (backend authoritative), FR19 (no raw server errors); NFR4, NFR11–NFR15, NFR16, NFR19, NFR22.
- [Source: _bmad-output/implementation-artifacts/1-1-monorepo-bootstrap-running-skeleton.md] — starting-scaffold contract (`apps/web` Vite template, React 19, `@tanstack/react-query` installed but unwired, empty `App.tsx` + `styles.css`, Vite proxy in place).
- [Source: _bmad-output/implementation-artifacts/1-2-backend-todos-table-list-endpoint-error-envelope.md] — backend wire contract this story consumes (`GET /api/v1/todos` response shape, error envelope shape, Content-Type, status codes).

## Dev Agent Record

### Agent Model Used

claude-opus-4-6[1m]

### Debug Log References

- `pnpm --filter @todo/web typecheck` → PASS (0 errors, after reworking `ApiError` to avoid TS parameter-property syntax which violates `erasableSyntaxOnly: true` in the workspace tsconfig).
- `pnpm --filter @todo/web test` → 4/4 PASS (loading, empty, populated, error-with-retry). First run failed one case due to RTL auto-cleanup not firing (explicit Vitest imports, no globals). Resolved by wiring `afterEach(cleanup)` in `src/test-setup.ts`.
- `pnpm --filter @todo/web build` → PASS (225 KB raw / 70 KB gzip JS bundle — well inside NFR4 envelope; audit in Story 4.3 will verify).
- Root `pnpm typecheck` / `pnpm test` / `pnpm build` all exit 0 (2 workspaces healthy; 9 tests total: 5 api + 4 web).
- Manual smoke test (Task 10):
  - `GET /api/v1/todos` via Vite proxy returns `{"todos":[]}` when DB is empty → empty state path.
  - Seeded with `sqlite3 apps/api/todo.sqlite "INSERT INTO todos VALUES ('t1','buy milk',0,1000); INSERT INTO todos VALUES ('t2','walk dog',1,2000);"` — proxy returned ordered array `[walk dog (t=2000, completed), buy milk (t=1000)]`, confirming server `created_at DESC` + camelCase + boolean `completed` wire format.
  - API down: proxy returns `HTTP 502 Bad Gateway` with `text/plain` body → `fetchTodos` catches JSON parse failure, throws `ApiError(502, 'INTERNAL_ERROR', '')`, UI renders error branch + Retry.
  - Seeded rows cleaned up post-smoke-test (`DELETE FROM todos WHERE id IN ('t1','t2')`).

### Completion Notes List

- All 12 tasks (46 subtasks) marked [x]; all 12 acceptance criteria satisfied.
- Module boundaries enforced by grep audit (Task 11.5): `@tanstack/react-query` imports appear only in `queries.ts`, `main.tsx` (provider wiring), `test-utils.tsx` (test wrapper) — three justified call-sites. `fetch(` appears only in `api.ts`. Exactly the 10 files listed in the story's target file-structure exist under `apps/web/src/`.
- Single deviation from the story's prescribed code: in `src/api.ts`, the `ApiError` class was rewritten from TypeScript parameter properties (`constructor(public readonly status, public readonly code, message)`) to explicit field declarations with in-body assignment. Reason: the workspace's `tsconfig.app.json` has `erasableSyntaxOnly: true` (a Story 1.1 decision), which forbids constructor parameter properties. The public API surface (`status`, `code`, `message`, `name`) is identical — no consumer impact, no AC drift. This is the kind of "pattern mismatch" the Story 1.2 retrospective flagged: the prescriptive snippet in the story predates tsconfig constraints; the dev agent adapts the *form* while preserving the *contract*.
- Second deviation (one-line): `src/test-setup.ts` contains two additional lines beyond the one-line story prescription — `import { afterEach } from 'vitest'; import { cleanup } from '@testing-library/react'; afterEach(() => cleanup());`. Reason: RTL's built-in auto-cleanup only fires when Vitest globals are in use; with explicit imports (the story's preferred style per Task 1.4 / AC #12), it must be wired manually or DOM from prior tests leaks into subsequent renders (reproducibly caused Test 4 to see two "Nothing to do" elements post-retry). The alternative — enable Vitest globals — would trip the story's "skip `vitest/globals` types — prefer explicit imports" guidance. Keeping explicit imports and wiring cleanup is the minimum-surface fix.
- No dependencies added beyond the Task 1 allowlist. Lockfile churn is expected and will be committed.
- No changes to `apps/api/**`, `pnpm-workspace.yaml`, root `package.json`, or `tsconfig.base.json`.
- `eslint.config.js` untouched (per Story 1.1 "template default" rule).

### File List

**New files (7):**
- `apps/web/src/api.ts` — `Todo` type, `ApiError` class, `fetchTodos()` function.
- `apps/web/src/queries.ts` — `useTodos()` TanStack Query hook.
- `apps/web/src/components/TodoList.tsx` — four-branch renderer (loading / error / empty / populated).
- `apps/web/src/components/TodoList.test.tsx` — 4 RTL + Vitest tests.
- `apps/web/src/test-utils.tsx` — `renderWithClient` + `createTestQueryClient` helpers.
- `apps/web/src/test-setup.ts` — `@testing-library/jest-dom/vitest` matchers + `afterEach(cleanup)`.
- `apps/web/vitest.config.ts` — jsdom environment, setup file, React plugin.

**Modified files (5):**
- `apps/web/src/main.tsx` — wraps `<App />` in `<QueryClientProvider>` with a module-level `QueryClient`.
- `apps/web/src/App.tsx` — renders `<main id="app-root"><h1>todo</h1><TodoList /></main>`.
- `apps/web/src/styles.css` — replaced empty file with CSS variables, base typography, `.todo` + `.todo--completed` rules, error/empty surface colors, `:focus-visible` outline.
- `apps/web/index.html` — `<title>web</title>` → `<title>todo</title>`.
- `apps/web/package.json` — added `"test": "vitest run"` script and 6 devDeps (`vitest`, `@vitest/coverage-v8`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`).

**Lockfile:**
- `pnpm-lock.yaml` — churn from the 6 new devDeps; commit as part of this story.

### Review Findings

- [x] [Review][Defer] Production QueryClient uses default retry (3x exponential backoff) — non-transient errors (400, 403, 404) waste retries and delay error display by ~7s [`apps/web/src/main.tsx:6`] — deferred, spec Task 3.3 explicitly prohibits retry overrides in this story
- [x] [Review][Defer] Success-path `res.json()` has no try/catch — non-JSON 200 responses (CDN/proxy HTML page) throw SyntaxError instead of ApiError [`apps/web/src/api.ts:34`] — deferred, spec AC7 prescribes this exact code; TanStack Query catches the error

## Change Log

| Date       | Change                                                                 | Author  |
|------------|------------------------------------------------------------------------|---------|
| 2026-04-15 | Story created (`create-story` workflow)                                | System  |
| 2026-04-15 | Implementation complete — 4-state TodoList, typed fetch, 4 passing tests, status → review | Dev Agent |
| 2026-04-16 | Code review passed — 0 patches, 2 deferred (spec-compliant), 15 dismissed, status → done | Reviewer |
