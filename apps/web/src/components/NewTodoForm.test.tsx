import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewTodoForm } from './NewTodoForm';
import { renderWithClient } from '../test-utils';

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

function getMethod(args: unknown[]): string {
  const [input, init] = args;
  if (init && typeof init === 'object' && 'method' in init) {
    return (init as { method: string }).method;
  }
  if (input instanceof Request) {
    return input.method;
  }
  return 'GET';
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NewTodoForm', () => {
  it('happy path — optimistic insert, input clears on success', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((...args: unknown[]) => {
      if (getMethod(args) === 'POST') {
        return Promise.resolve(
          jsonResponse(
            { id: 'abc-123', text: 'buy milk', completed: false, createdAt: 1700000000000 },
            { status: 201 },
          ),
        );
      }
      return Promise.resolve(jsonResponse({ todos: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<NewTodoForm />);

    const input = screen.getByLabelText(/new todo/i);
    await user.type(input, 'buy milk');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/todos',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    await waitFor(() => {
      expect(input).toHaveValue('');
    });
  });

  it('validation error — inline error + input preserved', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((...args: unknown[]) => {
      if (getMethod(args) === 'POST') {
        return Promise.resolve(
          jsonResponse(
            { error: { code: 'VALIDATION_ERROR', message: 'text must NOT have fewer than 1 characters' } },
            { status: 400 },
          ),
        );
      }
      return Promise.resolve(jsonResponse({ todos: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<NewTodoForm />);

    const inputEl = screen.getByLabelText(/new todo/i);
    await user.type(inputEl, 'x');
    await user.keyboard('{Enter}');

    expect(
      await screen.findByText('Text must be between 1 and 500 characters.'),
    ).toBeInTheDocument();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(inputEl).toHaveValue('x');
  });

  it('network failure — inline error + input preserved', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((...args: unknown[]) => {
      if (getMethod(args) === 'POST') {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return Promise.resolve(jsonResponse({ todos: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<NewTodoForm />);

    const inputEl = screen.getByLabelText(/new todo/i);
    await user.type(inputEl, 'call plumber');
    await user.keyboard('{Enter}');

    expect(
      await screen.findByText("Couldn't save — check your connection and retry."),
    ).toBeInTheDocument();

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(inputEl).toHaveValue('call plumber');
  });

  it('empty input no-op — no request sent', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse({ todos: [] })),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<NewTodoForm />);

    const inputEl = screen.getByLabelText(/new todo/i);
    await user.type(inputEl, '   ');
    await user.keyboard('{Enter}');

    // Only GET calls should have been made (for the initial query), no POST
    await waitFor(() => {
      const postCalls = fetchMock.mock.calls.filter(
        (call: unknown[]) => getMethod(call) === 'POST',
      );
      expect(postCalls).toHaveLength(0);
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
