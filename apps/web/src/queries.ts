import { useQuery } from '@tanstack/react-query';
import { fetchTodos, type Todo } from './api';

export function useTodos() {
  return useQuery<Todo[], Error>({
    queryKey: ['todos'],
    queryFn: fetchTodos,
  });
}
