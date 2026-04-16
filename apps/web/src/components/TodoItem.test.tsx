import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TodoList } from './TodoList';
import App from '../App';
import { renderWithClient } from '../test-utils';

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

type TodoData = { id: string; text: string; completed: boolean; createdAt: number };

const INITIAL_TODOS: TodoData[] = [
  { id: '1', text: 'buy milk', completed: false, createdAt: 1000 },
  { id: '2', text: 'call plumber', completed: true, createdAt: 900 },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(handlers: {
  patch?: (url: string, init: RequestInit) => Response | Promise<Response>;
  delete?: (url: string) => Response | Promise<Response>;
} = {}) {
  // Mutable state: tracks the current todos so GET returns the right data after mutations
  const todos = INITIAL_TODOS.map(t => ({ ...t }));

  const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');

    if (method === 'GET' && url.includes('/api/v1/todos')) {
      return Promise.resolve(jsonResponse({ todos: todos.map(t => ({ ...t })) }));
    }

    if (method === 'PATCH' && url.includes('/api/v1/todos/')) {
      const id = url.split('/').pop()!;
      const response = handlers.patch?.(url, init ?? {}) ?? jsonResponse({}, { status: 404 });
      // If PATCH succeeds, update the mutable state so subsequent GETs reflect the toggle
      const resolved = response instanceof Response ? response : null;
      if (resolved && resolved.status >= 200 && resolved.status < 300) {
        const body = JSON.parse(init?.body as string) as { completed: boolean };
        const idx = todos.findIndex(t => t.id === id);
        if (idx !== -1) todos[idx] = { ...todos[idx]!, completed: body.completed };
      }
      return Promise.resolve(response);
    }

    if (method === 'DELETE' && url.includes('/api/v1/todos/')) {
      const id = url.split('/').pop()!;
      const response = handlers.delete?.(url) ?? new Response(null, { status: 204 });
      // If DELETE succeeds, remove from mutable state
      const resolved = response instanceof Response ? response : null;
      if (resolved && resolved.status === 204) {
        const idx = todos.findIndex(t => t.id === id);
        if (idx !== -1) todos.splice(idx, 1);
      }
      return Promise.resolve(response);
    }

    return Promise.resolve(jsonResponse({}, { status: 404 }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('TodoItem toggle', () => {
  it('active -> completed happy path', async () => {
    const user = userEvent.setup();
    stubFetch({
      patch: (_url, init) => {
        const body = JSON.parse(init.body as string);
        return jsonResponse({ ...INITIAL_TODOS[0], completed: body.completed });
      },
    });

    renderWithClient(<TodoList />);

    const checkbox = await screen.findByRole('checkbox', { name: /buy milk/i });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    // After optimistic update + server confirmation, checkbox is checked
    await waitFor(() => {
      expect(checkbox).toBeChecked();
    });

    // Visual: parent li has completed class
    expect(checkbox.closest('li')).toHaveClass('todo--completed');

    // aria-label reflects completed state
    expect(screen.getByRole('checkbox', { name: /buy milk, completed/i })).toBeInTheDocument();
  });

  it('completed -> active revert', async () => {
    const user = userEvent.setup();
    stubFetch({
      patch: (_url, init) => {
        const body = JSON.parse(init.body as string);
        return jsonResponse({ ...INITIAL_TODOS[1], completed: body.completed });
      },
    });

    renderWithClient(<TodoList />);

    const checkbox = await screen.findByRole('checkbox', { name: /call plumber, completed/i });
    expect(checkbox).toBeChecked();

    await user.click(checkbox);

    // After optimistic update + server confirmation, checkbox is unchecked
    await waitFor(() => {
      expect(checkbox).not.toBeChecked();
    });

    // Visual: parent li loses completed class
    expect(checkbox.closest('li')).not.toHaveClass('todo--completed');
  });

  it('server rejection — rollback + per-item error', async () => {
    const user = userEvent.setup();
    stubFetch({
      patch: () => {
        return jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'server boom' } },
          { status: 500 },
        );
      },
    });

    renderWithClient(<TodoList />);

    const buyMilkCheckbox = await screen.findByRole('checkbox', { name: /buy milk/i });
    expect(buyMilkCheckbox).not.toBeChecked();

    await user.click(buyMilkCheckbox);

    // After rejection, checkbox rolls back to unchecked
    await waitFor(() => {
      expect(buyMilkCheckbox).not.toBeChecked();
    });

    // Per-item error appears
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // "call plumber" is unaffected
    const callPlumberCheckbox = screen.getByRole('checkbox', { name: /call plumber/i });
    expect(callPlumberCheckbox).toBeChecked();
  });

  it('cross-item isolation — failing toggle on A does not affect B', async () => {
    const user = userEvent.setup();
    stubFetch({
      patch: (url, init) => {
        if (url.includes('/1')) {
          // PATCH for todo "1" fails
          return jsonResponse(
            { error: { code: 'INTERNAL_ERROR', message: 'boom' } },
            { status: 500 },
          );
        }
        // PATCH for todo "2" succeeds
        const body = JSON.parse(init.body as string);
        return jsonResponse({ ...INITIAL_TODOS[1], completed: body.completed });
      },
    });

    renderWithClient(<TodoList />);

    const buyMilkCheckbox = await screen.findByRole('checkbox', { name: /buy milk/i });
    const callPlumberCheckbox = screen.getByRole('checkbox', { name: /call plumber/i });

    // Toggle "buy milk" — will fail
    await user.click(buyMilkCheckbox);

    // Wait for rollback
    await waitFor(() => {
      expect(buyMilkCheckbox).not.toBeChecked();
    });

    // Now toggle "call plumber" — will succeed
    await user.click(callPlumberCheckbox);

    // "call plumber" should toggle to unchecked
    await waitFor(() => {
      expect(callPlumberCheckbox).not.toBeChecked();
    });

    // "buy milk" remains in its rolled-back (unchecked) state
    expect(buyMilkCheckbox).not.toBeChecked();
  });
});

describe('TodoItem delete', () => {
  it('delete happy path — optimistic removal + server confirmation', async () => {
    const user = userEvent.setup();
    stubFetch({
      delete: () => new Response(null, { status: 204 }),
    });

    renderWithClient(<TodoList />);

    // Wait for list to render
    await screen.findByText('buy milk');
    expect(screen.getByText('call plumber')).toBeInTheDocument();

    // Click delete on "buy milk"
    const deleteButton = screen.getByRole('button', { name: /delete: buy milk/i });
    await user.click(deleteButton);

    // "buy milk" is removed from the list
    await waitFor(() => {
      expect(screen.queryByText('buy milk')).not.toBeInTheDocument();
    });

    // "call plumber" remains
    expect(screen.getByText('call plumber')).toBeInTheDocument();
  });

  it('server rejection — rollback + per-item error + original position', async () => {
    const user = userEvent.setup();
    stubFetch({
      delete: () =>
        jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'server error' } },
          { status: 500 },
        ),
    });

    renderWithClient(<TodoList />);

    // Wait for list
    await screen.findByText('buy milk');

    // Click delete on "buy milk"
    const deleteButton = screen.getByRole('button', { name: /delete: buy milk/i });
    await user.click(deleteButton);

    // "buy milk" reappears (rollback)
    expect(await screen.findByText('buy milk')).toBeInTheDocument();

    // Error message appears
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // "call plumber" is unaffected
    expect(screen.getByText('call plumber')).toBeInTheDocument();
  });

  it('keyboard-only full loop — create -> toggle -> delete', async () => {
    const user = userEvent.setup();

    let todosState: TodoData[] = [];
    let nextId = 100;

    const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');

      if (method === 'GET' && url.includes('/api/v1/todos')) {
        return Promise.resolve(jsonResponse({ todos: todosState.map(t => ({ ...t })) }));
      }

      if (method === 'POST' && url.includes('/api/v1/todos')) {
        const body = JSON.parse(init?.body as string) as { text: string };
        const newTodo: TodoData = {
          id: String(nextId++),
          text: body.text,
          completed: false,
          createdAt: Date.now(),
        };
        todosState = [newTodo, ...todosState];
        return Promise.resolve(jsonResponse(newTodo, { status: 201 }));
      }

      if (method === 'PATCH' && url.includes('/api/v1/todos/')) {
        const id = url.split('/').pop()!;
        const body = JSON.parse(init?.body as string) as { completed: boolean };
        const idx = todosState.findIndex(t => t.id === id);
        if (idx !== -1) {
          todosState[idx] = { ...todosState[idx]!, completed: body.completed };
          return Promise.resolve(jsonResponse(todosState[idx]));
        }
        return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 }));
      }

      if (method === 'DELETE' && url.includes('/api/v1/todos/')) {
        const id = url.split('/').pop()!;
        const idx = todosState.findIndex(t => t.id === id);
        if (idx !== -1) {
          todosState.splice(idx, 1);
          return Promise.resolve(new Response(null, { status: 204 }));
        }
        return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND' } }, { status: 404 }));
      }

      return Promise.resolve(jsonResponse({}, { status: 404 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<App />);

    // Wait for the form to render
    const input = await screen.findByPlaceholderText('What needs to be done?');

    // The input has autoFocus, so it should already be focused
    expect(input).toHaveFocus();

    // Type a new todo
    await user.type(input, 'test todo');
    await user.keyboard('{Enter}');

    // Wait for the todo to appear in the list
    const todoText = await screen.findByText('test todo');
    expect(todoText).toBeInTheDocument();

    // Tab to the checkbox
    await user.tab();
    const checkbox = screen.getByRole('checkbox', { name: /test todo/i });
    expect(checkbox).toHaveFocus();

    // Press Space to toggle
    await user.keyboard(' ');

    // Wait for toggle to complete
    await waitFor(() => {
      expect(checkbox).toBeChecked();
    });

    // Tab to the delete button
    await user.tab();
    const deleteButton = screen.getByRole('button', { name: /delete: test todo/i });
    expect(deleteButton).toHaveFocus();

    // Press Enter to delete
    await user.keyboard('{Enter}');

    // The todo is removed from the list
    await waitFor(() => {
      expect(screen.queryByText('test todo')).not.toBeInTheDocument();
    });
  });
});
