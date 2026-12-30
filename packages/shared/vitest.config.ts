import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/types/**'],
      // The package is constants plus the Zod schemas both apps validate with, and every rule
      // (blank handling, refinements, defaults, messages) is tested, so keep the bar high: a new
      // rule ships with its test. `pnpm test` enforces this in CI.
      thresholds: {
        lines: 95,
        functions: 95,
        statements: 95,
        // Only a few dozen branches in total, so leave room for one or two.
        branches: 90,
      },
    },
  },
});
