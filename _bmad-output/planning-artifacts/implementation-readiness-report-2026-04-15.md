---
stepsCompleted:
  - step-01-document-discovery
  - step-02-prd-analysis
  - step-03-epic-coverage-validation
  - step-04-ux-alignment
  - step-05-epic-quality-review
  - step-06-final-assessment
filesIncluded:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/epics.md
  - _bmad-output/planning-artifacts/product-brief.md
---

# Implementation Readiness Assessment Report

**Date:** 2026-04-15
**Project:** todo

## Document Inventory

| Type | Path | Format | Notes |
|---|---|---|---|
| PRD | `_bmad-output/planning-artifacts/prd.md` | Whole | Authoritative |
| Architecture | `_bmad-output/planning-artifacts/architecture.md` | Whole | Authoritative |
| Epics & Stories | `_bmad-output/planning-artifacts/epics.md` | Whole | Authoritative |
| Product Brief | `_bmad-output/planning-artifacts/product-brief.md` | Whole | Supplementary |
| UX Design | — | — | ⚠️ **Missing** — will impact Step 4 |

**Duplicates:** None detected.
**Confirmation:** User selected [C] Continue; proceeding without a separate UX document (UX posture is embedded inside PRD/Architecture for this project).

---

## PRD Analysis

### Functional Requirements

**Todo Management**
- **FR1:** A user can create a todo by providing a short text description.
- **FR2:** A user can view the complete list of all todos, both active and completed.
- **FR3:** A user can mark an active todo as completed.
- **FR4:** A user can revert a completed todo back to active.
- **FR5:** A user can delete a todo, regardless of its completion status.

**List Presentation**
- **FR6:** The todo list is ordered with the most recently created items first.
- **FR7:** Completed todos are visually distinguishable from active todos at a glance.
- **FR8:** When no todos exist, the application presents an empty state that explains the list is empty and invites the user to add one.
- **FR9:** While the initial todo list is being loaded, the application presents a loading state.

**State Persistence**
- **FR10:** Todo state persists across page refreshes, browser close/reopen, and independent tabs on the same machine.
- **FR11:** A todo's metadata includes at minimum its text content, completion status, and creation timestamp; this metadata is preserved across sessions.
- **FR12:** The backend is the authoritative source of todo state; the frontend reconciles with it.

**Interaction Model**
- **FR13:** A user can add a todo using only the keyboard (no mouse or touch required to submit).
- **FR14:** Any action the user takes (add, toggle, delete) produces an immediate visible change in the UI, independent of the server round-trip.
- **FR15:** A user can complete the full create / toggle / delete loop using only keyboard input.

**Error Handling & Recovery**
- **FR16:** When a create, toggle, or delete operation fails to persist on the server, the application surfaces an inline, non-blocking error message that identifies which todo and which operation failed.
- **FR17:** When a create operation fails, the text the user typed is preserved and available for retry.
- **FR18:** A failure affecting one todo does not prevent the user from interacting with other todos on the list.
- **FR19:** The application does not expose raw server errors, stack traces, or internal identifiers to the user.

**API Contract**
- **FR20:** The backend exposes a capability to create a new todo and returns the resulting todo's persistent identity.
- **FR21:** The backend exposes a capability to list all todos in a well-defined order.
- **FR22:** The backend exposes a capability to update the completion status of a specific todo.
- **FR23:** The backend exposes a capability to delete a specific todo.
- **FR24:** The backend confirms durable persistence of any mutation before returning a success response.
- **FR25:** The backend returns errors as structured responses containing at minimum a machine-readable code and a user-safe message.

**Presentation & Access**
- **FR26:** The application renders correctly and is fully functional at a minimum viewport width of 360 px and at widths of 1024 px and above.
- **FR27:** All interactive elements meet WCAG 2.1 Level AA requirements for keyboard operability, focus visibility, contrast, and semantic markup.
- **FR28:** Completion status is conveyed through more than color alone.

**Total FRs: 28**

### Non-Functional Requirements

**Performance**
- **NFR1:** User-visible feedback on any user action (add, toggle, delete) occurs within 100 ms of the input event, independent of server round-trip latency.
- **NFR2:** Backend p95 latency for every CRUD endpoint is under 50 ms in a local development environment.
- **NFR3:** First meaningful paint on a cold load, with a list of up to 100 todos and a 4G connection, is under 1.5 s.
- **NFR4:** Frontend production bundle size (JS + CSS, gzipped) is under 150 KB.

**Reliability**
- **NFR5:** A successful (2xx) response to any mutating backend request implies the change is durable in persistent storage.
- **NFR6:** User data is not lost, corrupted, or silently dropped on any single-component failure in the request path (frontend crash, network failure, server error).
- **NFR7:** The application remains usable for unaffected todos when a mutation on a single todo fails.
- **NFR8:** The application survives a hard page refresh and an API restart with full user-visible state consistency.
- **NFR9:** User-typed input that has not yet been persisted is preserved through transient failures and presented back to the user for retry.

