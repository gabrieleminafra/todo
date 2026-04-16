import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TodoList } from './TodoList';
import { renderWithClient } from '../test-utils';

function stubFetchOnce(response: Response | Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response));
}

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoList', () => {
  it('renders loading state on initial fetch', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    renderWithClient(<TodoList />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('renders empty state when the list is empty', async () => {
    stubFetchOnce(jsonResponse({ todos: [] }));
    renderWithClient(<TodoList />);
    expect(await screen.findByText(/nothing to do/i)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders the list in the order the API returned', async () => {
    stubFetchOnce(jsonResponse({
      todos: [
        { id: '3', text: 'third', completed: false, createdAt: 3000 },
        { id: '2', text: 'second', completed: true,  createdAt: 2000 },
        { id: '1', text: 'first',  completed: false, createdAt: 1000 },
      ],
    }));
    renderWithClient(<TodoList />);
    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('third');
    expect(items[1]).toHaveTextContent('second');
    expect(items[2]).toHaveTextContent('first');
  });

  it('renders error state with Retry that re-invokes fetch', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(
        { error: { code: 'INTERNAL_ERROR', message: 'boom' } },
        { status: 500 },
      ))
      .mockResolvedValueOnce(jsonResponse({ todos: [] }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithClient(<TodoList />);
    const retry = await screen.findByRole('button', { name: /retry/i });
    expect(screen.getByText(/couldn't load your todos/i)).toBeInTheDocument();
    expect(screen.queryByText('boom')).not.toBeInTheDocument(); // FR19

    await userEvent.click(retry);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/nothing to do/i)).toBeInTheDocument();
  });
});
