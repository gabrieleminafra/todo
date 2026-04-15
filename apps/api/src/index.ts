import Fastify from 'fastify';
import helmet from '@fastify/helmet';

const app = Fastify({ logger: true });

await app.register(helmet);

app.get('/api/v1/healthz', async () => ({ status: 'ok' }));

// Note: @fastify/static is intentionally not registered here — there is no
// apps/web/dist in dev. Static serving is wired in Story 4.5 (Docker build).

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: '0.0.0.0' });
