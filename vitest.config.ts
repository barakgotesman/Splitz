import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.{ts,tsx}'],
    // Full-match AI playouts and screen tests are slow when the machine is busy; a tight
    // timeout made them fail only under load.
    testTimeout: 30_000,
  },
});
