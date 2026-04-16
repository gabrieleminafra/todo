import { useState } from 'react';
import { useCreateTodo } from '../queries';
import { messageForCode } from '../errorMessages';
import { ApiError } from '../api';

export function NewTodoForm() {
  const [input, setInput] = useState('');
  const createTodo = useCreateTodo();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || createTodo.isPending) return;

    createTodo.mutate(trimmed, {
      onSuccess: () => setInput(''),
    });
  }

  const errorCode = createTodo.error instanceof ApiError
    ? createTodo.error.code
    : createTodo.error ? undefined : null;

  return (
    <form className="new-todo-form" onSubmit={handleSubmit}>
      <label htmlFor="new-todo-input" className="sr-only">New todo</label>
      <input
        id="new-todo-input"
        type="text"
        className="new-todo-form__input"
        value={input}
        onChange={e => setInput(e.target.value)}
        placeholder="What needs to be done?"
        maxLength={500}
        autoFocus
      />
      {errorCode !== null && (
        <p className="new-todo-form__error" role="alert">
          {messageForCode(errorCode)}
        </p>
      )}
    </form>
  );
}
