---
stepsCompleted:
  - step-01-init
  - step-02-discovery
  - step-02b-vision
  - step-02c-executive-summary
  - step-03-success
  - step-04-journeys
  - step-05-domain
  - step-06-innovation
  - step-07-project-type
  - step-08-scoping
  - step-09-functional
  - step-10-nonfunctional
  - step-11-polish
  - step-12-complete
inputDocuments:
  - _bmad-output/planning-artifacts/product-brief.md
documentCounts:
  briefs: 1
  research: 0
  brainstorming: 0
  projectDocs: 0
workflowType: 'prd'
classification:
  projectType: web_app
  domain: general
  complexity: low
  projectContext: greenfield
  notes:
    - SPA-style frontend (instant UI updates)
    - Evergreen modern browsers
    - No SEO required
    - Not real-time; no multi-device sync in v1
    - WCAG 2.1 AA as baseline accessibility target
---

# Product Requirements Document - todo

**Author:** Gabrieleminafra
**Date:** 2026-04-15

## Executive Summary

**todo** is a full-stack web application for managing personal tasks, built as a **reference-quality demonstration artifact** rather than a competing productivity product. It targets a single user performing CRUD operations (create, view, complete, delete) on lightweight todo items — each a short description with completion status and creation timestamp — with no onboarding, no authentication, and no configuration required. Users land on a populated task list and act on it immediately.

The product solves a meta-problem rather than a user problem: it shows that a deliberately minimal scope, executed to production quality, produces a more complete product than a maximal scope executed partially. It serves as a showcase for clean full-stack implementation, architectural discipline, and UX polish at the smallest viable footprint.

### What Makes This Special

- **Speed is the headline feature.** No login, no spinner, no empty onboarding — the application is usable the instant it loads. UI updates are instantaneous on user action; perceived latency is treated as a correctness property, not a performance optimization.
- **Intentional restraint as product positioning.** The absence of accounts, priorities, deadlines, collaboration, and notifications is not an omission — it is the statement. The v1 ships what it needs and nothing else.
- **Production-grade polish at demo scope.** Empty, loading, and error states are first-class; responsive behavior across desktop and mobile, durable persistence across sessions, and graceful error handling on both tiers are non-negotiable despite the small feature surface.
- **Extensible without being over-engineered.** The architecture must not preclude future multi-user, authentication, or richer task metadata, but must not carry scaffolding for them either.

## Project Classification

- **Project Type:** Web application (full-stack, SPA-style frontend + HTTP API backend)
- **Domain:** General (personal productivity; no regulated or specialized vertical)
- **Complexity:** Low (standard CRUD, single-user, no auth in v1)
- **Project Context:** Greenfield

**Classification notes carried forward:** SPA frontend with instant UI feedback; evergreen modern browsers; no SEO; not real-time and no cross-device sync in v1; WCAG 2.1 AA as accessibility baseline.

## Success Criteria

Success criteria describe the outcomes the product must achieve. The quantitative thresholds that make these outcomes testable live in the Functional and Non-Functional Requirements sections and are referenced here rather than restated.

### User Success

- A first-time visitor can create, complete, and delete a todo without consulting documentation or a help affordance — and the application ships no help affordance by design.
- Every user action produces user-visible feedback that feels instantaneous, independent of server round-trip latency (see NFR1).
- Todo state persists across hard refresh, browser close/reopen, and independent tabs on the same machine (see FR10, NFR8).
- Completed and active todos are visually distinguishable at a glance (see FR7, NFR14).

### Business Success

This project's "business" value is demonstration effectiveness — todo is a reference artifact, not a market-facing product.

- The repository is usable as a reference implementation: code is readable, stack choices are defensible, deployment is trivial (see NFR17, NFR18).
- A reviewer unfamiliar with the project can form an accurate mental model of the full architecture quickly (see NFR16).
- The project functions as a credible demo of the end-to-end development methodology and stack it is built on.

### Technical Success

- Backend latency is low enough to be a non-factor in perceived UX (see NFR2).
- Zero data loss under normal operation: mutations are durable before the server confirms success (see NFR5, FR24).
- Graceful degradation: API failures surface inline, never crash the app, and never lose user input in progress (see NFR6, NFR7, NFR9).
- Responsive layout is fully functional at the defined mobile and desktop breakpoints (see FR26).
- WCAG 2.1 Level AA across the entire v1 surface (see NFR10–NFR15).

