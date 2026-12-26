/**
 * Ways the guardrail could fail: it misses a guess written as a template, a concatenation, a URL
 * resolution or a path assignment, or one written in a doc snippet, shell, YAML or env file; or it
 * rejects a supplied URL, an env var read, prose, or generated output.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { checkEndpointGuessing } from './check-endpoint-guessing';

function check(files: Record<string, string>) {
  const root = mkdtempSync(path.join(tmpdir(), 'endpoint-guessing-'));
  try {
    for (const [file, source] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), source);
    }
    return checkEndpointGuessing(root).map(({ file, line, kind }) => `${file}:${line} ${kind}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function lines(file: string, kind: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${file}:${index + 1} ${kind}`);
}

test('rejects hostnames built from service prefixes', () => {
  const file = 'apps/demo/e2e/hosts.ts';
  assert.deepEqual(check({
    [file]: [
      'export const a = `api-${db}`;',
      'export const b = `https://auth-${db}.${domain}`;',
      "export const c = 'admin-' + db + '.localhost';",
      'export const d = `${scheme}//storage-${db}`;',
    ].join('\n'),
  }), lines(file, 'hostname-prefix', 4));
});

test('rejects appending /graphql to an origin', () => {
  const file = 'packages/demo/src/url.ts';
  assert.deepEqual(check({
    [file]: [
      'export const a = `${origin}/graphql`;',
      "export const b = origin + '/graphql';",
      "export const c = origin.concat('/graphql');",
      "export const d = new URL('/graphql', origin);",
      "url.pathname = '/graphql';",
      'export const e = `${protocol}//${host}:${port}/graphql?x=1`;',
      'export const f = new URL(`/graphql?x=${y}`, origin);',
      "export const g = new URL('/graphql?x=' + y, origin);",
      "export const h = [origin, 'graphql'].join('/');",
    ].join('\n'),
  }), lines(file, 'graphql-append', 9));
});

test('rejects writing public endpoint env vars', () => {
  const file = 'scripts/env.ts';
  assert.deepEqual(check({
    [file]: [
      'process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT = url;',
      "process.env['VITE_AUTH_ENDPOINT'] ??= url;",
      'spawn(cmd, { env: { NEXT_PUBLIC_ADMIN_ENDPOINT: url } });',
      'writeFileSync(target, `VITE_ENDPOINT=${url}\\n`);',
    ].join('\n'),
  }), lines(file, 'endpoint-env', 4));
});

test('checks doc code blocks, shell, YAML and env files', () => {
  assert.deepEqual(check({
    'packages/demo/docs/GUIDE.md': [
      'Never write `${origin}/graphql` yourself.',
      '```tsx',
      'const endpoint = `https://api.example.com/db/${databaseId}/graphql`;',
      '```',
      '```bash',
      'NEXT_PUBLIC_GRAPHQL_ENDPOINT=https://x.test/query pnpm build',
      '```',
    ].join('\n'),
    'scripts/run.sh': 'curl "$ORIGIN/graphql"\nHOST=api-${DB}.localhost\n',
    '.github/workflows/ci.yml': 'env:\n  VITE_GRAPHQL_ENDPOINT: https://x.test/query\n',
    'apps/demo/.env.example': 'NEXT_PUBLIC_AUTH_ENDPOINT=https://x.test/query\n',
  }).sort(), [
    '.github/workflows/ci.yml:2 endpoint-env',
    'apps/demo/.env.example:1 endpoint-env',
    'packages/demo/docs/GUIDE.md:3 graphql-append',
    'packages/demo/docs/GUIDE.md:6 endpoint-env',
    'scripts/run.sh:1 graphql-append',
    'scripts/run.sh:2 hostname-prefix',
  ]);
});

test('checks package.json scripts', () => {
  const file = 'apps/demo/package.json';
  assert.deepEqual(check({
    [file]: [
      '{',
      '  "scripts": {',
      '    "build": "NEXT_PUBLIC_GRAPHQL_ENDPOINT=https://x.test/query next build",',
      '    "dev": "cross-env VITE_AUTH_ENDPOINT=https://x.test/query vite"',
      '  }',
      '}',
    ].join('\n'),
  }), [`${file}:3 endpoint-env`, `${file}:4 endpoint-env`]);
});

test('accepts supplied URLs, env reads, file paths and generated output', () => {
  assert.deepEqual(check({
    'apps/demo/src/config.ts': [
      "export const endpoint = 'https://data.local/graphql';",
      'export const fromHost = process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT!;',
      'const { VITE_AUTH_ENDPOINT } = import.meta.env;',
      'interface Env { NEXT_PUBLIC_AUTH_ENDPOINT: string }',
      'export const schema = `${directory}/graphql/schema.graphql`;',
      'export const id = `console-api-${index}`;',
      'export const path = `/v1/api-${version}`;',
      "export const folders = ['graphql', directory].join('/');",
      "export const names = [kind, 'graphql'].join(', ');",
    ].join('\n'),
    'apps/demo/.next/server.js': 'x = `${origin}/graphql`;',
    'packages/demo/dist/index.js': 'x = `api-${db}`;',
    'apps/demo/public/r/item.js': 'x = `api-${db}`;',
  }), []);
});
