import { useToggleTodo, useDeleteTodo } from '../queries';
import { messageForCode } from '../errorMessages';
import { ApiError } from '../api';
import type { Todo } from '../api';

export function TodoItem({ todo }: { todo: Todo }) {
  const toggleTodo = useToggleTodo();
  const deleteMutation = useDeleteTodo();

  const isMutatingThis =
    toggleTodo.isPending &&
    toggleTodo.variables?.id === todo.id;

  const isDeletingThis =
    deleteMutation.isPending &&
    deleteMutation.variables === todo.id;

  const errorForThis =
    toggleTodo.error &&
    toggleTodo.variables?.id === todo.id
      ? toggleTodo.error
      : null;

  const errorCode = errorForThis instanceof ApiError
    ? errorForThis.code
    : errorForThis ? undefined : null;

  const deleteErrorForThis =
    deleteMutation.error &&
    deleteMutation.variables === todo.id
      ? deleteMutation.error
      : null;

  const deleteErrorCode = deleteErrorForThis instanceof ApiError
    ? deleteErrorForThis.code
    : deleteErrorForThis ? undefined : null;

  // Show the first available error (toggle or delete) for this item
  const displayErrorCode = errorCode !== null ? errorCode : deleteErrorCode;

  function handleToggle() {
    toggleTodo.mutate({ id: todo.id, completed: !todo.completed });
  }

  function handleDelete() {
    deleteMutation.mutate(todo.id);
  }

  return (
    <li className={todo.completed ? 'todo todo--completed' : 'todo'}>
      <div className="todo__row">
        <label className="todo__label">
          <input
            type="checkbox"
            className="todo__checkbox"
            checked={todo.completed}
            onChange={handleToggle}
            disabled={isMutatingThis}
            aria-label={`${todo.text}${todo.completed ? ', completed' : ''}`}
          />
          <span className="todo__text">{todo.text}</span>
        </label>
        <button
          type="button"
          className="todo__delete"
          onClick={handleDelete}
          disabled={isDeletingThis}
          aria-label={`Delete: ${todo.text}`}
        >
          Delete
        </button>
      </div>
      {displayErrorCode !== null && (
        <p className="todo__error" role="alert">
          {messageForCode(displayErrorCode)}
        </p>
      )}
    </li>
  );
}
