# Story 4.2: WCAG 2.1 AA Full Audit & Fixes

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a reviewer evaluating whether this app meets its stated accessibility bar,
I want a documented audit pass that covers every surface in v1 — semantics, focus, contrast, non-color indicators, and keyboard operability — with identified issues fixed,
so that NFR10's whole-surface WCAG 2.1 AA claim is defensible, not aspirational.

## Acceptance Criteria

1. **Automated axe-core audit — zero violations at WCAG 2.1 AA level (NFR10).** Given the app's full interactive surface (new-todo form, list, todo items with checkboxes and delete buttons, empty state, loading state, error states), when I run automated axe-core tests via Vitest/RTL against each rendered state, then there are zero violations at WCAG 2.1 AA level. The audit test file is committed and runs with `pnpm --filter @todo/web test`.

2. **Focus order is logical (NFR11, NFR12).** When I navigate with Tab/Shift-Tab, then the focus order is: new-todo input → first todo's checkbox → first todo's delete button → second todo's checkbox → second todo's delete button → ... (form → each todo in visual order → within each todo: checkbox then delete button). Every focusable element has a visible `:focus-visible` outline that meets 3:1 contrast against its background.

3. **Text contrast >= 4.5:1, non-text >= 3:1 (NFR13).** Every text element meets >= 4.5:1 contrast against its background. Every non-text UI state indicator (checkbox states, focus outlines, input borders, button states, error indicators) meets >= 3:1. The completed-todo styling (dimmed + strikethrough) still meets 4.5:1 text contrast even when dimmed.

4. **Completion conveyed through two channels (FR28, NFR14).** Completed vs. active todos are distinguishable through: (a) typographic treatment — strikethrough, AND (b) accessible name — `aria-label` on the checkbox reflects completion state. Error indicators also use text content, not color alone.

5. **Full keyboard create/toggle/delete loop (FR15, FR27, NFR11).** When I complete the full CRUD flow using only the keyboard starting from a freshly loaded app, then I can: Tab to input → type text → Enter to create → Tab to checkbox → Space to toggle → Tab to delete button → Enter/Space to delete. Every action produces a clear state change. No action requires mouse or pointer input.

6. **Tap targets >= 44x44 CSS px (NFR15).** Every interactive element's hit area is at least 44x44 CSS pixels on a touch viewport.

7. **Fixes verified by re-running audit.** After all fixes are applied, the automated axe-core audit re-runs with zero violations and the test suite passes.

## Tasks / Subtasks

