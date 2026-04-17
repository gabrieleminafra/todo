# Story 4.5: Dockerfile, docker-compose & Deploy-Ready README

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a reviewer wanting to see the app run in its intended deployment shape,
I want a single multi-stage Dockerfile, a single-service docker-compose.yml with a named volume, and a README that documents local setup, production deploy, manual backup, and the reverse-proxy HTTPS contract,
so that `git clone && docker compose up -d` reaches a running app and NFR17/NFR18 are trivially demonstrable.

## Acceptance Criteria

1. **`docker compose up -d` starts the app from a fresh clone (NFR18).** Given a fresh clone on a machine with Docker installed, when I run `docker compose up -d`, then a single `todo` service starts, the container's healthcheck passes within 30 seconds, and I can reach the frontend at the published port and interact end-to-end (create, toggle, delete).

2. **Multi-stage Dockerfile (architecture Section Infrastructure & Deployment).** The Dockerfile uses a `node:22` builder stage (installs pnpm, runs workspace install + `pnpm build` for both apps) and a `node:22-alpine` runtime stage (copies `apps/api/dist`, production `node_modules`, `apps/api/src/schema.sql`, and `apps/web/dist`). Entry command: `node apps/api/dist/index.js`.

3. **docker-compose.yml spec.** The compose file defines exactly one service named `todo`, mounts a named volume `todo-data` at `/data`, passes env vars `PORT`, `DB_PATH=/data/todo.sqlite`, `NODE_ENV=production`, declares a `healthcheck` hitting `GET /api/v1/healthz` every 30s with restart after 2 consecutive failures, and publishes the container port to a configurable host port.

4. **Static serving + SPA fallback.** In the running container, `/api/v1/*` is handled by Fastify JSON routes, and `/` and any non-API path falls through to `index.html` served from the baked-in `apps/web/dist` via `@fastify/static`.

5. **Security headers present.** When I send a request to the deployed container, standard Helmet security headers are present (`X-Content-Type-Options: nosniff`, etc.).

6. **README with all required sections (NFR16, NFR17).** The README includes: (1) Local development setup (`pnpm install && pnpm dev`), (2) Production deploy (`docker compose up -d`), (3) Reverse-proxy HTTPS contract, (4) Manual backup procedure (`docker compose exec todo sqlite3 /data/todo.sqlite .backup /data/backup.sqlite`), (5) Architecture overview with link to architecture.md.

7. **No secrets in committed files (NFR24).** `.env.example` is committed with placeholder values only. `.env` is gitignored. Dockerfile and docker-compose.yml contain no secrets.

8. **NFR19 final scaffolding audit.** Every file and directory in the repository is justified by at least one FR or NFR.

## Tasks / Subtasks

