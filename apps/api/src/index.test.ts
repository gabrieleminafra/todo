import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { openDb, type OpenDb } from './db.js';
import { registerRoutes } from './routes.js';
import { AppError } from './errors.js';
import { errorHandler } from './errorHandler.js';
import { uuidv7 } from './ids.js';

async function seedTodo(app: FastifyInstance, text = 'test todo') {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/todos',
    payload: { text },
  });
  expect(res.statusCode).toBe(201);
  return res.json() as { id: string; text: string; completed: boolean; createdAt: number };
}

async function buildTestApp(): Promise<{ app: FastifyInstance; db: OpenDb }> {
  const app = Fastify({
    logger: false,
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  }).withTypeProvider<TypeBoxTypeProvider>();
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

describe('POST /api/v1/todos', () => {
  let ctx: { app: FastifyInstance; db: OpenDb };

  beforeEach(async () => {
    ctx = await buildTestApp();
  });

  afterEach(async () => {
    ctx.db.close();
    await ctx.app.close();
  });

  it('creates a todo and returns 201 with correct wire shape (AC #1)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload: { text: 'buy milk' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(typeof body.id).toBe('string');
    expect(body.text).toBe('buy milk');
    expect(body.completed).toBe(false);
    expect(typeof body.createdAt).toBe('number');
    expect(Math.abs(body.createdAt - Date.now())).toBeLessThan(5000);
  });

  it.each([
    ['missing text', {}],
    ['empty text', { text: '' }],
    ['text too long', { text: 'a'.repeat(501) }],
    ['wrong type', { text: 42 }],
  ] as const)('rejects %s with 400 VALIDATION_ERROR (AC #3)', async (_label, payload) => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload,
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(typeof body.error.message).toBe('string');
    // NFR22: no stack traces or internal identifiers
    expect(res.payload).not.toContain('at ');
    // NFR22: no body/ prefix paths leaking schema internals
    expect(res.payload).not.toContain('body/');
  });

  it('accepts 1-char text (AC #4)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload: { text: 'a' },
    });
    expect(res.statusCode).toBe(201);
  });

  it('accepts 500-char text (AC #4)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload: { text: 'a'.repeat(500) },
    });
    expect(res.statusCode).toBe(201);
  });

  it('persists the todo — appears in subsequent GET (AC #2)', async () => {
    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload: { text: 'persist check' },
    });
    const created = createRes.json();

    const listRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/todos',
    });
    const list = listRes.json();
    expect(
      list.todos.some((t: { id: string; text: string }) => t.id === created.id && t.text === 'persist check'),
    ).toBe(true);
  });

  it('rejects non-JSON body with 400 (AC #3)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      headers: { 'content-type': 'text/plain' },
      payload: 'hello',
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects malformed JSON body with 400 (not 500)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      headers: { 'content-type': 'application/json' },
      payload: '{broken',
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error.code).toBe('BAD_REQUEST');
    expect(body.error.message).toBe('Invalid request.');
  });

  it('returns bare object, not wrapped in data/todo (AC #1)', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/todos',
      payload: { text: 'bare object check' },
    });
    const body = res.json();
    expect(body.data).toBeUndefined();
    expect(body.todo).toBeUndefined();
    expect(body.id).toBeDefined();
    expect(body.text).toBe('bare object check');
  });
});

describe('PATCH /api/v1/todos/:id', () => {
  let ctx: { app: FastifyInstance; db: OpenDb };

  beforeEach(async () => {
    ctx = await buildTestApp();
  });

  afterEach(async () => {
    ctx.db.close();
    await ctx.app.close();
  });

  it('toggles active todo to completed (AC #1)', async () => {
    const todo = await seedTodo(ctx.app);
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/todos/${todo.id}`,
      payload: { completed: true },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.id).toBe(todo.id);
    expect(body.completed).toBe(true);
    expect(body.text).toBe(todo.text);
    expect(typeof body.createdAt).toBe('number');
  });

  it('reverts completed todo to active (AC #2)', async () => {
    const todo = await seedTodo(ctx.app);
    await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/todos/${todo.id}`,
      payload: { completed: true },
    });
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/todos/${todo.id}`,
      payload: { completed: false },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().completed).toBe(false);
  });

  it('persists the update — appears in subsequent GET (AC #1)', async () => {
    const todo = await seedTodo(ctx.app);
    await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/todos/${todo.id}`,
      payload: { completed: true },
    });
    const listRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/todos',
    });
    const list = listRes.json();
    const found = list.todos.find((t: { id: string }) => t.id === todo.id);
    expect(found.completed).toBe(true);
  });

  it('returns 404 NOT_FOUND for unknown id (AC #4)', async () => {
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/v1/todos/nonexistent-id',
      payload: { completed: true },
    });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.message).toBe('Todo not found.');
  });

  it.each([
    ['missing completed', {}],
    ['wrong type', { completed: 'true' }],
    ['extra field', { completed: true, text: 'edited' }],
  ])('rejects %s with 400 VALIDATION_ERROR (AC #5)', async (_label, payload) => {
    const todo = await seedTodo(ctx.app);
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/todos/${todo.id}`,
      payload,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('DELETE /api/v1/todos/:id', () => {
  let ctx: { app: FastifyInstance; db: OpenDb };

  beforeEach(async () => {
    ctx = await buildTestApp();
  });

  afterEach(async () => {
    ctx.db.close();
    await ctx.app.close();
  });

  it('deletes a todo and returns 204 (AC #3)', async () => {
    const todo = await seedTodo(ctx.app);
    const res = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/todos/${todo.id}`,
    });
    expect(res.statusCode).toBe(204);
    expect(res.payload).toBe('');
  });

  it('persists the deletion — absent in subsequent GET (AC #3)', async () => {
    const todo = await seedTodo(ctx.app);
    await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/todos/${todo.id}`,
    });
    const listRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/todos',
    });
    const list = listRes.json();
    expect(list.todos.find((t: { id: string }) => t.id === todo.id)).toBeUndefined();
  });

  it('returns 404 NOT_FOUND for unknown id (AC #4)', async () => {
    const res = await ctx.app.inject({
      method: 'DELETE',
      url: '/api/v1/todos/nonexistent-id',
    });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.message).toBe('Todo not found.');
  });
});
