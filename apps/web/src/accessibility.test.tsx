import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import App from './App';
import { NewTodoForm } from './components/NewTodoForm';
import { TodoList } from './components/TodoList';
import { renderWithClient } from './test-utils';

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

const AXE_OPTIONS = {
  runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('axe-core WCAG 2.1 AA audit', () => {
  it('empty state has zero violations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ todos: [] })),
    );

    const { container } = renderWithClient(<App />);
    await screen.findByText(/nothing to do/i);

    const results = await axe(container, AXE_OPTIONS);
    expect(results).toHaveNoViolations();
  });

  it('populated state (active + completed) has zero violations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          todos: [
            { id: '1', text: 'buy milk', completed: false, createdAt: 3000 },
            { id: '2', text: 'call plumber', completed: true, createdAt: 2000 },
            { id: '3', text: 'read book', completed: false, createdAt: 1000 },
          ],
        }),
      ),
    );

    const { container } = renderWithClient(<App />);
    await screen.findByText('buy milk');

    const results = await axe(container, AXE_OPTIONS);
    expect(results).toHaveNoViolations();
  });

  it('form error state has zero violations', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      if (method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            { error: { code: 'VALIDATION_ERROR', message: 'invalid' } },
            { status: 400 },
          ),
        );
      }
      return Promise.resolve(jsonResponse({ todos: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = renderWithClient(<NewTodoForm />);

    const input = screen.getByLabelText(/new todo/i);
    await user.type(input, 'x');
    await user.keyboard('{Enter}');

    await screen.findByRole('alert');

    const results = await axe(container, AXE_OPTIONS);
    expect(results).toHaveNoViolations();
  });

  it('list error state has zero violations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: { code: 'INTERNAL_ERROR', message: 'boom' } },
          { status: 500 },
        ),
      ),
    );

    const { container } = renderWithClient(<TodoList />);
    await screen.findByRole('alert');

    const results = await axe(container, AXE_OPTIONS);
    expect(results).toHaveNoViolations();
  });
});

describe('focus order', () => {
  it('Tab order follows form → items (checkbox → delete) in visual order', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          todos: [
            { id: '1', text: 'first todo', completed: false, createdAt: 2000 },
            { id: '2', text: 'second todo', completed: true, createdAt: 1000 },
          ],
        }),
      ),
    );

    renderWithClient(<App />);
    await screen.findByText('first todo');

    // autoFocus is intentional per FR13 — keyboard-first input
    const input = screen.getByPlaceholderText('What needs to be done?');
    expect(input).toHaveFocus();

    // Tab to first todo's checkbox
    await user.tab();
    expect(screen.getByRole('checkbox', { name: /first todo/i })).toHaveFocus();

    // Tab to first todo's delete button
    await user.tab();
    expect(screen.getByRole('button', { name: /delete: first todo/i })).toHaveFocus();

    // Tab to second todo's checkbox
    await user.tab();
    expect(screen.getByRole('checkbox', { name: /second todo/i })).toHaveFocus();

    // Tab to second todo's delete button
    await user.tab();
    expect(screen.getByRole('button', { name: /delete: second todo/i })).toHaveFocus();
  });
});

describe('keyboard operability', () => {
  it('full create → toggle → delete loop using only keyboard', async () => {
    const user = userEvent.setup();

    type TodoData = { id: string; text: string; completed: boolean; createdAt: number };
    let todosState: TodoData[] = [];
    let nextId = 100;

    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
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
      }),
    );

    renderWithClient(<App />);

    // autoFocus on input — keyboard-first per FR13
    const input = await screen.findByPlaceholderText('What needs to be done?');
    expect(input).toHaveFocus();

    // Create a todo via keyboard
    await user.type(input, 'keyboard test');
    await user.keyboard('{Enter}');
    await screen.findByText('keyboard test');

    // Tab to checkbox → Space to toggle
    await user.tab();
    const checkbox = screen.getByRole('checkbox', { name: /keyboard test/i });
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');
    await waitFor(() => {
      expect(checkbox).toBeChecked();
    });

    // Tab to delete → Enter to delete
    await user.tab();
    const deleteButton = screen.getByRole('button', { name: /delete: keyboard test/i });
    expect(deleteButton).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(screen.queryByText('keyboard test')).not.toBeInTheDocument();
    });
  });
});
