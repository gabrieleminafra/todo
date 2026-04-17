import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

export default function globalSetup() {
  // Remove stale DB files so the server starts with a clean slate.
  // WAL/journal files must also be removed to avoid corruption.
  for (const ext of ['', '-journal', '-wal', '-shm']) {
    try {
      unlinkSync(resolve(`apps/api/todo.sqlite${ext}`));
    } catch {
      // File doesn't exist — nothing to clean
    }
  }
}
