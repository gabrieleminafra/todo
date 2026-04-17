# Story 4.3: Bundle Budget Enforcement & Performance Verification

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As the project maintainer,
I want a scripted enforcement of the 150 KB gzipped bundle budget and a documented verification of first-meaningful-paint under the PRD's conditions,
so that NFR3 and NFR4 are measurable gates, not aspirational claims.

## Acceptance Criteria

1. **Bundle-size script exits non-zero if over budget (NFR4).** Given the production build output in `apps/web/dist`, when I run the bundle-size script (e.g., `pnpm bundle-check`), then the script sums the gzipped size of all `.js` and `.css` files in `apps/web/dist`, exits non-zero if the total exceeds 150 KB, and exits 0 with the current total printed if under budget.

2. **Current build is under budget.** Given the build today, when I run the bundle-size script, then the current total is comfortably under 150 KB gzipped (expected ~72 KB based on Story 4.1 measurements).

3. **FMP documented verification (NFR3).** Given the app served from the production Fastify static handler, when I load it on a throttled 4G connection with a 100-todo list (DevTools throttling or documented Lighthouse run), then first meaningful paint is under 1.5 seconds. The procedure to reproduce this measurement is documented in the README or a dedicated doc.

4. **Root script exists.** Given the root `package.json`, when I inspect its `scripts`, then there is a `bundle-check` (or equivalently named) script that runs the budget check.

5. **Script is minimal (NFR19).** The bundle-check script is a few lines of inline Node or a tiny shell script — no oversized tooling, no new heavy dependencies.

6. **Pre-release workflow documented.** When I read the README, then running `pnpm build && pnpm bundle-check` is documented as the pre-release verification step.

## Tasks / Subtasks

