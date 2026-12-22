import { vi } from 'vitest';

// next/server's connection() needs a live Next.js request; in unit tests there is none.
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: async () => {},
}));