- [x] **Task 1 — Add axe-core testing dependency** (AC: #1)
  - [x] 1.1 Install: `pnpm --filter @todo/web add -D vitest-axe`. If `vitest-axe` is unavailable or incompatible, fall back to `jest-axe` + `@types/jest-axe` (Vitest's Jest-compatible API supports `jest-axe` matchers).
  - [x] 1.2 Extend `apps/web/src/test-setup.ts` to register axe matchers. Current content:
    ```ts
    import '@testing-library/jest-dom/vitest';
    import { afterEach } from 'vitest';
    import { cleanup } from '@testing-library/react';
    afterEach(() => { cleanup(); });
    ```
    Add axe matcher registration after the existing imports:
    ```ts
    // For vitest-axe:
    import * as matchers from 'vitest-axe/matchers';
    expect.extend(matchers);
    // OR for jest-axe:
    import { toHaveNoViolations } from 'jest-axe';
    expect.extend(toHaveNoViolations);
    ```
  - [x] 1.3 Verify `pnpm --filter @todo/web test` still passes after setup changes (existing 15+ web tests must not break).

- [x] **Task 2 — Write axe-core accessibility tests** (AC: #1, #7)
  - [x] 2.1 Create `apps/web/src/accessibility.test.tsx` — a whole-app accessibility test file.
  - [x] 2.2 Use the existing `renderWithClient` from `test-utils.tsx` to render components inside `QueryClientProvider`.
  - [x] 2.3 Mock the `/api/v1/todos` endpoint using `vi.spyOn(globalThis, 'fetch')` or MSW (but MSW is not installed — use fetch mock consistent with existing tests). Check how existing test files (`TodoList.test.tsx`, `TodoItem.test.tsx`, `NewTodoForm.test.tsx`) handle fetch mocking and follow the same pattern.
  - [x] 2.4 Test each state for zero axe violations:
    - **Empty state:** Mock GET returns `{ todos: [] }`. Render `<App />` → wait for empty state → run axe → assert `toHaveNoViolations()`.
    - **Populated state:** Mock GET returns 3 todos (2 active, 1 completed). Render `<App />` → wait for list → run axe → assert `toHaveNoViolations()`.
    - **Form error state:** Render `<NewTodoForm />`, trigger a create mutation failure → wait for error → run axe → assert `toHaveNoViolations()`.
    - **List error state:** Mock GET to reject. Render `<TodoList />` → wait for error → run axe → assert `toHaveNoViolations()`.
  - [x] 2.5 Configure axe to target WCAG 2.1 AA rules:
    ```ts
    const results = await axe(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
    });
    expect(results).toHaveNoViolations();
    ```
  - [x] 2.6 Run `pnpm --filter @todo/web test` — if any violations are found, note them for Task 3. Do NOT skip violations with axe rule disabling unless you have a documented, justified reason.

- [x] **Task 3 — Fix any axe-core violations** (AC: #1, #3, #7)
  - [x] 3.1 For each violation reported by axe-core, apply the minimal fix:
    - **Contrast issues:** Adjust the relevant CSS variable in `:root` of `styles.css`. Do not hardcode hex values — update the variable.
    - **Missing ARIA attributes:** Add to the specific component's JSX. Keep changes minimal.
    - **Structural/semantic issues:** Fix the HTML structure in the component.
  - [x] 3.2 Do NOT disable axe rules to make tests pass. Fix the underlying issue.
  - [x] 3.3 If `autoFocus` on the new-todo input triggers an axe warning (not a violation), this is intentional per FR13 (keyboard-first add). Document the decision inline in the test if needed: `// autoFocus is intentional per FR13 — keyboard-first input`.
  - [x] 3.4 Re-run `pnpm --filter @todo/web test` after each fix to confirm the violation is resolved.

- [x] **Task 4 — Verify and document focus order** (AC: #2)
  - [x] 4.1 The current DOM order in `App.tsx` is: `<main>` → `<h1>` → `<NewTodoForm>` (contains input) → `<TodoList>` (contains `<ul>` with `<li>` items, each containing checkbox label + delete button). This naturally produces the correct tab order: input → checkbox → delete → checkbox → delete → ...
  - [x] 4.2 Verify no `tabIndex` attributes exist in the codebase that would disrupt natural order. (None should exist — grep for `tabIndex` to confirm.)
  - [x] 4.3 Write a focus-order test in `accessibility.test.tsx`:
    ```ts
    it('Tab order follows form → items (checkbox → delete) in visual order', async () => {
      // Render app with 2 todos
      // Tab through: input → todo1-checkbox → todo1-delete → todo2-checkbox → todo2-delete
      // Assert document.activeElement at each step
    });
    ```
  - [x] 4.4 Verify `:focus-visible` outline contrast. Current: `2px solid var(--color-focus)` where `--color-focus: #2563eb`. Against `--color-bg: #ffffff`, this is ~4.6:1 — well above the 3:1 non-text minimum. No fix needed.

- [x] **Task 5 — Verify contrast ratios** (AC: #3)
  - [x] 5.1 Current color palette analysis (all against `--color-bg: #ffffff`):
    - `--color-text` (#1a1a1a): ~16.0:1 — passes 4.5:1 text
    - `--color-muted` (#6b6b6b): ~5.7:1 — passes 4.5:1 text (used for completed text, placeholders, empty state, delete button text)
    - `--color-error` (#b91c1c): ~5.5:1 — passes 4.5:1 text
    - `--color-focus` (#2563eb): ~4.6:1 — passes 3:1 non-text (focus outline)
    - Input border `--color-muted` (#6b6b6b): ~5.7:1 — passes 3:1 non-text
  - [x] 5.2 Completed-todo text: `--color-muted` (#6b6b6b) on #ffffff = ~5.7:1. Passes 4.5:1 even when dimmed.
  - [x] 5.3 `.todo__delete:disabled` uses `opacity: 0.5` which reduces effective contrast. WCAG explicitly exempts disabled controls from contrast requirements (WCAG SC 1.4.3 exception). No fix needed.
  - [x] 5.4 If axe-core flags any contrast issue not caught by this analysis, fix by adjusting the relevant CSS variable.

- [x] **Task 6 — Verify non-color status indicators** (AC: #4)
  - [x] 6.1 **Completed todos:** Two channels confirmed:
    - Channel 1: `text-decoration: line-through` (visual/typographic)
    - Channel 2: `aria-label` includes ", completed" (accessible name)
  - [x] 6.2 **Error states:** Text content ("Something went wrong...") + `role="alert"`. Color (#b91c1c) is supplementary, not the sole indicator.
  - [x] 6.3 **Loading state:** Text "Loading..." + `role="status" aria-live="polite"`. Not color-dependent.
  - [x] 6.4 If any indicator is color-only, add a secondary channel (text, icon, or typographic treatment).

- [x] **Task 7 — Verify full keyboard loop** (AC: #5)
  - [x] 7.1 The existing components use semantic HTML that supports keyboard natively:
    - `<form onSubmit>` — Enter submits (FR13)
    - `<input type="checkbox">` — Space toggles (native)
    - `<button type="button">` — Enter/Space activates (native)
  - [x] 7.2 Write a keyboard-flow test in `accessibility.test.tsx` using `@testing-library/user-event`:
    - Render app with mocked todo data
    - `await user.tab()` — assert focus on input
    - Type text + Enter — assert todo created
    - Tab to checkbox → Space → assert toggled
    - Tab to delete → Enter → assert deleted
  - [x] 7.3 Verify no keyboard traps: Tab always moves forward, Shift-Tab always moves backward.

- [x] **Task 8 — Verify tap targets** (AC: #6)
  - [x] 8.1 Already fixed in Story 4.1. Verify CSS still has these minimum sizes:
    - `.todo__label`: `min-height: 44px` ✓
    - `.todo__delete`: `min-width: 44px; min-height: 44px` ✓
    - `.new-todo-form__input`: `min-height: 44px` ✓
    - `.todo-list__error button`: `min-height: 44px; min-width: 44px` ✓
  - [x] 8.2 If any have been removed or changed, restore them.

- [x] **Task 9 — Typecheck + test + build** (AC: #7)
  - [x] 9.1 `pnpm --filter @todo/web typecheck` exits 0.
  - [x] 9.2 `pnpm --filter @todo/web test` — ALL tests pass including new axe-core tests, zero accessibility violations.
  - [x] 9.3 `pnpm --filter @todo/web build` exits 0.
  - [x] 9.4 `pnpm typecheck && pnpm test && pnpm build` (root level) — all pass, no regressions.

## Dev Notes

### Architecture compliance (what the dev agent MUST honor)

- **Testing framework (architecture.md Section Testing):** Vitest + React Testing Library for frontend. New axe tests use the same stack with `vitest-axe` or `jest-axe` as the only new devDependency.
- **Test co-location (architecture.md Section Structure Patterns):** Tests are `*.test.ts(x)` next to the module under test. The new `accessibility.test.tsx` in `src/` is a whole-app test (like `App.test.tsx` would be) — this is acceptable.
- **Styling (architecture.md Section Frontend Architecture / Styling):** All CSS in `apps/web/src/styles.css`. No new CSS files. Contrast fixes adjust CSS variable values in `:root`.
- **Flat structure (architecture.md Section Structure Patterns):** No new directories. One new test file only.
- **Component changes must be minimal:** If ARIA attributes need adjustment, change only the specific attribute. Do not refactor component structure, extract helpers, or add new abstractions.
- **NFR19 (no speculative scaffolding):** Do not add accessibility utilities, custom hooks, helper functions, or wrapper components beyond what's needed for the axe tests and specific fixes.
- **Module boundaries (architecture.md Section Architectural Boundaries):** `queries.ts` is the only TanStack Query consumer. `api.ts` is the only `fetch` caller. Do not violate these boundaries for test setup — use fetch mocking consistent with existing test patterns.

### Previous Story Intelligence (Story 4.1)

- **Only `styles.css` was modified in 4.1** — two media queries added (480px narrow, 1024px desktop), tap targets fixed on `.new-todo-form__input` and `.todo-list__error button`.
- **Story 4.1 is in "review" status.** Its CSS changes may or may not be committed. Check `git status` before starting. If 4.1 changes are present but uncommitted, commit them first (e.g., `git add apps/web/src/styles.css && git commit -m "feat(web): responsive design pass at 360 px and 1024 px+"`) before proceeding with this story. Do not work on top of uncommitted changes from a prior story.
- **41 tests currently pass** (26 API + 15 web). New axe tests will increase the web count.
- **Bundle size (from 4.1):** CSS 2.27 KB (0.84 KB gz), JS 231.29 KB (71.74 KB gz) — well under 150 KB budget. Adding `vitest-axe` as devDep does not affect production bundle.
- **BEM naming convention** is established: `.block__element`, `.block--modifier`. Follow it for any new CSS classes.
- **CSS variables** are defined at `:root` and used everywhere. Adjust variable values for contrast fixes, never hardcode hex values inline.

### Current accessibility state (precise codebase analysis)

**Already compliant (verified by reading source):**

| Concern | Current Implementation | Status |
|---|---|---|
| Semantic HTML | `<main>`, `<h1>`, `<form>`, `<label>`, `<ul>`, `<li>`, `<input type="checkbox">`, `<button>` | OK |
| Document language | `<html lang="en">` in `index.html` | OK |
| Form label | `<label htmlFor="new-todo-input" className="sr-only">New todo</label>` | OK |
| Checkbox accessible name | `aria-label={\`${todo.text}${todo.completed ? ', completed' : ''}\`}` | OK |
| Delete button accessible name | `aria-label={\`Delete: ${todo.text}\`}` | OK |
| Error announcements | `role="alert"` on `.todo__error` and `.new-todo-form__error` | OK |
| Loading announcement | `role="status" aria-live="polite"` on loading `<p>` | OK |
| Screen-reader utility | `.sr-only` class in `styles.css` | OK |
| Focus indicators | `:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }` | OK |
| Non-color completion | Strikethrough (`text-decoration: line-through`) + aria-label ", completed" | OK |
| Tap targets | All interactive elements >= 44x44 CSS px (verified/fixed in 4.1) | OK |

**Contrast ratios (pre-audit analysis, all against #ffffff background):**

| Element | Color | Ratio | Requirement | Pass? |
|---|---|---|---|---|
| Body text | `--color-text` #1a1a1a | ~16.0:1 | >= 4.5:1 text | Yes |
| Completed/muted text | `--color-muted` #6b6b6b | ~5.7:1 | >= 4.5:1 text | Yes |
| Error text | `--color-error` #b91c1c | ~5.5:1 | >= 4.5:1 text | Yes |
| Focus outline | `--color-focus` #2563eb | ~4.6:1 | >= 3:1 non-text | Yes |
| Input border | `--color-muted` #6b6b6b | ~5.7:1 | >= 3:1 non-text | Yes |
| Disabled button | `--color-muted` + opacity: 0.5 | ~2.0:1 | Exempt (disabled) | N/A |

**Potential axe-core findings to watch for:**

1. **`<label>` wrapping `<input>` that also has `aria-label`:** The checkbox `<input>` is inside a `<label>` AND has its own `aria-label`. The `aria-label` takes precedence per spec, providing the correct accessible name. This is valid ARIA but axe may warn about multiple labelling mechanisms. If flagged, the fix is to either remove the wrapping `<label>` element and use a `<span>` instead (keeping the `aria-label` on the checkbox), or restructure to use `aria-labelledby`.
2. **`autoFocus` attribute on new-todo input:** axe-core may flag this. It's intentional per FR13 (keyboard-first). If flagged as a violation (not just best-practice warning), assess whether to add a justification comment or adjust behavior.
3. **Color-contrast for `accent-color` on checkboxes:** Browser-rendered checkbox with `accent-color: var(--color-focus)` — axe may not be able to evaluate this since it depends on browser rendering. Verify visually.
4. **`<p>` as direct child of `<ul>` error:** Verify the list error rendering doesn't nest block elements improperly.

### Existing test patterns (follow these exactly)

From `apps/web/src/components/TodoList.test.tsx` and siblings — the existing tests use:
- `import { renderWithClient } from '../test-utils';` for rendering with QueryClient
- `vi.spyOn(globalThis, 'fetch')` for mocking API calls
- `import { screen, waitFor } from '@testing-library/react';`
- `import userEvent from '@testing-library/user-event';`
- Tests await UI states with `waitFor` or `screen.findByText`

Follow the same patterns in the new accessibility test file.

### Git Intelligence

Recent commits:
- `e9dda47` feat: complete epics 2-3 — create form, PATCH/DELETE API, toggle, and delete UI
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs
- `4734f60` feat(web): list rendering
- `378f253` feat(api): add todos table, GET /api/v1/todos, and error envelope
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton

All epics 1-3 complete. Story 4.1 (responsive) is in review. Story 4.1 only modified `styles.css` — the responsive media queries from 4.1 will be present in the file when this story starts.

### Project Structure Notes

- No drift between architecture.md and the current codebase.
- `.sr-only` class already exists in `styles.css` — reuse it if needed.
- `test-utils.tsx` provides `renderWithClient` and `createTestQueryClient` — use them.
- `test-setup.ts` registers `@testing-library/jest-dom/vitest` matchers — extend it with axe matchers.
- No `App.test.tsx` currently exists — `accessibility.test.tsx` fills this gap for whole-app testing.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — Accessibility execution: semantic elements, `:focus-visible` styles, contrast palette, strikethrough + aria-label, tap targets >= 44px, axe-core verification.
- [Source: _bmad-output/planning-artifacts/architecture.md#Implementation-Patterns] — Testing: Vitest + RTL, co-located tests.
- [Source: _bmad-output/planning-artifacts/architecture.md#Structure-Patterns] — Flat structure, no per-feature folders.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-4.2] — Full acceptance criteria for WCAG 2.1 AA audit.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR10] — App meets WCAG 2.1 AA for entire v1 surface.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR11] — All interactive elements keyboard operable.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR12] — Focus indicators visible, meet AA contrast.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR13] — Text >= 4.5:1; non-text >= 3:1.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR14] — Completion via non-color channel.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR15] — Tap targets >= 44x44 CSS px.
- [Source: _bmad-output/planning-artifacts/prd.md#FR27] — WCAG 2.1 AA for keyboard, focus, contrast, semantics.
- [Source: _bmad-output/planning-artifacts/prd.md#FR28] — Completion conveyed beyond color alone.
- [Source: _bmad-output/planning-artifacts/prd.md#Accessibility-Posture] — WCAG 2.1 AA target; deferred: full screen-reader audit with AT testers.
- [Source: apps/web/src/styles.css] — CSS with variables, media queries, focus-visible, .sr-only, BEM classes.
- [Source: apps/web/src/components/TodoItem.tsx] — Checkbox with state-reflective aria-label, delete button with aria-label, role="alert" on errors.
- [Source: apps/web/src/components/TodoList.tsx] — Loading (role="status" aria-live="polite"), error (role="alert"), empty state.
- [Source: apps/web/src/components/NewTodoForm.tsx] — label with sr-only + htmlFor, placeholder, autoFocus.
- [Source: apps/web/src/App.tsx] — `<main id="app-root"><h1>todo</h1><NewTodoForm /><TodoList /></main>`.
- [Source: apps/web/index.html] — `<html lang="en">`, `<meta name="viewport">`.
- [Source: apps/web/src/test-setup.ts] — Current: `@testing-library/jest-dom/vitest` + cleanup.
- [Source: apps/web/src/test-utils.tsx] — `renderWithClient`, `createTestQueryClient` wrappers.
- [Source: _bmad-output/implementation-artifacts/4-1-responsive-design-pass-at-360-px-and-1024-px.md] — Previous story: tap targets fixed, responsive pass, 41 tests, bundle well under budget.

## Change Log

- 2026-04-16: WCAG 2.1 AA audit — added axe-core tests (4 states), focus-order test, keyboard-flow test, vitest-axe type augmentation. Zero violations found. All 47 tests pass (26 API + 21 web).

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- TypeScript error: `vitest-axe` augments outdated `Vi` namespace; fixed by adding `declare module 'vitest'` augmentation in `test-setup.ts` with correct `Assertion<T>` generic parameter.

### Completion Notes List

- Task 1: Installed `vitest-axe` v0.1.0 as devDependency; extended `test-setup.ts` with `expect.extend(matchers)` and Vitest module augmentation for `toHaveNoViolations` type. All 15 existing tests still pass.
- Task 2: Created `accessibility.test.tsx` with 4 axe-core tests (empty, populated, form error, list error states) targeting WCAG 2.1 AA rules (`wcag2a`, `wcag2aa`, `wcag21aa`). Used same fetch-mock pattern as existing tests.
- Task 3: Zero axe violations found — no fixes needed. No rules disabled.
- Task 4: No `tabIndex` attributes in codebase. Focus-order test verifies: input → checkbox → delete per todo in visual order. Focus-visible outline at 4.6:1 passes 3:1 non-text minimum.
- Task 5: All contrast ratios verified passing. Text: 16.0:1 (body), 5.7:1 (muted/completed), 5.5:1 (error). Non-text: 4.6:1 (focus), 5.7:1 (borders). Disabled controls exempt per WCAG SC 1.4.3.
- Task 6: Non-color indicators verified: completed = strikethrough + aria-label; errors = text + role="alert"; loading = text + role="status" aria-live="polite".
- Task 7: Keyboard-flow test covers create → toggle → delete using only keyboard. Semantic HTML provides native keyboard support. No keyboard traps.
- Task 8: All tap targets >= 44x44 CSS px verified in styles.css (from Story 4.1).
- Task 9: `pnpm typecheck && pnpm test && pnpm build` — all pass. 47 tests (26 API + 21 web), zero regressions.

### File List

- apps/web/src/accessibility.test.tsx (new) — axe-core audit tests, focus-order test, keyboard-flow test
- apps/web/src/test-setup.ts (modified) — added vitest-axe matchers and Vitest module augmentation
- apps/web/package.json (modified) — added vitest-axe devDependency
