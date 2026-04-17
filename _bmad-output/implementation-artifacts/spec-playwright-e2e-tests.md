---
title: 'Playwright E2E tests for core todo flows'
type: 'chore'
created: '2026-04-17'
status: 'done'
baseline_commit: 'c8ae56b'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The todo app has unit and component tests but no end-to-end tests. There is no confidence that the full stack (browser -> Vite -> Fastify -> SQLite) works together for core user journeys.

**Approach:** Add Playwright as a dev dependency, configure it with the `webServer` option to start both API and web servers, and write E2E tests covering at least 5 core scenarios against a real running app.

## Boundaries & Constraints

**Always:** Tests must run against the real API+DB stack (no mocks). Each test must start with a clean database. Use accessible selectors (roles, labels, text) over CSS classes. Tests must pass in CI-headless mode.

**Ask First:** Adding Playwright to CI pipeline; changing existing scripts or configs.

**Never:** Modify existing application code or component tests. Do not add visual regression or screenshot testing.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Empty state | No todos in DB | Shows "Nothing to do. Add your first task." | N/A |
| Create a todo | Type "Buy milk" + Enter | Todo appears in list with unchecked checkbox | N/A |
| Toggle completion | Click checkbox on existing todo | Checkbox becomes checked, item gets completed style | N/A |
| Delete a todo | Click "Delete" button on existing todo | Todo is removed from list | N/A |
| Empty submit | Press Enter with empty input | No todo created, list unchanged | N/A |
| Full lifecycle | Create -> toggle -> delete | Each step reflects correctly in UI | N/A |

</frozen-after-approval>

## Code Map

- `apps/api/src/index.ts` -- Fastify server entry, starts on PORT env var (default 3000)
- `apps/web/vite.config.ts` -- Vite dev server on 5173, proxies /api to localhost:3000
- `apps/web/src/components/NewTodoForm.tsx` -- Form with `label[for=new-todo-input]`, placeholder "What needs to be done?"
- `apps/web/src/components/TodoList.tsx` -- Renders `ul.todo-list`, empty state text, loading/error states
- `apps/web/src/components/TodoItem.tsx` -- Checkbox with `aria-label="{text}"` or `"{text}, completed"`, delete button with `aria-label="Delete: {text}"`

## Tasks & Acceptance

**Execution:**
- [x] `package.json` -- Add `@playwright/test` as root devDependency and `test:e2e` script -- Playwright runs from monorepo root
- [x] `playwright.config.ts` -- Create config with webServer (starts `pnpm dev`), baseURL `http://localhost:5173`, retries 0, headless -- Playwright needs both servers running
- [x] `e2e/todo.spec.ts` -- Write 6 test cases from I/O matrix using accessible locators -- Core coverage for all CRUD operations
- [x] `e2e/global-setup.ts` -- Ensure clean DB state before test run by deleting the SQLite file if it exists -- Test isolation

**Acceptance Criteria:**
- Given Playwright is installed, when `pnpm test:e2e` is run, then all 6 tests pass in headless mode
- Given a fresh database, when the app loads, then the empty state message is visible
- Given a todo is created via the form, when the page is inspected, then the todo text appears in the list

## Verification

**Commands:**
- `pnpm test:e2e` -- expected: 6 tests pass, exit code 0

## Suggested Review Order

**Test scenarios**

- Entry point: all 6 E2E tests — read top-down to see each user journey
  [`todo.spec.ts:17`](../../e2e/todo.spec.ts#L17)

- Per-test DB cleanup via real API ensures isolation without mocks
  [`todo.spec.ts:5`](../../e2e/todo.spec.ts#L5)

**Infrastructure**

- Playwright config wires webServer, headless mode, and Chromium project
  [`playwright.config.ts:3`](../../playwright.config.ts#L3)

- Global setup deletes SQLite files for cold-start cleanliness
  [`global-setup.ts:4`](../../e2e/global-setup.ts#L4)

- Root devDependency and `test:e2e` script added
  [`package.json:10`](../../package.json#L10)

- Playwright artifacts excluded from version control
  [`.gitignore:46`](../../.gitignore#L46)