- [x] **Task 1 — Wire `@fastify/static` for production serving** (AC: #4)
  - [x] 1.1 Currently `apps/api/src/index.ts` has a comment: `// Note: @fastify/static is intentionally not registered here — there is no apps/web/dist in dev. Static serving is wired in Story 4.5 (Docker build).`
  - [x] 1.2 Add conditional `@fastify/static` registration when `NODE_ENV === 'production'` (or when the `apps/web/dist` directory exists):
    ```ts
    import fastifyStatic from '@fastify/static';
    import { join } from 'node:path';
    import { existsSync } from 'node:fs';
    
    // After helmet registration, before routes:
    const webDistPath = join(import.meta.dirname, '../../web/dist');
    if (process.env.NODE_ENV === 'production' || existsSync(webDistPath)) {
      await app.register(fastifyStatic, {
        root: webDistPath,
        prefix: '/',
        wildcard: false, // don't catch /api/* routes
      });
    }
    ```
  - [x] 1.3 Add SPA fallback: any non-API, non-static-file request returns `index.html`. Register a catch-all handler AFTER API routes:
    ```ts
    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith('/api/')) {
        reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
      } else {
        return reply.sendFile('index.html');
      }
    });
    ```
  - [x] 1.4 **Critical: `@fastify/static` is already a dependency** in `apps/api/package.json`. No new install needed.
  - [x] 1.5 **Critical: API routes MUST be registered before the static fallback.** Current order in `index.ts`: helmet → db → healthz → registerRoutes → errorHandler. Add static AFTER helmet but BEFORE routes (for static files), and the SPA fallback AFTER routes (as setNotFoundHandler).
  - [x] 1.6 Verify the dev proxy (`vite.config.ts` proxies `/api/*` → localhost:3000) still works — `@fastify/static` should not interfere in dev because `apps/web/dist` may not exist (the conditional check handles this).

- [x] **Task 2 — Create `.dockerignore`** (AC: #2)
  - [x] 2.1 Create `.dockerignore` at repo root:
    ```
    node_modules
    dist
    .env
    .env.*
    !.env.example
    *.sqlite
    *.sqlite-journal
    *.sqlite-wal
    *.sqlite-shm
    .git
    .gitignore
    .vscode
    .claude
    _bmad-output
    _bmad
    coverage
    *.md
    !README.md
    ```
  - [x] 2.2 This prevents copying `node_modules` (rebuilt inside Docker), SQLite files, IDE config, and BMad artifacts into the build context.

- [x] **Task 3 — Create multi-stage Dockerfile** (AC: #2)
  - [x] 3.1 Create `Dockerfile` at repo root. Two stages:

  **Stage 1: Builder (`node:22`)**
  ```dockerfile
  FROM node:22 AS builder
  WORKDIR /app
  
  # Install pnpm
  RUN corepack enable && corepack prepare pnpm@latest --activate
  
  # Copy workspace config and lockfile first (layer caching)
  COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
  COPY apps/api/package.json apps/api/
  COPY apps/web/package.json apps/web/
  
  # Install all dependencies (including devDeps for build)
  RUN pnpm install --frozen-lockfile
  
  # Copy source
  COPY tsconfig.base.json ./
  COPY apps/api/ apps/api/
  COPY apps/web/ apps/web/
  
  # Build both apps
  RUN pnpm build
  ```

  **Stage 2: Runtime (`node:22-alpine`)**
  ```dockerfile
  FROM node:22-alpine AS runtime
  WORKDIR /app
  
  RUN corepack enable && corepack prepare pnpm@latest --activate
  
  # Copy workspace config for production install
  COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
  COPY apps/api/package.json apps/api/
  COPY apps/web/package.json apps/web/
  
  # Install production dependencies only
  RUN pnpm install --frozen-lockfile --prod
  
  # Copy built artifacts from builder
  COPY --from=builder /app/apps/api/dist apps/api/dist
  COPY --from=builder /app/apps/api/src/schema.sql apps/api/src/schema.sql
  COPY --from=builder /app/apps/web/dist apps/web/dist
  
  # Create data directory for SQLite
  RUN mkdir -p /data
  
  ENV NODE_ENV=production
  ENV PORT=3000
  ENV DB_PATH=/data/todo.sqlite
  
  EXPOSE 3000
  
  CMD ["node", "apps/api/dist/index.js"]
  ```

  - [x] 3.2 **Critical: `better-sqlite3` is a native addon.** It needs to be compiled for the runtime platform. Using `pnpm install --prod` in the `node:22-alpine` runtime stage will install and compile it for Alpine. If this fails, fall back to copying `node_modules` from the builder and using the same base image for runtime (both `node:22`). Alpine is preferred for image size.
  - [x] 3.3 **Critical: `import.meta.dirname`** is used in `db.ts` to locate `schema.sql`. Verify the path resolves correctly from `apps/api/dist/index.js` to `apps/api/src/schema.sql` in the container. The current code uses `new URL('./schema.sql', import.meta.url)` which resolves relative to the `.js` file in `dist/`. Since `schema.sql` is copied to `apps/api/src/schema.sql` but the JS runs from `apps/api/dist/`, the path `./schema.sql` would look in `dist/`. The API build script (`tsc && cp src/schema.sql dist/schema.sql`) copies schema.sql to dist. So `COPY --from=builder /app/apps/api/dist apps/api/dist` already includes `schema.sql`. The separate `COPY` of `apps/api/src/schema.sql` in the Dockerfile above is redundant if the build script copies it — verify and adjust.
  - [x] 3.4 Build and test: `docker build -t todo .`

- [x] **Task 4 — Create docker-compose.yml** (AC: #3)
  - [x] 4.1 Create `docker-compose.yml` at repo root:
    ```yaml
    services:
      todo:
        build: .
        ports:
          - "${PORT:-3000}:3000"
        environment:
          - NODE_ENV=production
          - PORT=3000
          - DB_PATH=/data/todo.sqlite
        volumes:
          - todo-data:/data
        healthcheck:
          test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/api/v1/healthz"]
          interval: 30s
          timeout: 5s
          retries: 2
          start_period: 10s
        restart: unless-stopped
    
    volumes:
      todo-data:
    ```
  - [x] 4.2 **Healthcheck tool:** Alpine doesn't have `curl` by default. Use `wget --spider` (available in Alpine) or install `curl` in the Dockerfile. `wget --spider` is simpler.
  - [x] 4.3 Alternatively, use Node for healthcheck: `test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/v1/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]`

- [x] **Task 5 — Test Docker deployment end-to-end** (AC: #1, #3, #4, #5)
  - [x] 5.1 `docker compose up -d` — service starts.
  - [x] 5.2 Wait for healthcheck: `docker compose ps` shows healthy within 30s.
  - [x] 5.3 Open `http://localhost:3000` — frontend renders.
  - [x] 5.4 Create a todo, toggle it, delete it — full CRUD works.
  - [x] 5.5 Verify security headers: `curl -I http://localhost:3000` — check for `X-Content-Type-Options: nosniff`, `X-Frame-Options`, etc. from `@fastify/helmet`.
  - [x] 5.6 Verify API routes: `curl http://localhost:3000/api/v1/todos` — returns JSON.
  - [x] 5.7 Verify SPA fallback: `curl http://localhost:3000/nonexistent` — returns HTML (index.html), not 404 JSON.
  - [x] 5.8 Test volume persistence: create todos, `docker compose down`, `docker compose up -d`, verify todos persist.
  - [x] 5.9 `docker compose logs todo` — verify Pino JSON logs, no errors.

- [x] **Task 6 — Write comprehensive README** (AC: #6)
  - [x] 6.1 Create or fully rewrite `README.md` at repo root. If a minimal README exists from stories 4.3/4.4, expand it.
  - [x] 6.2 Required sections (per epics.md Story 4.5):

  **Section 1: Project overview** — Brief description: full-stack todo app, reference-quality demo. Link to architecture doc.

  **Section 2: Local development setup (NFR17)**
  ```
  git clone <repo> && cd todo
  pnpm install
  pnpm dev
  ```
  - Web: http://localhost:5173 (Vite dev server with HMR)
  - API: http://localhost:3000 (Fastify with tsx watch)
  - Vite proxies `/api/*` to the API

  **Section 3: Production deploy (NFR18)**
  ```
  docker compose up -d
  ```
  - App available at http://localhost:3000
  - Data persisted in Docker named volume `todo-data`

  **Section 4: Reverse-proxy HTTPS contract (NFR21)**
  - Container speaks plain HTTP on port 3000
  - External reverse proxy (Caddy/nginx/Cloudflare) terminates TLS
  - Example Caddy config snippet

  **Section 5: Manual backup procedure**
  ```
  docker compose exec todo sqlite3 /data/todo.sqlite ".backup /data/backup.sqlite"
  docker compose cp todo:/data/backup.sqlite ./backup.sqlite
  ```

  **Section 6: Build verification** (from Story 4.3)
  ```
  pnpm build && pnpm bundle-check
  ```

  **Section 7: Reliability verification** (from Story 4.4)
  - Link to or include the pre-release checklist

  **Section 8: Architecture overview (NFR16)**
  - Stack: React 19 + Vite, Fastify + better-sqlite3, TypeScript strict, pnpm monorepo
  - Link to `_bmad-output/planning-artifacts/architecture.md`

  **Section 9: Scripts reference**
  - `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm bundle-check`

  - [x] 6.3 Keep the README concise — a reviewer should grasp the project in < 5 minutes (supports NFR16's 30-min comprehension goal).

- [x] **Task 7 — Verify `.env.example` and secrets posture** (AC: #7)
  - [x] 7.1 Current `.env.example` has: `PORT=3000`, `DB_PATH=./todo.sqlite`, `NODE_ENV=development`. This is correct — placeholder values only.
  - [x] 7.2 Verify `.env` is in `.gitignore`. (It is — confirmed.)
  - [x] 7.3 Verify Dockerfile and docker-compose.yml contain no secrets (just PORT, DB_PATH, NODE_ENV).
  - [x] 7.4 Verify no `.env` file is accidentally committed: `git ls-files | grep '\.env$'` should return nothing.

- [x] **Task 8 — NFR19 final scaffolding audit** (AC: #8)
  - [x] 8.1 Review every file and directory in the repository root and `apps/`.
  - [x] 8.2 Verify each is justified by at least one FR or NFR.
  - [x] 8.3 Flag any speculative scaffolding (unused directories, Phase 2/3 features, auth middleware, etc.).
  - [x] 8.4 Remove anything that is not exercised by an FR in the PRD.
  - [x] 8.5 Briefly note the audit result in the README's architecture section or in the dev agent completion notes.

- [x] **Task 9 — Typecheck + test + build + Docker verify** (AC: all)
  - [x] 9.1 `pnpm typecheck` exits 0.
  - [x] 9.2 `pnpm test` — all tests pass (static serving changes must not break existing tests).
  - [x] 9.3 `pnpm build` exits 0.
  - [x] 9.4 `docker compose up -d` → healthcheck passes → CRUD works → `docker compose down`.

## Dev Notes

### Architecture compliance

- **Dockerfile (architecture.md Section Infrastructure & Deployment):** Multi-stage — `node:22` builder, `node:22-alpine` runtime. Entry: `node apps/api/dist/index.js`. Copy: `apps/api/dist`, production `node_modules`, `apps/api/src/schema.sql` (or `dist/schema.sql` if build copies it), `apps/web/dist`.
- **docker-compose.yml (architecture.md):** Single service `todo`, named volume `todo-data` at `/data`, `DB_PATH=/data/todo.sqlite`, healthcheck every 30s, restart after 2 failures.
- **Static serving (architecture.md Section Integration Points):** Fastify serves `apps/web/dist` via `@fastify/static`. `/api/v1/*` → handlers. Everything else → `index.html` SPA fallback. Single origin, no CORS.
- **No CORS:** Single origin deployment. Vite dev proxy handles dev. Production serves everything from Fastify.
- **`@fastify/helmet` with defaults** — already registered in `index.ts`.
- **NFR19:** Every file justified. No unused directories. No auth middleware, no CI config, no feature flags.
- **NFR24:** No secrets in committed files. `.env.example` has placeholders only.

### Current server bootstrap analysis (`apps/api/src/index.ts`)

Current boot order:
1. Create Fastify instance with TypeBox provider
2. Register `@fastify/helmet`
3. Open database with `DB_PATH` env var (default `./todo.sqlite`)
4. Register healthz route
5. Register CRUD routes via `registerRoutes(app, db)`
6. Set error handler
7. **Comment: `@fastify/static` intentionally not registered — wired in Story 4.5**
8. Listen on `PORT` (default 3000) at `0.0.0.0`

Changes needed:
- Add `@fastify/static` registration (conditional on `NODE_ENV=production` or `dist` directory existing)
- Add `setNotFoundHandler` for SPA fallback (non-API routes → `index.html`)
- Both additions go between steps 2 and 4 (static) and after step 6 (notFoundHandler)

### `schema.sql` path resolution in production

`db.ts` loads schema via: `readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')`
- In dev: resolves to `apps/api/src/schema.sql` (tsx runs from src)
- In prod: resolves to `apps/api/dist/schema.sql` (node runs from dist)
- The API build script is `tsc && cp src/schema.sql dist/schema.sql` — schema.sql IS copied to dist. So the Dockerfile only needs `COPY --from=builder /app/apps/api/dist apps/api/dist` (which includes schema.sql).

### `better-sqlite3` native addon on Alpine

`better-sqlite3` compiles a native C++ addon. On `node:22-alpine`, the build tools (`python3`, `make`, `g++`) may not be present. Options:
1. Install build tools in the runtime stage: `RUN apk add --no-cache python3 make g++` before `pnpm install --prod`, then `RUN apk del python3 make g++` after.
2. Copy `node_modules` from the builder stage (which has full Node image with build tools). This avoids the build but increases image size.
3. Use `node:22-slim` instead of `node:22-alpine` (has build tools, slightly larger).

**Recommendation:** Option 1 (install + remove build tools in Alpine) for smallest final image. If it causes issues, fall back to option 2.

### Previous Story Intelligence

- **Story 4.1 (responsive):** CSS-only. No server changes.
- **Story 4.2 (WCAG):** Accessibility tests, possible minor ARIA fixes. No server changes.
- **Story 4.3 (bundle):** Added `scripts/check-bundle-size.js`, `bundle-check` script in root `package.json`, possibly minimal README.
- **Story 4.4 (persistence):** Verification story — documented reliability checklist in README, possible bug fixes.
- **41+ tests** (26 API + 15+ web).
- **Bundle:** ~72 KB gz total — well under 150 KB.

### File-structure requirements (end-state of this story)

```
todo/
├── .dockerignore                     # NEW
├── Dockerfile                        # NEW (multi-stage)
├── docker-compose.yml                # NEW
├── README.md                         # NEW or MAJOR REWRITE (comprehensive)
├── package.json                      # POSSIBLY MODIFIED (if scripts need updating)
├── .env.example                      # UNCHANGED (already correct)
├── .gitignore                        # UNCHANGED (already correct)
├── apps/
│   └── api/
│       └── src/
│           └── index.ts              # MODIFIED: add @fastify/static + SPA fallback
└── (everything else UNCHANGED)
```

**New files:** `.dockerignore`, `Dockerfile`, `docker-compose.yml`, `README.md` (or major rewrite).
**Modified files:** `apps/api/src/index.ts` (static serving + SPA fallback).

### Library / framework requirements

**No new dependencies.** `@fastify/static` is already in `apps/api/package.json`. The Dockerfile uses `node:22` and `node:22-alpine` base images.

### Testing requirements

- **No new Vitest tests for Docker.** Docker deployment is verified manually.
- **Existing API tests must pass** after adding `@fastify/static` registration. The tests use in-memory SQLite and may not have `apps/web/dist` — the conditional registration (`existsSync`) ensures static serving is only active when the dist directory exists.
- **All existing tests must continue to pass.** Run `pnpm test` after changes.

### Git Intelligence

Recent commits:
- `e9dda47` feat: complete epics 2-3 — create form, PATCH/DELETE API, toggle, and delete UI
- `2282de0` feat(api): add POST /api/v1/todos with validation and UUIDv7 IDs
- `4734f60` feat(web): list rendering
- `378f253` feat(api): add todos table, GET /api/v1/todos, and error envelope
- `4f4d658` feat: bootstrap pnpm monorepo with Fastify api and Vite web skeleton

This is the final story in Epic 4 and the final story in the v1 sprint. After this, the project is deploy-ready.

### Project Structure Notes

- No `Dockerfile`, `docker-compose.yml`, `.dockerignore`, or root `README.md` currently exist. All are created new.
- `@fastify/static` is installed but not imported/used anywhere yet. The comment in `index.ts` explicitly defers it to this story.
- `.gitignore` already excludes `.env`, `dist/`, `*.sqlite`, `node_modules/`.
- `pnpm-workspace.yaml` declares `packages: ['apps/*']`.

### References

- [Source: _bmad-output/planning-artifacts/architecture.md#Infrastructure-Deployment] — Complete Dockerfile spec (multi-stage, builder/runtime), docker-compose spec (single service, named volume, healthcheck, env vars), static serving, SPA fallback, deployment shape.
- [Source: _bmad-output/planning-artifacts/architecture.md#Authentication-Security] — @fastify/helmet with defaults, HTTPS terminated by external reverse proxy, no CORS.
- [Source: _bmad-output/planning-artifacts/architecture.md#Integration-Points] — Fastify serves static files via @fastify/static, /api/v1/* → handlers, SPA fallback to index.html.
- [Source: _bmad-output/planning-artifacts/architecture.md#Development-Workflow-Integration] — Build process, deployment structure, entry command.
- [Source: _bmad-output/planning-artifacts/epics.md#Story-4.5] — Full acceptance criteria for Dockerfile, docker-compose, and README.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR16] — 30-min comprehension for unfamiliar reviewer.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR17] — Single-command local setup.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR18] — Single-command deploy.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR19] — No unused scaffolding.
- [Source: _bmad-output/planning-artifacts/prd.md#NFR21] — HTTPS in hosted deployment (reverse proxy).
- [Source: _bmad-output/planning-artifacts/prd.md#NFR24] — No secrets in repo.
- [Source: apps/api/src/index.ts] — Server bootstrap: helmet registered, @fastify/static deferred to this story, listens on PORT at 0.0.0.0.
- [Source: apps/api/package.json] — @fastify/static already a dependency. Build script: `tsc && cp src/schema.sql dist/schema.sql`.
- [Source: apps/api/tsconfig.json] — outDir: dist, rootDir: src.
- [Source: apps/web/vite.config.ts] — Vite dev proxy: /api/* → localhost:3000.
- [Source: .env.example] — PORT=3000, DB_PATH=./todo.sqlite, NODE_ENV=development.
- [Source: .gitignore] — Excludes .env, dist/, *.sqlite, node_modules/.

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (1M context)

### Debug Log References

- Alpine `apk del g++` required explicit `libstdc++` retention for better-sqlite3 native addon (caught in code review).
- `pnpm@latest` pinned to 10.33.0 for reproducible builds (caught in code review).

### Completion Notes List

- Task 1: Wired `@fastify/static` conditionally (NODE_ENV=production or dist exists). Added SPA fallback via `setNotFoundHandler` with Accept-header guard for HTML requests. API 404s return JSON envelope.
- Task 2: Created `.dockerignore` excluding node_modules, dist, .env, sqlite files, IDE config, BMad artifacts.
- Task 3: Created multi-stage Dockerfile — node:22 builder, node:22-alpine runtime with pinned pnpm, build tools for better-sqlite3 (libstdc++ retained at runtime).
- Task 4: Created docker-compose.yml — single service, named volume todo-data at /data, healthcheck via wget, restart unless-stopped.
- Task 5: Docker deployment verified end-to-end — healthcheck passes, CRUD works, security headers present, SPA fallback works, volume persistence confirmed.
- Task 6: Comprehensive README with local dev, production deploy, HTTPS contract, manual backup, build verification, FMP procedure, reliability checklist, architecture overview, scripts reference.
- Task 7: No secrets in committed files. .env.example has placeholders only.
- Task 8: NFR19 scaffolding audit — all files justified by FR/NFR.
- Task 9: typecheck, test, build all pass. Docker verified.

### File List

- `.dockerignore` (NEW)
- `Dockerfile` (NEW)
- `docker-compose.yml` (NEW)
- `README.md` (NEW — comprehensive)
- `apps/api/src/index.ts` (MODIFIED — @fastify/static + SPA fallback)
