import { defineConfig } from 'tsup';

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm', 'cjs'],
	dts: true,
	sourcemap: true,
	clean: true,
	external: [
		'react',
		'react-dom',
		'@constructive-io/blocks-ui',
		'@constructive-io/ui',
		'blocks-renderer',
		'blocks-schema',
		'meta-to-blocks',
	],
	treeshake: true,
	splitting: false,
	banner: {
		js: '"use client";',
	},
});
