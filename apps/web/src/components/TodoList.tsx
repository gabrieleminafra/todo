import { useTodos } from '../queries';

export function TodoList() {
  const { data, isPending, isError, refetch } = useTodos();

  if (isPending) {
    return <p role="status" aria-live="polite">Loading…</p>;
  }

  if (isError) {
    return (
      <div className="todo-list__error" role="alert">
        <p>We couldn't load your todos. Please try again.</p>
        <button type="button" onClick={() => refetch()}>Retry</button>
      </div>
    );
  }

  if (data.length === 0) {
    return <p className="todo-list__empty">Nothing to do. Add your first task.</p>;
  }

  return (
    <ul className="todo-list">
      {data.map(todo => (
        <li
          key={todo.id}
          className={todo.completed ? 'todo todo--completed' : 'todo'}
        >
          {todo.text}
        </li>
      ))}
    </ul>
  );
}