### Measurable Outcomes

- All four CRUD operations demonstrably work from a fresh environment.
- Empty, loading, and error states are designed and implemented — not stubs or TODOs.
- The application survives a page refresh, transient network failure, and API restart without user-visible data loss.

## User Journeys

### Persona: Alex — the pragmatic single user

Alex is any competent adult with a browser and a handful of things to remember today. No occupation, no backstory beyond that — the product is deliberately agnostic about who Alex is. Alex's only promise from this product is: "type something, it sticks, it's gone when I'm done with it."

The v1 product has a single role (Alex). No admin, support, or API-consumer journeys exist — that is a deliberate product choice, not an oversight. Their absence is captured in the "Explicitly out of scope" section below.

### Journey 1 — First Visit, Happy Path

**Opening Scene.** Alex opens the app's URL. The page loads; the list is empty — the empty state reads something like *"Nothing to do. Add your first task."* No signup, no tour, no modal.

**Rising Action.** Alex types "buy milk" into an input at the top, hits Enter. The todo appears instantly in the list. Alex types "email Sam", Enter. Another todo appears. Alex has added three todos in under ten seconds without reading any label or instruction.

**Climax.** Alex buys the milk, comes back to the tab, clicks the checkbox next to "buy milk". It is visibly struck through / dimmed, staying in the list for reference. The product has now demonstrated its whole value proposition.

**Resolution.** Alex trusts the app enough to close the tab without worrying whether anything was saved.

**Capabilities revealed:**

- Empty state on fresh load
- Add todo (keyboard-first, no submit button required)
- Optimistic render on add
- Toggle complete with clear visual state change

### Journey 2 — Returning Session, Persistence

**Opening Scene.** Alex closed the browser yesterday with five active todos and two completed. Today Alex opens the same URL.

**Rising Action.** The page loads. A brief loading state flashes (or does not, if the payload is fast). The list renders with those exact five active and two completed todos, in the same order as before.

**Climax.** Alex deletes a completed todo ("buy milk") by clicking its delete affordance. It is gone instantly. Alex refreshes the page — it is still gone. Persistence is not a claim, it is a demonstrated fact.

**Resolution.** Alex now treats this app as "real" — reliable enough for actual use.

**Capabilities revealed:**

- Initial list fetch with loading state
- Durable persistence across sessions
- Delete with optimistic removal
- State consistency after refresh

### Journey 3 — Network Failure, Graceful Recovery

**Opening Scene.** Alex is on a coffee-shop Wi-Fi. Adds "call plumber" to the list. The todo appears instantly (optimistic UI).

**Rising Action.** Behind the scenes, the POST to the API fails — server unreachable. The UI reconciles: the todo either rolls back with an inline, non-blocking error toast ("Couldn't save 'call plumber' — retry?") or stays visible but flagged as unsynced.

**Climax.** Critically: the text Alex typed is **not lost**. Alex can retry, edit-and-retry, or dismiss. The rest of the list remains intact and usable. Toggling a completion on an existing todo that *did* sync still works.

**Resolution.** Alex gets home, retries, the todo saves. The app failed a network call without becoming broken. Alex's trust from Journey 2 survives its first real test.

**Capabilities revealed:**

- Optimistic UI with reconciliation on failure
- Non-blocking inline error state (no modal, no whole-app crash)
- Input preservation through error
- Independent per-item sync state — one failure does not poison the list

### Explicitly Out of Scope

By deliberate product design, the following journeys do not exist in v1:

- **Admin journey** — no admin role exists.
- **Support journey** — no help system, no support contact; the product is self-evident or it has failed.
- **API-consumer journey** — the API is an implementation detail of this single frontend, not a public integration surface.

### Journey Requirements Summary

The three journeys collectively reveal these required capabilities:

- Empty, loading, populated, and error states for the list view.
- Create, toggle, and delete actions, each with optimistic UI.
- Durable persistence across sessions with no user intervention.
- A reconciliation strategy for failed mutations that preserves user input and isolates failures to the affected item.
- Inline, non-blocking error presentation — never a modal, never a full-app error screen.
- Keyboard-first interaction (Enter to add) as a first-class path, not an afterthought.

