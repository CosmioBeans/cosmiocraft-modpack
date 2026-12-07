import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Tests build their own stand-in folders and servers; nothing may reach the real game folders.
    restoreMocks: true,
  },
});
