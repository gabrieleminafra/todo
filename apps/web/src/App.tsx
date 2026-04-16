import { NewTodoForm } from './components/NewTodoForm';
import { TodoList } from './components/TodoList';

export default function App() {
  return (
    <main id="app-root">
      <h1>todo</h1>
      <NewTodoForm />
      <TodoList />
    </main>
  );
}
