export type Todo = {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function fetchTodos(): Promise<Todo[]> {
  const res = await fetch('/api/v1/todos');
  if (!res.ok) {
    let code = 'INTERNAL_ERROR';
    let message = '';
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      /* non-JSON body — code stays INTERNAL_ERROR, message stays '' */
    }
    throw new ApiError(res.status, code, message);
  }
  const body = (await res.json()) as { todos: Todo[] };
  return body.todos;
}

export async function createTodo(text: string): Promise<Todo> {
  const res = await fetch('/api/v1/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    let code = 'INTERNAL_ERROR';
    let message = '';
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(res.status, code, message);
  }
  return (await res.json()) as Todo;
}

export async function toggleTodo(id: string, completed: boolean): Promise<Todo> {
  const res = await fetch(`/api/v1/todos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed }),
  });
  if (!res.ok) {
    let code = 'INTERNAL_ERROR';
    let message = '';
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(res.status, code, message);
  }
  return (await res.json()) as Todo;
}

export async function deleteTodo(id: string): Promise<void> {
  const res = await fetch(`/api/v1/todos/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    let code = 'INTERNAL_ERROR';
    let message = '';
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      /* non-JSON body */
    }
    throw new ApiError(res.status, code, message);
  }
  // 204 No Content — no body to parse
}