**Accessibility**
- **NFR10:** The application meets WCAG 2.1 Level AA for its entire v1 surface.
- **NFR11:** All interactive elements are operable by keyboard alone, including add, toggle, and delete.
- **NFR12:** Focus indicators are visible on all focusable elements and meet WCAG 2.1 AA contrast requirements.
- **NFR13:** Text meets a minimum contrast ratio of 4.5:1; non-text UI components and state indicators meet 3:1.
- **NFR14:** Completion state is conveyed through at least one channel in addition to color (for example, typographic treatment, accessible name, or icon).
- **NFR15:** Tap targets on touch devices are at least 44×44 CSS pixels.

**Maintainability**
- **NFR16:** A reviewer unfamiliar with the project can read the repository and form an accurate mental model of the full architecture within 30 minutes.
- **NFR17:** The project can be brought from a fresh clone to a running, fully-functional local environment with a single documented command or a minimal, automated setup.
- **NFR18:** Deployment to a hosted environment is achievable with a single command or a minimal hosted-platform configuration.
- **NFR19:** The codebase contains no scaffolding (authentication middleware, user models, feature flags, sync layers, abstractions for speculative Phase 2/3 features) that is not exercised by an FR in this document.
- **NFR20:** The API contract is stable enough that adding authentication or multi-user support in a future phase does not require changing existing endpoint shapes.

**Security**
- **NFR21:** In any hosted deployment, the application is served over HTTPS.
- **NFR22:** The backend does not return server stack traces, internal identifiers, or raw exception messages to the client.
- **NFR23:** The backend validates and sanitizes all input before persistence; stored content is never interpreted as HTML or code when rendered.
- **NFR24:** No credentials, tokens, or environment secrets are hardcoded in the repository or embedded in the frontend bundle.

**Total NFRs: 24** (Scalability and Integration NFRs are explicitly deferred.)

### Additional Requirements / Constraints

- **Classification:** Greenfield web_app, low complexity, SPA frontend + thin REST JSON backend, single-user / single-tenant v1, no authentication.
- **Browser support:** Latest two major versions of Chrome, Firefox, Safari, Edge; no IE, no polyfill strategy beyond framework defaults.
- **Rendering model:** SPA only — no SSR/hydration/per-route HTML.
- **Persistence posture:** Durable server-side store; engine deferred to architecture.
- **State sync:** Not real-time — no websockets / SSE in v1.
- **API versioning:** v1 paths must be structured so `/v2` does not break `/v1`; contract must not assume/leak user identity.
- **SEO:** Not applicable (`<title>` + meta description only).
- **Risk-driven constraints (explicitly called out by PRD):**
  - No speculative Phase 2/3 scaffolding (reiterated as NFR19).
  - Optimistic-UI reconciliation must be tested with deliberate failure injection.
  - Accessibility is per-story acceptance, not a pre-launch checklist.
- **Out-of-scope journeys:** Admin, Support, API-consumer — deliberately omitted.

### PRD Completeness Assessment (initial)

- Structured with clear FR/NFR numbering and traceable cross-references (e.g. Success Criteria → FR/NFR IDs). **Strength.**
- All three user journeys map cleanly to the MVP capability list. **Strength.**
- Explicit out-of-scope and explicitly-deferred sections reduce ambiguity. **Strength.**
- No UX design document found — visual details (component layout, specific empty/error-state copy, icon/affordance language) are distributed across PRD prose rather than centralized. **Minor risk for Step 4 alignment.**
- NFR19's "no unused scaffolding" rule is subjective and will require human judgement at review time — worth watching in Step 5 story-quality review.

Deeper coverage validation (FR→Epic→Story traceability, gaps, duplicates) proceeds in Step 3.

---

## Epic Coverage Validation

**Epic structure:** 4 epics, 13 stories total.

- **Epic 1 — Foundation & Viewing Todos** (3 stories: 1.1 Bootstrap, 1.2 Backend list + error envelope, 1.3 Frontend list + states)
- **Epic 2 — Capturing Todos** (2 stories: 2.1 Backend POST, 2.2 Frontend create w/ optimistic UI)
- **Epic 3 — Managing Todos** (3 stories: 3.1 Backend PATCH/DELETE, 3.2 Frontend toggle, 3.3 Frontend delete)
- **Epic 4 — Production-Quality Surface** (5 stories: 4.1 Responsive, 4.2 WCAG audit, 4.3 Bundle+perf, 4.4 Persistence/reliability, 4.5 Docker+README)

The epics document includes a pre-built FR Coverage Map. I have independently verified each FR against the actual story acceptance criteria.