## Web Application Specific Requirements

This section describes the architectural *shape* of the system. Specific thresholds (latency, bundle size, breakpoint widths, contrast ratios) are defined in the Functional and Non-Functional Requirements sections.

### Project-Type Overview

todo is a single-page web application with a client-side rendered frontend and a separate HTTP API backend, both served over HTTPS in deployed environments. The application is single-tenant and single-user in v1 (no authentication, no user model) and relies on the backend as the sole durable store of truth. The frontend is keyboard-first and mouse/touch-compatible; the backend is a thin REST-style CRUD layer.

### Technical Architecture Considerations

- **Rendering model:** Single-Page Application (SPA). No server-side rendering, no hydration, no per-route HTML generation.
- **API model:** HTTP JSON API colocated with or adjacent to the frontend. Small, stable surface — list, create, update (toggle), delete. Versioning is not required in v1 but URL paths should be structured so a future `/v2` does not require breaking `/v1`.
- **Persistence posture:** Durable server-side store; engine choice deferred to architecture. CRUD round-trips must be confirmed durable before the API responds 2xx. Optimistic UI on the client reconciles against the server's authoritative state.
- **State synchronization:** Not real-time in v1. No websockets, no SSE. Multiple tabs on the same machine see a consistent view only after each tab refreshes or performs its own mutation-refresh cycle. This is acceptable for v1 because multi-device sync is explicitly out of scope.
- **No authentication in v1.** The API is open to whoever can reach it. In a hosted deployment this implies network-level access control (deployment behind an allowlist or private URL) rather than application-level auth. The API contract must not assume or leak user identity so that auth can be added later without changing endpoint shapes.

### Browser Support Posture

- **Supported:** latest two major versions of Chrome, Firefox, Safari, and Edge as of v1 release.
- **Unsupported (no effort):** Internet Explorer, and any browser without ES2022+ and modern CSS (Grid, Flexbox, custom properties) support.
- **No polyfill strategy in v1** beyond what the chosen framework ships by default.

### Responsive & Touch Posture

- The experience renders correctly at the mobile-portrait floor and comfortably at the desktop ceiling defined in FR26.
- Tap-target minimums on touch devices are specified in NFR15.
- Hover-only affordances (for example, a delete button revealed on hover) must have a touch-accessible equivalent.

### SEO Posture

Not applicable. The application has no public-facing content, no shareable URLs beyond the root, and no acquisition story. A `<title>` and a meta description are sufficient; no sitemap, no OpenGraph, no structured data, no prerendering.

### Accessibility Posture

- **Target conformance:** WCAG 2.1 Level AA for the v1 surface (see NFR10–NFR15 for testable requirements).
- **Design consequences:** semantic HTML (actual list items, a labeled form control, an actual checkbox or its ARIA-equivalent); visible focus indicators; keyboard-operable full create/toggle/delete loop.
- **Deferred:** full screen-reader UX audit with assistive-technology testers. Shipping the above makes it possible; formal validation is post-v1.

### Implementation Considerations

- **Frontend framework selection** is deferred to the architecture phase but must be compatible with the SPA posture, the bundle budget (NFR4), and the accessibility requirements.
- **API style** is REST-style JSON; the exact verbs and shapes are for the architecture phase, but the surface is strictly create / read-list / update-toggle / delete-by-id.
- **Deployment** must be trivial — a single command or a minimal hosted-platform config — consistent with NFR17 and NFR18.

## Project Scoping & Phased Development

### MVP Strategy & Philosophy

**MVP Approach: "Experience MVP" — production quality at minimum surface.**

Standard MVP framings (problem-solving, platform, revenue) do not map here. This project is not validating market demand or business model; it is demonstrating that a small feature set can be shipped at production quality. The MVP is complete when a naive user cannot tell it is small — only that it is good.

**Resource Requirements:** a single full-stack developer working from this PRD to a functional deployed application is the intended resourcing envelope. The architecture and stack choices downstream should respect that envelope — nothing in the MVP should require specialist roles (ML engineer, DBA, platform engineer) to ship.

### MVP Feature Set (Phase 1)

**Core user journeys supported:**

- First-visit happy path (add, complete, delete).
- Returning-session persistence.
- Graceful network-failure recovery.

**Must-have capabilities:**

