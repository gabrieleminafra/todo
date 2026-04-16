import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { openDb } from './db.js';
import { registerRoutes } from './routes.js';
import { errorHandler } from './errorHandler.js';

const app = Fastify({
  logger: true,
  ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
}).withTypeProvider<TypeBoxTypeProvider>();

await app.register(helmet);

const dbPath = process.env.DB_PATH ?? './todo.sqlite';
const db = openDb(dbPath);

app.get('/api/v1/healthz', async () => ({ status: 'ok' }));

await registerRoutes(app, db);

app.setErrorHandler(errorHandler);

// Note: @fastify/static is intentionally not registered here — there is no
// apps/web/dist in dev. Static serving is wired in Story 4.5 (Docker build).

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
