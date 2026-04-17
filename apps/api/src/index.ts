import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import fastifyStatic from '@fastify/static';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { openDb } from './db.js';
import { registerRoutes } from './routes.js';
import { errorHandler } from './errorHandler.js';

const app = Fastify({
  logger: true,
  ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
}).withTypeProvider<TypeBoxTypeProvider>();

await app.register(helmet);

const webDistPath = join(import.meta.dirname, '../../web/dist');
const serveStatic = process.env.NODE_ENV === 'production' || existsSync(webDistPath);

if (serveStatic) {
  await app.register(fastifyStatic, {
    root: webDistPath,
    prefix: '/',
    wildcard: false,
  });
}

const dbPath = process.env.DB_PATH ?? './todo.sqlite';
const db = openDb(dbPath);

app.get('/api/v1/healthz', async () => ({ status: 'ok' }));

await registerRoutes(app, db);

app.setErrorHandler(errorHandler);

app.setNotFoundHandler(async (request, reply) => {
  if (request.url.startsWith('/api/')) {
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
  }
  const accept = request.headers.accept ?? '';
  if (serveStatic && accept.includes('text/html')) {
    return reply.sendFile('index.html');
  }
  return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