### FR Coverage Matrix

| FR | PRD Requirement (abridged) | Epic/Story Coverage | Status |
|---|---|---|---|
| FR1 | Create todo with text | E2 S2.1 (backend POST) + S2.2 (frontend form) | ✅ Covered |
| FR2 | View complete list | E1 S1.2 (GET endpoint) + S1.3 (list render) | ✅ Covered |
| FR3 | Mark active→completed | E3 S3.1 (backend PATCH) + S3.2 (frontend toggle) | ✅ Covered |
| FR4 | Revert completed→active | E3 S3.1 (bidirectional PATCH) + S3.2 (revert click) | ✅ Covered |
| FR5 | Delete any todo | E3 S3.1 (backend DELETE) + S3.3 (frontend delete) | ✅ Covered |
| FR6 | Order by recency (newest first) | E1 S1.2 (`ORDER BY created_at DESC`) + S1.3 (assertion) | ✅ Covered |
| FR7 | Completed visually distinct | E1 S1.3 (seed color) + E3 S3.2 (strikethrough) | ✅ Covered |
| FR8 | Empty state copy + CTA | E1 S1.3 (explicit empty-state branch) | ✅ Covered |
| FR9 | Loading state on initial fetch | E1 S1.3 (`isPending` branch) | ✅ Covered |
| FR10 | Persistence across refresh/close/tabs | E1 S1.2 (DB_PATH foundation) + E4 S4.4 (verification) | ✅ Covered |
| FR11 | Metadata (text/completed/createdAt) preserved | E1 S1.2 (schema) + E2 S2.1 (write path) | ✅ Covered |
| FR12 | Backend authoritative | E1 S1.2 + S1.3 (TanStack reconciliation posture) | ✅ Covered |
| FR13 | Keyboard-only add (Enter submits) | E2 S2.2 (native `<form onSubmit>`) | ✅ Covered |
| FR14 | Instant visible change on action | E2 S2.2 (create optimistic) + E3 S3.2/S3.3 (toggle/delete optimistic) | ✅ Covered |
| FR15 | Full keyboard CRUD loop | E3 S3.3 (explicit keyboard-only loop AC) | ✅ Covered |
| FR16 | Inline non-blocking error identifies item+op | E2 S2.2 (create) + E3 S3.2/S3.3 (toggle/delete) | ✅ Covered |
| FR17 | Create input preserved on failure | E2 S2.2 (clear on `onSuccess` only) | ✅ Covered |
| FR18 | Per-item failure isolation | E3 S3.2/S3.3 (cross-item isolation tests) | ✅ Covered |
| FR19 | No raw server errors exposed | E2 S2.2 + E3 S3.2 (`errorMessages.ts` mapping) | ✅ Covered |
| FR20 | Backend create returns identity | E2 S2.1 (201 + UUIDv7) | ✅ Covered |
| FR21 | Backend list in defined order | E1 S1.2 (GET `{ todos: [...] }`) | ✅ Covered |
| FR22 | Backend toggle completion | E3 S3.1 (PATCH) | ✅ Covered |
| FR23 | Backend delete by id | E3 S3.1 (DELETE 204) | ✅ Covered |
| FR24 | Durable before 2xx | E1 S1.2 + E2 S2.1 + E3 S3.1 (synchronous `better-sqlite3`) | ✅ Covered |
| FR25 | Structured error envelope | E1 S1.2 (envelope scaffold) + E2 S2.1 (first real VALIDATION_ERROR) | ✅ Covered |
| FR26 | Responsive 360 px + 1024 px | E4 S4.1 (explicit breakpoint pass) | ✅ Covered |
| FR27 | WCAG 2.1 AA across interactive | E4 S4.2 (audit + fixes) | ✅ Covered |
| FR28 | Non-color status conveyance | E3 S3.2 (aria-label + strikethrough) + E4 S4.2 (audit) | ✅ Covered |

### NFR Coverage Matrix (bonus — done for thoroughness)

