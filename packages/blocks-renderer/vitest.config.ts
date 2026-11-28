import { defineConfig } from 'vitest/config';
import { affectedTests } from '../../scripts/vitest-affected';

export default defineConfig({
	test: {
		...affectedTests(import.meta.url),
		environment: 'node',
		include: ['src/**/*.{test,spec}.{ts,tsx}'],
	},
	esbuild: {
		jsx: 'automatic',
	},
});
