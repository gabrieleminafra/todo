import type { FastifyInstance } from 'fastify';
import type { Static } from '@sinclair/typebox';
import { createTodoWire, listTodosWire, type OpenDb } from './db.js';
import { CreateTodoBodySchema, TodoSchema, TodosListResponseSchema } from './schemas.js';
import { uuidv7 } from './ids.js';

export async function registerRoutes(app: FastifyInstance, db: OpenDb): Promise<void> {
  app.get(
    '/api/v1/todos',
    { schema: { response: { 200: TodosListResponseSchema } } },
    async () => ({ todos: listTodosWire(db) }),
  );

  app.post<{ Body: Static<typeof CreateTodoBodySchema> }>(
    '/api/v1/todos',
    {
      schema: {
        body: CreateTodoBodySchema,
        response: { 201: TodoSchema },
      },
    },
    async (request, reply) => {
      const { text } = request.body;
      const id = uuidv7();
      const createdAt = Date.now();
      const todo = createTodoWire(db, { id, text, createdAt });
      return reply.code(201).send(todo);
    },
  );
}
