import { test, expect } from '@playwright/test';

const API = 'http://localhost:3000/api/v1/todos';

async function deleteAllTodos() {
  const res = await fetch(API);
  const { todos } = (await res.json()) as { todos: { id: string }[] };
  await Promise.all(todos.map((t) => fetch(`${API}/${t.id}`, { method: 'DELETE' })));
}

test.beforeEach(async ({ page }) => {
  await deleteAllTodos();
  await page.goto('/');
});

test.describe('Todo App', () => {
  test('shows empty state when no todos exist', async ({ page }) => {
    await expect(page.getByText('Nothing to do. Add your first task.')).toBeVisible();
  });

  test('creates a new todo', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy milk');
    await input.press('Enter');

    await expect(page.getByRole('checkbox', { name: 'Buy milk' })).toBeVisible();
  });

  test('toggles a todo as completed', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Walk the dog');
    await input.press('Enter');

    const checkbox = page.getByRole('checkbox', { name: 'Walk the dog', exact: true });
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();

    await checkbox.click();
    await expect(page.getByRole('checkbox', { name: 'Walk the dog, completed' })).toBeChecked();
  });

  test('deletes a todo', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Clean the house');
    await input.press('Enter');

    const todoCheckbox = page.getByRole('checkbox', { name: 'Clean the house' });
    await expect(todoCheckbox).toBeVisible();

    await page.getByRole('button', { name: 'Delete: Clean the house' }).click();
    await expect(todoCheckbox).not.toBeVisible();
  });

  test('does not create a todo when submitting empty input', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');

    // Submit empty
    await input.press('Enter');

    // Submit whitespace only
    await input.fill('   ');
    await input.press('Enter');

    // Empty state should still be visible — no todo was created
    await expect(page.getByText('Nothing to do. Add your first task.')).toBeVisible();
  });

  test('full lifecycle: create, toggle, and delete', async ({ page }) => {
    const input = page.getByPlaceholder('What needs to be done?');

    // Create
    await input.fill('Read a book');
    await input.press('Enter');

    const checkbox = page.getByRole('checkbox', { name: 'Read a book', exact: true });
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();

    // Toggle
    await checkbox.click();
    const completedCheckbox = page.getByRole('checkbox', { name: 'Read a book, completed' });
    await expect(completedCheckbox).toBeChecked();

    // Delete
    await page.getByRole('button', { name: /Delete: Read a book/ }).click();
    await expect(completedCheckbox).not.toBeVisible();

    // Back to empty state
    await expect(page.getByText('Nothing to do. Add your first task.')).toBeVisible();
  });
});
