import { defineConfig } from 'vitest/config';
import { affectedTests } from '../../scripts/vitest-affected';

export default defineConfig({
	test: {
		...affectedTests(import.meta.url),
		// Node 25+ defines its own localStorage, which hides jsdom's unless a storage file is given.
		execArgv: ['--no-experimental-webstorage'],
	},
});