| NFR | Topic | Coverage | Status |
|---|---|---|---|
| NFR1 | <100 ms feedback | E2 S2.2 + E3 S3.2/S3.3 (explicit AC) | ✅ |
| NFR2 | Backend p95 <50 ms local | **No story asserts latency measurement** | ⚠️ **Gap** |
| NFR3 | FMP <1.5 s on 4G | E4 S4.3 (documented Lighthouse procedure) | ✅ |
| NFR4 | Bundle <150 KB gz | E4 S4.3 (`bundle-check` script w/ non-zero exit) | ✅ |
| NFR5 | 2xx implies durable | E1 S1.2 + E2 S2.1 + E3 S3.1 | ✅ |
| NFR6 | No data loss on component failure | E4 S4.4 (restart scenario) | ✅ |
| NFR7 | Other todos usable during single-item fail | E3 S3.2/S3.3 (isolation tests) | ✅ |
| NFR8 | Survives hard refresh + API restart | E4 S4.4 | ✅ |
| NFR9 | Unsaved input preserved through failure | E2 S2.2 + E4 S4.4 | ✅ |
| NFR10 | WCAG 2.1 AA whole surface | E4 S4.2 (axe-core audit) | ✅ |
| NFR11 | Keyboard operable | E3 S3.2/S3.3 + E4 S4.2 | ✅ |
| NFR12 | Visible focus indicators | E1 S1.3 seed + E3 + E4 S4.2 | ✅ |
| NFR13 | Contrast 4.5:1 / 3:1 | E3 S3.2 + E4 S4.2 | ✅ |
| NFR14 | Non-color state | E3 S3.2 + E4 S4.2 | ✅ |
| NFR15 | 44×44 tap targets | E3 S3.2/S3.3 + E4 S4.1/S4.2 | ✅ |
| NFR16 | 30-min mental model | E4 S4.5 (README arch overview) | ✅ |
| NFR17 | Single-command local setup | E1 S1.1 (`pnpm install && pnpm dev`) + E4 S4.5 (README) | ✅ |
| NFR18 | Single-command deploy | E4 S4.5 (`docker compose up -d`) | ✅ |
| NFR19 | No speculative scaffolding | E1 S1.1 + E2 S2.2 + E4 S4.5 (final audit) | ✅ |
| NFR20 | API stable for future auth | E1 S1.2 (`/api/v1/` prefix from day one) | ✅ (implicit — no dedicated audit story) |
| NFR21 | HTTPS in hosted deploy | E4 S4.5 (README reverse-proxy contract) | ✅ |
| NFR22 | No stack traces / raw messages | E1 S1.2 + E2 S2.1 (NFR22 called out in AC) | ✅ |
| NFR23 | Validate/sanitize; no HTML interpretation | E2 S2.1 (TypeBox validation); **HTML/code-interpretation clause not explicitly tested** (relies on React default escaping) | ⚠️ **Partial gap** |
| NFR24 | No secrets in repo | E4 S4.5 (`.env.example` + gitignore check) | ✅ |

### Missing Requirements

**FR gaps:** **None.** All 28 FRs have explicit, traceable story-level acceptance criteria.

**NFR gaps (minor):**
- **NFR2 (backend p95 <50 ms local):** No story includes a latency measurement or assertion. Given the stack (synchronous `better-sqlite3`, single-process Fastify), this is likely to hold trivially, but there is no verifiable acceptance criterion.
  - **Recommendation:** Add a one-line AC to E4 S4.3 ("Bundle Budget & Performance Verification") — e.g., `pnpm --filter @todo/api test` includes a timed benchmark assertion for each CRUD endpoint under local conditions, OR document the measurement procedure in README alongside the Lighthouse run.
- **NFR23 rendering clause ("stored content is never interpreted as HTML or code when rendered"):** The backend validation half is covered in E2 S2.1. The frontend rendering half relies on React's default text-escaping behavior but is never explicitly asserted by an AC or test.
  - **Recommendation:** Add one XSS regression test in `apps/web/src/components/TodoList.test.tsx` (or equivalent) that creates a todo with content like `<img src=x onerror=alert(1)>` and asserts it renders as text — this could live inside either E3 S3.2 or E4 S4.2 (accessibility/safety audit story).

### Coverage Statistics

- **Total PRD FRs:** 28
- **FRs covered in epics:** 28
- **FR coverage percentage:** **100%** ✅

- **Total PRD NFRs:** 24
- **NFRs fully covered:** 22
- **NFRs with gaps:** 2 (NFR2, NFR23 partial)
- **NFR coverage percentage:** **~92%** (22/24 with explicit verification; 2 have partial or implicit-only coverage)

**Verdict:** FR coverage is complete and the epic structure is sound. Two minor NFR verification gaps are easy to close with acceptance-criteria additions during story refinement — they do not block implementation readiness.

---

## UX Alignment Assessment

### UX Document Status

**Not Found** — no `*ux*.md` document exists in `_bmad-output/planning-artifacts/`.

UX/UI is clearly **implied** (this is a user-facing web app with strong opinions about empty/loading/error states, accessibility, responsive behavior, and optimistic UI). The absence of a standalone UX doc is explicitly acknowledged in both:

- `prd.md` §Accessibility Posture / §Responsive & Touch Posture — distributes UX requirements across FR26–FR28 and NFR10–NFR15.
- `epics.md` §UX Design Requirements — "_No standalone UX Design document exists for this project. UX-related work items are fully captured by FR26–FR28 ... and NFR10–NFR15._"