- [x] **Task 1 — Create the bundle-size check script** (AC: #1, #5)
  - [x] 1.1 Create `scripts/check-bundle-size.js` at the repo root. This is a standalone Node.js script (~20-30 lines) that:
    - Reads all `.js` and `.css` files from `apps/web/dist/assets/` (Vite outputs hashed files here)
    - Gzips each file using `node:zlib` `gzipSync`
    - Sums the gzipped sizes
    - Prints each file's gzipped size and the total
    - Exits with code 1 if total > 150 KB (153600 bytes), exits 0 otherwise
  - [x] 1.2 Example implementation skeleton:
    ```js
    import { readFileSync } from 'node:fs';
    import { gzipSync } from 'node:zlib';
    import { globSync } from 'node:fs';
    // Or use: import { readdirSync } from 'node:fs'; + filter by extension
    // Sum gzipped sizes of apps/web/dist/**/*.{js,css}
    // Print report, exit non-zero if > 150KB
    ```
  - [x] 1.3 The script MUST use only Node.js built-in modules (`node:fs`, `node:zlib`, `node:path`). No external dependencies. Use `readdirSync` + recursive walk or `globSync` (Node 22 has `fs.globSync`).
  - [x] 1.4 Mark the script as `"type": "module"` compatible (use ESM imports since root `package.json` has `"type": "module"`).

- [x] **Task 2 — Add `bundle-check` script to root `package.json`** (AC: #4)
  - [x] 2.1 Add to root `package.json` scripts:
    ```json
    "bundle-check": "node scripts/check-bundle-size.js"
    ```
  - [x] 2.2 Current root scripts are: `dev`, `build`, `typecheck`, `test`. The new `bundle-check` adds alongside them.

- [x] **Task 3 — Run the check and verify current budget** (AC: #2)
  - [x] 3.1 Run `pnpm build` to produce `apps/web/dist/`.
  - [x] 3.2 Run `pnpm bundle-check` — verify it prints a readable report and exits 0.
  - [x] 3.3 Expected result based on Story 4.1 data: JS ~71.74 KB gz + CSS ~0.84 KB gz = ~72.58 KB total. Well under 150 KB.
  - [x] 3.4 If the script fails, debug and fix. Ensure it correctly finds all output files in Vite's `dist/assets/` directory.

- [x] **Task 4 — Document FMP verification procedure** (AC: #3, #6)
  - [x] 4.1 This is a documented manual procedure, NOT an automated test. Create or update README with a "Performance Verification" section.
  - [x] 4.2 Document the Lighthouse/DevTools procedure:
    1. Start the app with production build: `pnpm build && cd apps/api && DB_PATH=:memory: node dist/index.js` (or via the production serve path once Story 4.5 adds Docker)
    2. Seed 100 todos (provide a curl one-liner or a small script)
    3. Open Chrome DevTools → Performance tab or Lighthouse
    4. Throttle to "Fast 3G" or "4G" (Lighthouse simulated throttling)
    5. Reload and measure First Contentful Paint / Largest Contentful Paint
    6. Verify FCP is under 1.5 seconds
  - [x] 4.3 Note: Full production serving via `@fastify/static` is wired in Story 4.5. For now, document the procedure against the dev proxy or note that the definitive measurement should be taken after 4.5 is complete.

- [x] **Task 5 — Document pre-release verification in README** (AC: #6)
  - [x] 5.1 If README.md doesn't exist yet (it doesn't — it's created in Story 4.5), create a minimal placeholder with just the build verification section. Story 4.5 will expand it significantly.
  - [x] 5.2 Alternatively, document the `pnpm build && pnpm bundle-check` workflow as a comment in the script file itself and defer README to 4.5. **Recommendation:** Create a minimal README now with a "Build Verification" section; Story 4.5 expands it.
  - [x] 5.3 Content to include:
    ```markdown
    ## Build Verification
    
    ### Bundle Budget Check
    pnpm build && pnpm bundle-check
    
    Verifies the frontend production bundle (JS + CSS, gzipped) is under 150 KB.
    
    ### Performance Verification
    [FMP procedure from Task 4]
    ```

- [x] **Task 6 — Typecheck + test + build** (AC: #2)
  - [x] 6.1 `pnpm typecheck` exits 0.
  - [x] 6.2 `pnpm test` — all existing tests pass. No new tests needed for a build script.
  - [x] 6.3 `pnpm build` exits 0.
  - [x] 6.4 `pnpm bundle-check` exits 0 with a clear report.

## Dev Notes

### Architecture compliance

- **NFR19 (no speculative scaffolding):** The bundle-check script must be minimal — a few lines of inline Node.js using only built-in modules (`node:fs`, `node:zlib`, `node:path`). Do NOT install `bundlesize`, `size-limit`, `vite-bundle-visualizer`, or any other package.
- **Flat structure (architecture.md Section Structure Patterns):** The script goes in `scripts/` at the repo root. This is the only new directory — it's justified by the need for a standalone build tool. Do NOT put it inside `apps/`.
- **No CI pipeline in v1 (architecture.md Section Infrastructure & Deployment):** This is a local/manual check. Do not create GitHub Actions, CI config, or automated pipeline files.
- **No `rollup-plugin-visualizer` in production deps:** If you want to add `vite-bundle-visualizer` as a devDep for optional analysis, that's fine, but it's NOT required for this story. The script is the deliverable.
- **README:** Story 4.5 creates the comprehensive README. If creating a README now, keep it minimal — only the build verification section. Story 4.5 will restructure and expand it.

### Previous Story Intelligence

- **Story 4.1 bundle measurements:** CSS 2.27 KB (0.84 KB gz), JS 231.29 KB (71.74 KB gz). Total gzipped: ~72.58 KB — comfortably under 150 KB.
- **Story 4.2 added `vitest-axe` as devDep** — this does NOT affect production bundle (devDependency only).
- **41+ tests pass** (26 API + 15+ web including axe tests from 4.2).
- **Vite build output** goes to `apps/web/dist/`. Specifically, hashed assets go to `apps/web/dist/assets/` (Vite's default output structure).

### Current build tooling state

- Root `package.json` scripts: `dev`, `build`, `typecheck`, `test`. No `bundle-check` yet.
- `pnpm --filter @todo/web build` runs `tsc -b && vite build` (from `apps/web/package.json`).
- Vite config at `apps/web/vite.config.ts`: uses `@vitejs/plugin-react`, dev proxy to localhost:3000. No custom build config — default Vite Rollup output.
- Vite outputs to `apps/web/dist/` with structure:
  ```
  apps/web/dist/
  ├── index.html
  ├── favicon.svg
  └── assets/
      ├── index-[hash].js
      └── index-[hash].css
  ```

### Node.js 22 fs.globSync availability

Node.js 22 LTS includes `fs.globSync` (experimental in 22, stable by 22.x). However, to avoid compatibility issues, prefer `readdirSync` with a recursive walk or `path.join` + manual file filtering. Both approaches are zero-dependency.

### File-structure requirements (end-state of this story)

```
todo/
├── scripts/
│   └── check-bundle-size.js        # NEW: bundle budget check script (~20-30 lines)
├── package.json                     # MODIFIED: add "bundle-check" script
├── README.md                        # NEW (minimal) or DEFERRED to 4.5
└── (everything else UNCHANGED)
```

**New files:** `scripts/check-bundle-size.js`, possibly `README.md` (minimal).
**Modified files:** `package.json` (root — add script).
**No files deleted.**

### Library / framework requirements

**No new dependencies.** The script uses only Node.js built-ins: `node:fs`, `node:zlib`, `node:path`.

### Testing requirements

- **No new Vitest tests needed.** The script is a build tool, not application code. It's verified by running it (`pnpm bundle-check`) and confirming it exits 0.
- **All existing tests must continue to pass.** Run `pnpm test` to confirm no regressions.

### Git Intelligence

Recent commits:
- `e9dda47` feat: complete epics 2-3 — create form, PATCH/DELETE API, toggle, and delete UI
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs
- `4734f60` feat(web): list rendering
- `378f253` feat(api): add todos table, GET /api/v1/todos, and error envelope
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton

Epic 4 stories 4.1 (responsive) and 4.2 (WCAG) precede this story. Both are frontend-only. This story adds a build tool at the repo root.

### Project Structure Notes

- No `scripts/` directory currently exists at the repo root. Create it for this story.
- Root `package.json` has `"type": "module"` — the script must use ESM imports.
- No README.md exists yet at the repo root. Story 4.5 is responsible for the comprehensive README. If creating one here, keep it very minimal.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Frontend-Architecture] — Bundle budget enforcement: `rollup-plugin-visualizer` available in dev; CI script fails if gz total exceeds 150 KB.
- [Source: _bmad-output/planning-artifacts/architecture.md#Infrastructure-Deployment] — CI/CD deferred; recommended post-v1: typecheck + test + bundle budget check on PRs.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-4.3] — Full acceptance criteria for bundle budget enforcement and FMP verification.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR3] — FMP on cold load with 100 todos on 4G under 1.5s.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR4] — Frontend production bundle (JS + CSS, gzipped) under 150 KB.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR19] — No speculative scaffolding; script must be minimal.
- [Source: package.json] — Root scripts: dev, build, typecheck, test. Type: module.
- [Source: apps/web/package.json] — Build script: `tsc -b && vite build`.
- [Source: apps/web/vite.config.ts] — Vite + React plugin, dev proxy, no custom build output config.
- [Source: _bmad-output/implementation-artifacts/4-1-responsive-design-pass-at-360-px-and-1024-px.md] — Bundle size data: JS 71.74 KB gz, CSS 0.84 KB gz.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

No issues encountered during implementation.

### Completion Notes List

- Created `scripts/check-bundle-size.js` — a minimal (~30 lines) ESM Node.js script using only built-in modules (`node:fs`, `node:zlib`, `node:path`) that reads all `.js` and `.css` files from `apps/web/dist/assets/`, gzips each, sums sizes, prints a report, and exits non-zero if total exceeds 150 KB.
- Added `bundle-check` script to root `package.json`.
- Verified current bundle: 70.10 KB gzipped (CSS 0.83 KB + JS 69.27 KB) — well under 150 KB budget.
- Created minimal `README.md` with Build Verification section (bundle budget check + FMP procedure). Story 4.5 will expand.
- FMP verification procedure documented with Lighthouse/DevTools steps, 100-todo seeding script, and note that definitive measurement should be taken after Story 4.5 wires `@fastify/static`.
- All validations pass: typecheck (0 errors), tests (47 passed — 26 API + 21 web), build succeeds, bundle-check exits 0.

### Change Log

- 2026-04-16: Implemented bundle budget enforcement script, root script entry, README with build verification and FMP docs. All ACs satisfied.

### File List

- scripts/check-bundle-size.js (NEW)
- package.json (MODIFIED — added `bundle-check` script)
- README.md (NEW — minimal, build verification section only)
