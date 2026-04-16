import { readFileSync } from 'node:fs';
import Database, { type Database as SqliteDatabase, type Statement } from 'better-sqlite3';
import type { Todo } from './schemas.js';

export type DbTodo = {
  id: string;
  text: string;
  completed: 0 | 1;
  created_at: number;
};

export type OpenDb = {
  db: SqliteDatabase;
  listTodos: Statement<[], DbTodo>;
  getTodoById: Statement<[string], DbTodo>;
  createTodo: Statement<[string, string, number], unknown>;
  close(): void;
};

export function openDb(dbPath: string): OpenDb {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  const schemaSql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  db.exec(schemaSql);

  const listTodos = db.prepare<[], DbTodo>(
    'SELECT id, text, completed, created_at FROM todos ORDER BY created_at DESC',
  );
  const getTodoById = db.prepare<[string], DbTodo>(
    'SELECT id, text, completed, created_at FROM todos WHERE id = ?',
  );
  const createTodo = db.prepare<[string, string, number]>(
    'INSERT INTO todos (id, text, completed, created_at) VALUES (?, ?, 0, ?)',
  );

  return {
    db,
    listTodos,
    getTodoById,
    createTodo,
    close() {
      db.close();
    },
  };
}

export function toWireTodo(row: DbTodo): Todo {
  return {
    id: row.id,
    text: row.text,
    completed: row.completed === 1,
    createdAt: row.created_at,
  };
}

export function listTodosWire(db: OpenDb): Todo[] {
  return db.listTodos.all().map(toWireTodo);
}

export function createTodoWire(
  db: OpenDb,
  params: { id: string; text: string; createdAt: number },
): Todo {
  db.createTodo.run(params.id, params.text, params.createdAt);
  return { id: params.id, text: params.text, completed: false, createdAt: params.createdAt };
}