This is a **deliberate decision**, not an oversight: the app's UI surface is too small to justify a separate UX artifact. UX requirements are treated as in-line acceptance criteria on the relevant stories.

### UX ↔ PRD Alignment

Because there is no standalone UX document, this reduces to: *"does the PRD specify enough UX to unblock implementation?"*

| UX Concern | PRD Source | Coverage |
|---|---|---|
| Empty state copy + affordance | PRD §User Journeys (Journey 1) + FR8 | ✅ Captured (example copy given: *"Nothing to do. Add your first task."*) |
| Loading state | FR9 + Journey 2 | ✅ Captured |
| Error state (inline, per-item, non-blocking) | FR16–FR19 + Journey 3 | ✅ Captured (strong — three failure scenarios walked through) |
| Completion visual treatment | FR7 + FR28 + NFR14 | ✅ Captured (strikethrough + aria-label; "more than color alone") |
| Responsive behavior | FR26 (360 px / 1024 px) | ✅ Captured with explicit pixel breakpoints |
| Keyboard interaction model | FR13, FR15, NFR11 | ✅ Captured (Enter-to-add is first-class, Tab/Space/Enter loop) |
| Focus indicators | NFR12 | ✅ Captured |
| Tap targets | NFR15 (44×44) | ✅ Captured |
| Color / contrast | NFR13 (4.5:1 / 3:1) | ✅ Captured as numerical thresholds |
| Brand / visual identity | — | ⚠️ Not defined (intentional — this is a reference artifact, not a branded product) |
| Information architecture (navigation) | — | N/A (single view, no navigation) |
| Iconography / micro-copy | Partial (Journey 1 / 2 / 3 prose) | ⚠️ Left to implementer judgement (copy for error messages is authored in `errorMessages.ts` per E2 S2.2) |

**Verdict:** PRD provides sufficient UX specification for this minimal-surface app. No misalignment between PRD prose and what the stories commit to build.

### UX ↔ Architecture Alignment

| UX Requirement | Architecture Support |
|---|---|
| Instant feedback (<100 ms, NFR1) | ✅ Optimistic UI pattern codified in `queries.ts` boundary (architecture §Frontend Architecture + §Communication Patterns) |
| Loading / empty / error states as first-class | ✅ `TodoList` component spec handles 4 states (loading/empty/populated/error) per architecture §Frontend Architecture |
| Bundle budget <150 KB gzipped (NFR4) | ✅ Styling choice "plain CSS + CSS variables in single `styles.css`, no UI component library" (architecture §Styling) is deliberately chosen to respect the budget |
| WCAG 2.1 AA (NFR10) | ✅ Architecture §Accessibility Execution — "semantic HTML, labeled `<input>`, real `<input type=checkbox>`, real `<button>`, `:focus-visible`, contrast-aware palette" |
| Responsive 360/1024 px (FR26) | ✅ Plain CSS media queries in `styles.css` (architecture §Frontend Architecture / Styling) |
| Per-item error isolation (FR18) | ✅ Architecture §Communication Patterns — optimistic `onMutate`/`onError`/`onSuccess` pattern snapshots + rolls back on a per-item basis |
| Input preservation through failure (FR17, NFR9) | ✅ Architecture explicitly calls out: input clears in `onSuccess` only, never earlier |
| No CORS / single origin (supports simple deployment UX) | ✅ Architecture §Integration Points — Fastify serves `apps/web/dist` via `@fastify/static` |

**Verdict:** Architecture fully supports the UX posture. No ambiguities: styling, component boundaries, and accessibility execution are all prescriptive enough for implementation without guesswork.

### Alignment Issues

**None critical.** The minor observations below do not gate implementation:

1. **Error message copy is authored incrementally.** `errorMessages.ts` starts in Epic 2 with just the codes create surfaces (`VALIDATION_ERROR`, `INTERNAL_ERROR`, network fallback) and is extended story-by-story (`NOT_FOUND` added in E3 S3.2). This is correct under NFR19 but depends on developer discipline to keep the coverage complete. → **Watch in Step 5.**
2. **Empty-state and inline-error copy is exemplified (*"Nothing to do. Add your first task."*) but not formally locked.** Implementer has latitude — acceptable for a reference-artifact project; would be a gap in a branded product.
3. **No visual mockup** exists, so "completed styling still meets 4.5:1 contrast" is a numeric constraint rather than a verifiable mockup-to-build match. The audit story (E4 S4.2) closes this with axe-core + manual contrast measurement.

### Warnings

- ⚠️ **Absence of a UX doc is acknowledged and acceptable for this scope.** The risk to track is *drift*: if a future scope expansion (Phase 2 auth, filtering, etc.) is planned, a UX document should be created before those epics rather than trying to backfill once stories are in flight.
- ⚠️ **"It looks like a tutorial" risk** (explicitly called out by PRD §Risk Mitigation). Because styling is hand-rolled with no component library, the visual polish is entirely at the implementer's discretion. E4 S4.1 (Responsive Design Pass) should be treated as the "make it look shipped, not like a starter template" story — its acceptance criteria cover functional correctness but do not include a subjective "this feels polished" gate. Consider adding a visual-review checkpoint at the end of E4.