- Create todo from text input (keyboard-first).
- List todos ordered by recency, completed items visually distinct.
- Toggle completion (bidirectional).
- Delete todo.
- Durable persistence via backend + store.
- Empty, loading, and error states — shipped, not stubbed.
- Responsive layout at the defined breakpoints.
- Inline, non-blocking error presentation.
- WCAG 2.1 AA baseline for all interactions.
- Structured API error contract.

### Post-MVP Features

**Phase 2 — Growth (if the product ever has a v2):**

- User accounts + authentication.
- Multi-device sync.
- Edit existing todo text.
- Task priority / due dates.
- Filter (active / completed / all) and search.
- Keyboard shortcuts beyond Enter-to-add.

**Phase 3 — Expansion (speculative, not planned):**

- Shared lists / collaboration.
- Notifications / reminders.
- Mobile native wrappers.
- Offline-first with eventual-consistency sync.

Phase 2 assumes the product evolves. Phase 3 assumes it transforms. Neither is committed work; both exist so the architecture leaves doors open — specifically for auth and multi-user, which must not force an API redesign.

### Risk Mitigation Strategy

Conventional product risks (market, adoption, revenue) do not apply. The real risks for a demo / showcase are different:

**Technical risks:**

- *Over-engineering.* The largest risk is shipping Phase 2/3 scaffolding in Phase 1 — auth middleware, user models, sync layers, feature flags. Mitigation: architecture review explicitly gates against unused abstractions. "Three similar lines beats a premature abstraction."
- *Optimistic-UI reconciliation correctness.* The failure-recovery journey is the one place simple CRUD gets subtle. Mitigation: the reconciliation strategy (rollback vs. sync-flag) is decided in the architecture phase and tested with deliberate failure injection before the demo is called done.
- *Accessibility regression.* WCAG 2.1 AA is cheap to meet on a greenfield small surface and catastrophic to retrofit. Mitigation: a11y acceptance is part of story-level acceptance criteria, not a pre-launch checklist.

**Demo effectiveness risks (standing in for "market risk"):**

- *"It looks like a tutorial."* The product fails as a demo if the resulting UI feels like a framework's starter template rather than a shipped product. Mitigation: empty / loading / error states and responsive polish are ranked equal with CRUD in MVP acceptance — not trailing work.
- *"It's so minimal it's unclear what's being demonstrated."* Without context, the scope restraint can read as incomplete rather than intentional. Mitigation: the executive summary and README explicitly frame the scope as a product choice.

**Resource risks:**

- *Scope drift inside a "simple" project.* The biggest v1 failure mode is finding a justification to add "just one more small thing." Mitigation: the Growth list is the pressure-release valve — anything that looks like a good-idea-for-v1 gets logged against Phase 2 rather than pulled into Phase 1.

## Functional Requirements

### Todo Management

- **FR1:** A user can create a todo by providing a short text description.
- **FR2:** A user can view the complete list of all todos, both active and completed.
- **FR3:** A user can mark an active todo as completed.
- **FR4:** A user can revert a completed todo back to active.
- **FR5:** A user can delete a todo, regardless of its completion status.

### List Presentation

- **FR6:** The todo list is ordered with the most recently created items first.
- **FR7:** Completed todos are visually distinguishable from active todos at a glance.
- **FR8:** When no todos exist, the application presents an empty state that explains the list is empty and invites the user to add one.
- **FR9:** While the initial todo list is being loaded, the application presents a loading state.

### State Persistence

- **FR10:** Todo state persists across page refreshes, browser close/reopen, and independent tabs on the same machine.
- **FR11:** A todo's metadata includes at minimum its text content, completion status, and creation timestamp; this metadata is preserved across sessions.
- **FR12:** The backend is the authoritative source of todo state; the frontend reconciles with it.

### Interaction Model

- **FR13:** A user can add a todo using only the keyboard (no mouse or touch required to submit).
- **FR14:** Any action the user takes (add, toggle, delete) produces an immediate visible change in the UI, independent of the server round-trip.
- **FR15:** A user can complete the full create / toggle / delete loop using only keyboard input.

### Error Handling & Recovery

