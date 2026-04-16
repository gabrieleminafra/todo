import type { FastifyInstance } from 'fastify';
import type { Static } from '@sinclair/typebox';
import { createTodoWire, deleteTodoById, listTodosWire, updateTodoCompletionWire, type OpenDb } from './db.js';
import { CreateTodoBodySchema, TodoSchema, TodosListResponseSchema, UpdateTodoBodySchema } from './schemas.js';
import { uuidv7 } from './ids.js';
import { AppError } from './errors.js';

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

  app.patch<{ Params: { id: string }; Body: Static<typeof UpdateTodoBodySchema> }>(
    '/api/v1/todos/:id',
    {
      schema: {
        body: UpdateTodoBodySchema,
        response: { 200: TodoSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const { completed } = request.body;
      const todo = updateTodoCompletionWire(db, id, completed);
      if (!todo) throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
      return reply.code(200).send(todo);
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/v1/todos/:id',
    async (request, reply) => {
      const { id } = request.params;
      const deleted = deleteTodoById(db, id);
      if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Todo not found.');
      return reply.code(204).send();
    },
  );
}
