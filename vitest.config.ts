import { defineConfig } from 'vitest/config';

// Unit tests: *.spec.ts next to the code.
export default defineConfig({
  test: { globals: true, include: ['**/*.spec.ts'] },
});
