import { defineConfig } from 'tsup';

const external = [
	'react',
	'react-dom',
	'@tanstack/react-query',
	'@tanstack/react-form',
	'@constructive-io/data',
	'@constructive-io/ui',
	'lucide-react',
	'@remixicon/react',
	'@internationalized/date',
	'react-aria-components',
	'react-leaflet',
	'leaflet',
];

const banner = { js: '"use client";' };

// Split both formats so contexts are shared across entry points. tsup runs the
// array configs concurrently, so the build script cleans dist once before tsup.
export default defineConfig([
	{
		entry: {
			index: 'src/index.ts',
			advanced: 'src/advanced.ts',
			presentational: 'src/presentational/index.ts',
			containers: 'src/containers/index.ts',
			auth: 'src/auth/index.ts',
			testing: 'src/testing/index.ts',
		},
		format: ['esm'],
		dts: true,
		platform: 'browser',
		target: 'es2022',
		sourcemap: true,
		clean: false,
		splitting: true,
		external,
		banner,
	},
	{
		entry: {
			index: 'src/index.ts',
			advanced: 'src/advanced.ts',
			presentational: 'src/presentational/index.ts',
			containers: 'src/containers/index.ts',
			auth: 'src/auth/index.ts',
			testing: 'src/testing/index.ts',
		},
		format: ['cjs'],
		dts: true,
		platform: 'browser',
		target: 'es2022',
		sourcemap: true,
		clean: false,
		splitting: true,
		external,
		banner,
	},
	{
		// On its own, without the client banner: it also runs in Node and on a server.
		entry: { import: 'src/import-export/headless.ts' },
		format: ['esm', 'cjs'],
		dts: true,
		platform: 'neutral',
		target: 'es2022',
		sourcemap: true,
		clean: false,
		splitting: false,
		external,
	},
]);
