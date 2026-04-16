import { Type, type Static } from '@sinclair/typebox';

export const TodoSchema = Type.Object({
  id: Type.String(),
  text: Type.String({ minLength: 1, maxLength: 500 }),
  completed: Type.Boolean(),
  createdAt: Type.Integer(),
});
export type Todo = Static<typeof TodoSchema>;

export const TodosListResponseSchema = Type.Object({ todos: Type.Array(TodoSchema) });
export type TodosListResponse = Static<typeof TodosListResponseSchema>;

export const CreateTodoBodySchema = Type.Object({
  text: Type.String({ minLength: 1, maxLength: 500 }),
});
export type CreateTodoBody = Static<typeof CreateTodoBodySchema>;

export const UpdateTodoBodySchema = Type.Object(
  { completed: Type.Boolean() },
  { additionalProperties: false },
);
export type UpdateTodoBody = Static<typeof UpdateTodoBodySchema>;

export const ErrorSchema = Type.Object({
  error: Type.Object({ code: Type.String(), message: Type.String() }),
});
export type ErrorResponse = Static<typeof ErrorSchema>;
