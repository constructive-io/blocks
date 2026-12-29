import { defineConfig } from 'tsup';

export default defineConfig({
	entry: ['src/index.ts', 'src/mime.tsx'],
	format: ['esm', 'cjs'],
	dts: true,
	sourcemap: true,
	clean: true,
	splitting: true,
	banner: {
		js: '"use client";',
	},
});
