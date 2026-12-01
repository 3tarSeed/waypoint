import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['db-tests/**/*.test.ts', 'e2e/**/*.test.ts'], environment: 'node', globals: true, testTimeout: 30000 },
});