---

## Epic Quality Review

Validating the epic structure against `create-epics-and-stories` best practices: user-value framing, epic independence, story sizing, forward-dependency prohibition, AC quality, and starter-template handling.

### A. Epic User-Value Check

| Epic | Title | User-Value Verdict |
|---|---|---|
| Epic 1 | Foundation & Viewing Todos | ✅ Title mixes "Foundation" (technical) with a user outcome, but the goal *"A visitor can open the app, see a populated list or first-class empty state"* is user-centric. The only non-user-facing story (S1.1 Bootstrap) is the **required starter-template story** per workflow §5A — allowed exception. |
| Epic 2 | Capturing Todos | ✅ Clean user-outcome framing: "product crosses from viewable to useful." |
| Epic 3 | Managing Todos | ✅ Clean user-outcome framing: "feature-complete as a CRUD todo app." |
| Epic 4 | Production-Quality Surface | 🟡 Title is hardening-oriented (the name suggests a "polish epic"), but each story inside delivers a concrete, testable user-visible promise (works on mobile, accessible, fast, durable, deployable). Not a purely-technical epic. Acceptable — the project's "Experience MVP" thesis explicitly frames polish as user value. |

### B. Epic Independence Check

Tested by walking: can Epic N run with only Epic 1…N−1 as context?

- **Epic 1 standalone:** ✅ A reviewer can clone, `pnpm dev`, and see the (seeded or empty) list with loading/empty/error states — no dependence on later epics.
- **Epic 2 uses only Epic 1:** ✅ Create flow extends the list/error-envelope infrastructure from Epic 1. No reference to toggle or delete.
- **Epic 3 uses only Epic 1 + 2:** ✅ Toggle/delete stories reference `TodoItem`, `queries.ts` boundary, and the list DOM — all established by Epics 1–2.
- **Epic 4 uses only Epic 1 + 2 + 3:** ✅ Responsive/a11y/bundle/reliability/deploy each target the full built surface from prior epics.

**No epic-level forward dependencies.** ✅

### C. Story Dependency Map (within-epic)

- **Epic 1:** S1.1 (bootstrap) → S1.2 (backend list + schema) → S1.3 (frontend list). Linear backward-only chain. ✅
- **Epic 2:** S2.1 (backend POST) → S2.2 (frontend create). Linear. ✅
- **Epic 3:** S3.1 (backend PATCH+DELETE) → S3.2 (frontend toggle) → S3.3 (frontend delete + keyboard-loop close). Note: S3.2 explicitly calls out that the delete affordance is *not yet wired* and leaves the implementer a choice ("placeholder slot or no delete button — whichever keeps 3.2 standalone"). This is a **well-managed internal dependency**, not a forward reference. ✅
- **Epic 4:** S4.1–S4.5 are largely parallelizable audits/polish passes against the full surface; no internal forward dependencies. ✅

### D. Acceptance Criteria Quality

