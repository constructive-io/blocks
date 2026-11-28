import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Manifest = {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

function readManifest(directory: string): Manifest {
  return JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8')) as Manifest;
}

function workspaceDirectories(): Map<string, string> {
  const byName = new Map<string, string>();
  for (const group of ['apps', 'packages']) {
    for (const entry of readdirSync(path.join(root, group))) {
      const directory = path.join(root, group, entry);
      if (existsSync(path.join(directory, 'package.json'))) byName.set(readManifest(directory).name, directory);
    }
  }
  return byName;
}

function workspaceDependencies(packageDirectory: string): string[] {
  const byName = workspaceDirectories();
  const found = new Set<string>();
  const queue = [packageDirectory];
  while (queue.length > 0) {
    const manifest = readManifest(queue.pop()!);
    // A package can list the same name as a workspace devDependency and a plain
    // peer range, so check each map on its own.
    const entries = [manifest.dependencies, manifest.devDependencies, manifest.peerDependencies].flatMap((specs) =>
      Object.entries(specs ?? {}),
    );
    for (const [name, spec] of entries) {
      const directory = byName.get(name);
      if (!spec.startsWith('workspace:') || !directory || found.has(directory)) continue;
      found.add(directory);
      queue.push(directory);
    }
  }
  return [...found];
}

/**
 * With `VITEST_CHANGED=<git ref>`, `pnpm test` runs only the tests that the
 * diff since that ref can reach.
 *
 * `--changed` follows imports, but tests import other workspace packages from
 * their built `dist`, which git does not track. So a change in any workspace
 * package that this package depends on runs all of its tests.
 */
export function affectedTests(configUrl: string) {
  const changed = process.env.VITEST_CHANGED;
  if (!changed) return {};
  const packageDirectory = path.dirname(fileURLToPath(configUrl));
  return {
    changed,
    passWithNoTests: true,
    forceRerunTriggers: [
      // Vitest's defaults, which this list replaces.
      '**/package.json/**',
      '**/{vitest,vite}.config.*/**',
      ...workspaceDependencies(packageDirectory).map((directory) => `${directory}/**`),
      path.join(root, 'pnpm-lock.yaml'),
      path.join(root, 'tsconfig.json'),
      path.join(root, 'patches/**'),
      path.join(packageDirectory, 'tsconfig*.json'),
      path.join(packageDirectory, 'test/setup.*'),
    ],
  };
}
