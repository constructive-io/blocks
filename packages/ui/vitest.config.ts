import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { affectedTests } from '../../scripts/vitest-affected';

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			'@constructive-io/ui/portal': fileURLToPath(new URL('./src/components/portal.tsx', import.meta.url)),
			'@constructive-io/react': fileURLToPath(
				new URL('./node_modules/@constructive-io/react/esm/index.js', import.meta.url),
			),
		},
	},
	test: {
		...affectedTests(import.meta.url),
		environment: 'jsdom',
		server: {
			deps: {
				inline: ['@constructive-io/react'],
			},
		},
		include: ['test/**/*.{test,spec}.{ts,tsx}'],
		exclude: ['**/node_modules/**', '**/dist/**'],
	},
});