- **FR16:** When a create, toggle, or delete operation fails to persist on the server, the application surfaces an inline, non-blocking error message that identifies which todo and which operation failed.
- **FR17:** When a create operation fails, the text the user typed is preserved and available for retry.
- **FR18:** A failure affecting one todo does not prevent the user from interacting with other todos on the list.
- **FR19:** The application does not expose raw server errors, stack traces, or internal identifiers to the user.

### API Contract (External Capabilities of the Backend)

- **FR20:** The backend exposes a capability to create a new todo and returns the resulting todo's persistent identity.
- **FR21:** The backend exposes a capability to list all todos in a well-defined order.
- **FR22:** The backend exposes a capability to update the completion status of a specific todo.
- **FR23:** The backend exposes a capability to delete a specific todo.
- **FR24:** The backend confirms durable persistence of any mutation before returning a success response.
- **FR25:** The backend returns errors as structured responses containing at minimum a machine-readable code and a user-safe message.

### Presentation & Access

- **FR26:** The application renders correctly and is fully functional at a minimum viewport width of 360 px and at widths of 1024 px and above.
- **FR27:** All interactive elements meet WCAG 2.1 Level AA requirements for keyboard operability, focus visibility, contrast, and semantic markup.
- **FR28:** Completion status is conveyed through more than color alone.

## Non-Functional Requirements

### Performance

- **NFR1:** User-visible feedback on any user action (add, toggle, delete) occurs within 100 ms of the input event, independent of server round-trip latency.
- **NFR2:** Backend p95 latency for every CRUD endpoint is under 50 ms in a local development environment.
- **NFR3:** First meaningful paint on a cold load, with a list of up to 100 todos and a 4G connection, is under 1.5 s.
- **NFR4:** Frontend production bundle size (JS + CSS, gzipped) is under 150 KB.

### Reliability

- **NFR5:** A successful (2xx) response to any mutating backend request implies the change is durable in persistent storage.
- **NFR6:** User data is not lost, corrupted, or silently dropped on any single-component failure in the request path (frontend crash, network failure, server error).
- **NFR7:** The application remains usable for unaffected todos when a mutation on a single todo fails.
- **NFR8:** The application survives a hard page refresh and an API restart with full user-visible state consistency.
- **NFR9:** User-typed input that has not yet been persisted is preserved through transient failures and presented back to the user for retry.

### Accessibility

- **NFR10:** The application meets WCAG 2.1 Level AA for its entire v1 surface.
- **NFR11:** All interactive elements are operable by keyboard alone, including add, toggle, and delete.
- **NFR12:** Focus indicators are visible on all focusable elements and meet WCAG 2.1 AA contrast requirements.
- **NFR13:** Text meets a minimum contrast ratio of 4.5:1; non-text UI components and state indicators meet 3:1.
- **NFR14:** Completion state is conveyed through at least one channel in addition to color (for example, typographic treatment, accessible name, or icon).
- **NFR15:** Tap targets on touch devices are at least 44×44 CSS pixels.

### Maintainability

- **NFR16:** A reviewer unfamiliar with the project can read the repository and form an accurate mental model of the full architecture within 30 minutes.
- **NFR17:** The project can be brought from a fresh clone to a running, fully-functional local environment with a single documented command or a minimal, automated setup.
- **NFR18:** Deployment to a hosted environment is achievable with a single command or a minimal hosted-platform configuration.
- **NFR19:** The codebase contains no scaffolding (authentication middleware, user models, feature flags, sync layers, abstractions for speculative Phase 2/3 features) that is not exercised by an FR in this document.
- **NFR20:** The API contract is stable enough that adding authentication or multi-user support in a future phase does not require changing existing endpoint shapes.

### Security

Minimal applicability in v1 — no authentication, no sensitive data. The following baseline still holds:

- **NFR21:** In any hosted deployment, the application is served over HTTPS.
- **NFR22:** The backend does not return server stack traces, internal identifiers, or raw exception messages to the client.
- **NFR23:** The backend validates and sanitizes all input before persistence; stored content is never interpreted as HTML or code when rendered.
- **NFR24:** No credentials, tokens, or environment secrets are hardcoded in the repository or embedded in the frontend bundle.

### Explicitly Deferred

- **Scalability.** Single-user by design in v1. Load, rate limiting, concurrency, and multi-tenant capacity planning are not NFRs for this version.
- **Integration.** No external systems; no integration NFRs apply.
