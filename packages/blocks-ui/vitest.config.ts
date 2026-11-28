import { defineConfig } from 'vitest/config';
import { affectedTests } from '../../scripts/vitest-affected';

export default defineConfig({
  test: {
    ...affectedTests(import.meta.url),
    environment: 'jsdom',
    // Testing Library only registers its auto-cleanup when the test hooks are
    // global, and without it each render leaks into the next test's DOM.
    globals: true
  }
});
