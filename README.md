# Todo

A reference-quality full-stack todo application. React 19 + Vite frontend, Fastify + better-sqlite3 API, TypeScript strict mode, pnpm monorepo.

## Local Development

```sh
git clone <repo> && cd todo
pnpm install
pnpm dev
```

- **Web:** http://localhost:5173 (Vite dev server with HMR)
- **API:** http://localhost:3000 (Fastify with tsx watch)
- Vite proxies `/api/*` to the API automatically

## Production Deploy

```sh
docker compose up -d
```

The app is available at **http://localhost:3000**. Data is persisted in the Docker named volume `todo-data`.

To stop:

```sh
docker compose down
```

The named volume survives `docker compose down`. Data is only removed with `docker compose down -v`.

## Reverse-Proxy HTTPS Contract

The container speaks plain HTTP on port 3000. For production, terminate TLS with an external reverse proxy.

Example with Caddy:

```
todo.example.com {
    reverse_proxy localhost:3000
}
```

Caddy automatically provisions and renews HTTPS certificates. Nginx or Cloudflare work similarly.

## Manual Backup

```sh
docker compose exec todo sqlite3 /data/todo.sqlite ".backup /data/backup.sqlite"
docker compose cp todo:/data/backup.sqlite ./backup.sqlite
```

## Build Verification

```sh
pnpm build && pnpm bundle-check
```

Verifies the frontend production bundle (JS + CSS, gzipped) is under 150 KB.

### Performance Verification (FMP)

To verify first meaningful paint under 1.5 s on a throttled connection with 100 todos:

1. Build and start the production server:
   ```sh
   pnpm build
   cd apps/api && DB_PATH=:memory: node dist/index.js
   ```
2. Seed 100 todos:
   ```sh
   for i in $(seq 1 100); do curl -s -X POST http://localhost:3000/api/v1/todos \
     -H 'Content-Type: application/json' -d "{\"text\":\"Todo $i\"}" > /dev/null; done
   ```
3. Open Chrome DevTools > Lighthouse tab.
4. Select "Performance" category, device "Mobile", throttling "Simulated throttling."
5. Run audit. Verify First Contentful Paint < 1.5 s.

Definitive measurement should be taken against the Docker container (after `docker compose up -d`).

## Reliability Verification

Pre-release checklist to verify data persistence and error recovery:

1. **Hard refresh:** Create 3 todos (2 active, 1 completed). Cmd+Shift+R. All 3 persist with correct states.
2. **Browser restart:** Close browser, reopen to same URL. All todos present.
3. **Independent tabs:** Open in two tabs. Create in Tab A, refresh Tab B — todo appears.
4. **Backend restart:** Kill API process. Try create/toggle/delete — inline error appears, other todos unaffected. Restart API. Next action succeeds.
5. **Input preservation:** Stop API, type text, submit. Error shows, text stays in input. Restart API, submit again — succeeds.
6. **Docker volume:** `docker compose down && docker compose up -d`. Data survives.

## Architecture

- **Frontend:** React 19, Vite, TanStack Query (optimistic updates)
- **API:** Fastify 5, better-sqlite3, TypeBox validation, Pino JSON logging
- **Deployment:** Multi-stage Docker build (node:22 builder, node:22-alpine runtime)
- **Monorepo:** pnpm workspaces (`apps/api`, `apps/web`)

Every file and directory is justified by at least one FR or NFR — no speculative scaffolding (NFR19).

See [architecture.md](_bmad-output/planning-artifacts/architecture.md) for the full design document.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start API and web dev servers in parallel |
| `pnpm build` | Build both apps for production |
| `pnpm test` | Run all test suites |
| `pnpm typecheck` | TypeScript type checking across all packages |
| `pnpm bundle-check` | Verify frontend bundle is under 150 KB gzipped |
