import { defineConfig } from 'tsup';

export default defineConfig({
	entry: {
		index: 'src/index.ts',
		'connected/index': 'src/connected/index.ts',
		'form-builder/index': 'src/form-builder/index.ts',
	},
	format: ['esm', 'cjs'],
	dts: true,
	sourcemap: true,
	clean: true,
	external: ['react', 'react-dom', '@tanstack/react-query', /^@constructive-io\/(data|ui)(\/|$)/, 'blocks-renderer', 'blocks-schema', 'meta-to-blocks'],
	treeshake: true,
	// Both entries must share one UserDirectoryContext, in CJS too.
	splitting: true,
	banner: {
		js: '"use client";',
	},
});