**Strengths observed (consistent across all 13 stories):**
- ✅ **Given/When/Then BDD format** applied uniformly.
- ✅ Every story explicitly **names the module boundary** to prevent drift (`queries.ts`, `db.ts`, `errorMessages.ts`, `api.ts`) with "only this module imports X" clauses.
- ✅ **Happy path + error/boundary cases** are both covered (validation boundaries listed explicitly in S2.1; cross-item isolation tests required in S3.2/S3.3; NOT_FOUND in S3.1).
- ✅ **NFR19** (no speculative scaffolding) is audited at **three** distinct checkpoints: S1.1 (initial), S2.2 (`errorMessages.ts` codes limited to what's surfaced), S4.5 (final repository-wide audit).
- ✅ Module boundaries and test scopes are explicitly tied to AC assertions (e.g., "grep the codebase for `better-sqlite3` imports; only occurrences in `db.ts` + `schema.sql`").

**Weaknesses observed:** (all minor — none is critical)

| Severity | Location | Finding |
|---|---|---|
| 🟡 Minor | Story 3.2 | References "Epic 4 Story 4.3, full audit arrives in Epic 4 Story 4.3, but this story sets the pattern" in the NFR13/NFR15 AC — but Story 4.3 is the Bundle/Performance story; the WCAG/contrast audit is **Story 4.2**. **Correct this forward-pointer** to `S4.2`. |
| 🟡 Minor | Story 1.3 | Accepts *"at minimum: different color or text treatment — full typographic + aria treatment arrives in Epic 3"* for FR7 completed-state styling. The "minimum" bar is deliberately soft as a seed, but leaves room for a half-done Epic 1 deliverable. Acceptable because Story 3.2 owns the full implementation, but worth tightening the AC to "a visually-distinct treatment on completed rows, audited-in-full in S3.2." |
| 🟡 Minor | Story 3.2 | Leaves "TodoItem renders a placeholder button slot or no delete button until then; whichever keeps 3.2 standalone" as an implementer choice. This is fine for independence, but makes 3.2 acceptance slightly subjective. |
| 🟡 Minor | Story 4.1 (Responsive) | ACs are functional ("no horizontal scroll, all content fits, 44×44 hit areas") but lack a **subjective polish gate** to address the PRD's "looks like a tutorial" risk. Consider adding an AC: *"a visual review against a reference screenshot or peer review is documented before merge"*. |
| 🟡 Minor | Story 4.2 (WCAG audit) | ACs include VoiceOver/NVDA testing with the escape hatch *"or document why not"* — if the escape hatch is taken, the audit's "defensible not aspirational" promise weakens. Consider making screen-reader testing non-optional or specifying an acceptable alternative. |
| 🟡 Minor | Coverage | **NFR2 latency** not asserted in any story; **NFR23 frontend XSS clause** not explicitly tested. (Flagged already in Step 3; repeated here for the remediation log.) |
| 🟡 Minor | Story 2.2 / 3.2 | `errorMessages.ts` codes are added incrementally across stories. Depends on developer discipline to keep coverage complete. Consider adding a final "error-code-coverage audit" AC to S4.2 or S4.5. |

**No 🔴 Critical violations found.**
**No 🟠 Major issues found.**

### E. Starter-Template & Greenfield Checks

- **Architecture specifies a starter template?** Yes — `pnpm create vite@latest apps/web -- --template react-ts` + hand-rolled Fastify under pnpm workspaces.
- **Epic 1 Story 1 is the bootstrap story?** ✅ S1.1 "Monorepo Bootstrap & Running Skeleton" — includes clone, deps, scripts, `.env.example`, `.gitignore`, TypeScript strict config, healthcheck endpoint.
- **Greenfield project setup?** ✅ `pnpm install && pnpm dev` documented; NFR17/NFR18 explicitly covered by S1.1 + S4.5.
- **CI/CD stance?** No CI pipeline story — **deliberately deferred** per PRD and architecture ("No CI pipeline in v1 — typecheck + test + bundle-budget check deferred to post-v1"). Bundle-check script still shipped in S4.3 as a local pre-release gate. Consistent with NFR19.

### F. Database/Entity Creation Timing

- Architecture specifies `CREATE TABLE IF NOT EXISTS` executed on app startup, schema embedded at `apps/api/src/schema.sql`. ✅
- `todos` table is created **in Story 1.2** (the first story that needs it — the list endpoint). ✅ Not created upfront in S1.1 — S1.1 only bootstraps scaffolding.
- No premature table creation for future features (no `users`, no `sessions`). ✅

### G. Best-Practices Compliance Summary

| Criterion | Epic 1 | Epic 2 | Epic 3 | Epic 4 |
|---|---|---|---|---|
| Delivers user value | ✅* | ✅ | ✅ | ✅ |
| Functions independently | ✅ | ✅ (w/ E1) | ✅ (w/ E1+E2) | ✅ (w/ E1–E3) |
| Stories appropriately sized | ✅ | ✅ | ✅ | ✅ |
| No forward dependencies | ✅ | ✅ | ✅ | ✅† |
| DB tables created when needed | ✅ | ✅ | ✅ | ✅ |
| Clear acceptance criteria | ✅ | ✅ | ✅ | ✅ |
| Traceability to FRs maintained | ✅ | ✅ | ✅ | ✅ |

<sub>*S1.1 is the required starter-template bootstrap (allowed exception). †Minor typo: S3.2 points forward to "S4.3" where "S4.2" is meant.</sub>

### Quality Findings by Severity

#### 🔴 Critical Violations
**None.**

#### 🟠 Major Issues
**None.**

#### 🟡 Minor Concerns (remediation log)

1. **[epics.md S3.2]** Fix forward-pointer: "Epic 4 Story 4.3" → "Epic 4 Story 4.2" (WCAG audit).
2. **[NFR2]** Add an AC (likely to S4.3) that includes a timed assertion for each CRUD endpoint under local conditions, or document the measurement procedure.
3. **[NFR23]** Add an XSS-rendering regression test (likely to E3 S3.2 or E4 S4.2) that asserts stored content with HTML-like characters renders as text.
4. **[S4.1 Responsive]** Consider adding a subjective polish gate (peer/visual review) to address the PRD's "looks like a tutorial" risk.
5. **[S4.2 WCAG]** Tighten the screen-reader testing AC to remove the "or document why not" escape hatch.
6. **[S1.3 FR7]** Tighten the "minimum" completed-state styling bar to "visually distinct, full treatment in S3.2."
7. **[error-code audit]** Add a final "error-code-coverage audit" AC to S4.2 or S4.5 to ensure `errorMessages.ts` maps every code the app can surface.

---

## Summary and Recommendations

### Overall Readiness Status

## ✅ **READY** (with minor, non-blocking remediations recommended)

The PRD, Architecture, and Epic/Story artifacts for **todo** are internally consistent, mutually aligned, and detailed enough to begin implementation without guesswork. All 28 Functional Requirements have traceable story-level acceptance criteria. Epic structure satisfies independence, user-value, and starter-template best-practice rules. No critical or major defects were found.

### Issue Counts by Severity

| Severity | Count | Scope |
|---|---|---|
| 🔴 Critical | **0** | — |
| 🟠 Major | **0** | — |
| 🟡 Minor | **9 total** | 7 epic-quality findings + 2 NFR verification gaps |

### Critical Issues Requiring Immediate Action

**None.** Implementation may begin with Epic 1 Story 1.

### Recommended Pre-Implementation Tidy-Ups (all small, non-blocking)

Apply before or in parallel with Epic 1 Story 1 so they're in place when later epics come due:

1. **[epics.md S3.2 — typo fix]** Change the forward-pointer from "Epic 4 Story 4.3" to "Epic 4 Story 4.2" in the NFR13/NFR15 contrast/tap-target acceptance criterion. One-line edit.
2. **[NFR2 coverage]** Add an acceptance criterion (to E4 S4.3) that either asserts a timed CRUD latency benchmark under local conditions or documents a measurement procedure in the README. NFR2's p95 <50 ms promise is currently unverified.
3. **[NFR23 coverage]** Add one regression test (to E3 S3.2 or E4 S4.2) that creates a todo with HTML-like content (e.g. `<img src=x onerror=alert(1)>`) and asserts it renders as text. React's default escaping makes this trivially pass today, but an explicit test locks the behavior against future regressions.
4. **[S4.2 WCAG]** Tighten the screen-reader testing AC to remove the *"or document why not"* escape hatch — NFR10's "defensible, not aspirational" framing requires the test to actually run.
5. **[S4.1 Responsive — optional polish gate]** Add an AC for a visual/peer-review checkpoint to address the PRD's explicit "looks like a tutorial" risk. Without a subjective polish gate, the responsive story can pass while still looking like a framework starter.
6. **[S1.3 FR7]** Tighten "at minimum: different color or text treatment" to "visually distinct, with full typographic + aria treatment completed in S3.2." Keeps the seed minimal but prevents S1.3 from shipping a half-baked styling pass.
7. **[S4.2 or S4.5 — error-code audit]** Add an AC that audits `errorMessages.ts` to confirm it maps every error code the API can surface. Compensates for the deliberately incremental per-story authoring pattern.

### Key Strengths (Worth Preserving)

- **Every FR is traceable to a specific story + acceptance criterion.** The FR Coverage Map in `epics.md` is accurate.
- **Module boundaries are codified in acceptance criteria** (`queries.ts` only imports TanStack, `db.ts` is the only SQL module, `api.ts` is the only `fetch` caller). This is unusually disciplined and prevents architectural drift during implementation.
- **NFR19 (no speculative scaffolding) is audited at three checkpoints** (S1.1, S2.2, S4.5) — treats the "keep it minimal" promise as a continuous gate, not a one-time check.
- **Error-envelope contract is scaffolded early** (S1.2) and its "only one `setErrorHandler`" rule is a repeated AC — prevents the common anti-pattern of handlers doing their own `reply.code(400).send(...)`.
- **The full keyboard loop (FR15) has a dedicated AC** in S3.3 — it is not an afterthought tucked into other stories.
- **Starter template handling is correct**: S1.1 is the bootstrap story, tables are created when first needed (S1.2), no premature Phase 2/3 scaffolding.

### Final Note

This assessment identified **9 minor findings across 3 categories** (FR coverage, NFR verification, story-AC quality). **Zero critical and zero major issues.** Address the seven recommended tidy-ups opportunistically during story refinement — they are each one-line or one-test changes — and begin implementation with confidence starting at Epic 1 Story 1.

The planning artifacts set a high bar. The risk to manage during implementation is not gaps in the plan but adherence to the plan — specifically the anti-scaffolding rule (NFR19), the module-boundary rules (`queries.ts`, `db.ts`), and the incremental `errorMessages.ts` discipline. All three are testable at review time.

**Assessed by:** Claude (acting as expert PM, via bmad-check-implementation-readiness workflow)
**Date:** 2026-04-15
**Project:** todo
