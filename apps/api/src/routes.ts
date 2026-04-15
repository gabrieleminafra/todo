import type { FastifyInstance } from 'fastify';
import { listTodosWire, type OpenDb } from './db.js';
import { TodosListResponseSchema } from './schemas.js';

export async function registerRoutes(app: FastifyInstance, db: OpenDb): Promise<void> {
  app.get(
    '/api/v1/todos',
    { schema: { response: { 200: TodosListResponseSchema } } },
    async () => ({ todos: listTodosWire(db) }),
  );
}
