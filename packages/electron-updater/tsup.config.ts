import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: {
      index: 'src/index.ts',
      main: 'src/main/index.ts',
      forge: 'src/forge/index.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: false,
    external: ['electron'],
    treeshake: true,
    splitting: false,
  },
  {
    entry: {
      renderer: 'src/renderer/index.ts',
    },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: false,
    external: [
      'react',
      'react-dom',
      'sonner',
      'lucide-react',
      /^@constructive-io\/ui(\/|$)/,
    ],
    treeshake: true,
    splitting: false,
    banner: {
      js: '"use client";',
    },
  },
]);
