import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { openDb, type OpenDb } from './db.js';
import { registerRoutes } from './routes.js';
import { AppError } from './errors.js';
import { errorHandler } from './errorHandler.js';
import { uuidv7 } from './ids.js';

async function buildTestApp(): Promise<{ app: FastifyInstance; db: OpenDb }> {
  const app = Fastify({ logger: false }).withTypeProvider<TypeBoxTypeProvider>();
  const db = openDb(':memory:');

  // Test-only routes — never registered in production index.ts / routes.ts
  app.get('/__test/not-found', async () => {
    throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
  });
  app.get('/__test/boom', async () => {
    throw new Error('kaboom');
  });

  await registerRoutes(app, db);
  app.setErrorHandler(errorHandler);
  await app.ready();

  return { app, db };
}

describe('GET /api/v1/todos', () => {
  let ctx: { app: FastifyInstance; db: OpenDb };

  beforeEach(async () => {
    ctx = await buildTestApp();
  });

  afterEach(async () => {
    ctx.db.close();
    await ctx.app.close();
  });

  it('returns 200 with empty list when table is empty (AC #2)', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/todos' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.json()).toEqual({ todos: [] });
  });

  it('returns 200 with todos ordered by created_at DESC and correct wire shape (AC #3)', async () => {
    const insert = ctx.db.db.prepare(
      'INSERT INTO todos (id, text, completed, created_at) VALUES (?, ?, ?, ?)',
    );
    insert.run(uuidv7(), 'oldest', 0, 1000);
    insert.run(uuidv7(), 'middle', 0, 2000);
    insert.run(uuidv7(), 'newest', 0, 3000);

    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/todos' });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { todos: Array<Record<string, unknown>> };
    expect(body.todos).toHaveLength(3);
    expect(body.todos.map((t) => t.text)).toEqual(['newest', 'middle', 'oldest']);
    expect(body.todos.map((t) => t.createdAt)).toEqual([3000, 2000, 1000]);

    for (const t of body.todos) {
      expect(typeof t.id).toBe('string');
      expect(typeof t.text).toBe('string');
      expect(typeof t.completed).toBe('boolean');
      expect(typeof t.createdAt).toBe('number');
    }
  });

  it('maps SQLite integer booleans to JSON booleans on the wire (AC #3)', async () => {
    const insert = ctx.db.db.prepare(
      'INSERT INTO todos (id, text, completed, created_at) VALUES (?, ?, ?, ?)',
    );
    insert.run(uuidv7(), 'done', 1, 2000);
    insert.run(uuidv7(), 'not-done', 0, 1000);

    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/todos' });
    const body = res.json() as { todos: Array<{ text: string; completed: unknown }> };

    const done = body.todos.find((t) => t.text === 'done');
    const notDone = body.todos.find((t) => t.text === 'not-done');
    expect(done?.completed).toBe(true);
    expect(notDone?.completed).toBe(false);
    // Guard against the 0/1 wire-leak anti-pattern
    expect(done?.completed).not.toBe(1);
    expect(notDone?.completed).not.toBe(0);
  });
});

describe('error envelope (AC #6)', () => {
  let ctx: { app: FastifyInstance; db: OpenDb };

  beforeEach(async () => {
    ctx = await buildTestApp();
  });

  afterEach(async () => {
    ctx.db.close();
    await ctx.app.close();
  });

  it('maps AppError(404, NOT_FOUND) to 404 with the error envelope and no stack', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/__test/not-found' });

    expect(res.statusCode).toBe(404);
    const body = res.json() as { error: { code: string; message: string }; stack?: unknown };
    expect(body).toEqual({ error: { code: 'NOT_FOUND', message: 'Todo not found.' } });
    expect('stack' in body.error).toBe(false);
    expect('statusCode' in body).toBe(false);
    expect('err' in body).toBe(false);
    expect(res.payload).not.toContain('at ');
  });

  it('maps unknown errors to 500 INTERNAL_ERROR without leaking the original message', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/__test/boom' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
    });
    expect(res.payload).not.toContain('kaboom');
  });
});
