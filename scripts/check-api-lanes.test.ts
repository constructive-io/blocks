import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import { checkApiLanes } from './check-api-lanes';

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function check(files: Record<string, string>) {
  const root = mkdtempSync(path.join(tmpdir(), 'api-lanes-'));
  roots.push(root);
  for (const [file, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), source);
  }
  return checkApiLanes(root).map(({ file, line, kind }) => `${file}:${line} ${kind}`);
}

const product = 'apps/blocks/src/blocks/feature.ts';
const operation = 'export const DOCUMENT = `query Viewer { viewer { id } }`;';
const probe = "export const DOCUMENT = '{ __type(name: \"User\") { name } }';";
const boundaries = 'apps/blocks/src/blocks/console-kit/constructive';

describe('API lane guardrail', () => {
  for (const [name, source] of Object.entries({
    'named query': operation,
    'anonymous mutation': "run('mutation { signOut { ok } }');",
    'subscription with variables': 'run(`subscription Events($id: UUID!) { event(id: $id) { id } }`);',
    'directive before the selection': "run('query Viewer @live { viewer { id } }');",
    'interpolated operation name': 'run(`mutation ${name}($input: Input!) { run(input: $input) { id } }`);',
    'interpolated variables': 'run(`query Rows${args} { rows { id } }`);',
    'concatenated strings': "run('query ' + name + ' { viewer { id } }');",
    'multiline concatenation': "run('mutation Save' +\n  '($id: UUID!) { save(id: $id) { id } }');",
    'operation after a fragment': 'run(`${FRAGMENT}\n  query Viewer { viewer { ...F } }`);',
    'operation after a GraphQL comment': 'run(`\n  # current viewer\n  query Viewer { viewer { id } }`);',
    'anonymous shorthand': "run('{ viewer { id } }');",
    'shorthand with arguments': 'run(`\n  {\n    user(id: ${id}) { name }\n  }`);',
    'shorthand after a fragment': "run('fragment F on User { id } { viewer { ...F } }');",
    'shorthand with an interpolated fragment': 'run(`{ viewer { ...F } }\n  ${FRAGMENT}`);',
    'comment between the name and the selection': "run('query Viewer # current user\\n{ viewer { id } }');",
    'comment with a brace before a shorthand': "run('{ # }\\n  viewer { id } }');",
    'JSX attribute': 'const view = <Editor initial="query { viewer { id } }" />;',
  })) {
    it(`rejects a handwritten operation: ${name}`, () => {
      const file = name === 'JSX attribute' ? 'packages/ui/src/editor.tsx' : product;
      assert.equal(check({ [file]: source })[0]?.endsWith(' operation'), true);
    });
  }

  it('reports the file and line, including in .graphql files', () => {
    assert.deepEqual(
      check({
        [product]: `// header\n${operation}`,
        'packages/sheets/src/viewer.graphql': '# viewer\nquery Viewer {\n  viewer { id }\n}\n',
      }),
      [`${product}:2 operation`, 'packages/sheets/src/viewer.graphql:2 operation'],
    );
  });

  it('rejects __schema and __type introspection probes', () => {
    assert.deepEqual(
      check({
        [product]: probe,
        'packages/sheets/src/probe.ts': "run('{ __schema { queryType { name } } }');",
      }),
      [`${product}:1 introspection`, 'packages/sheets/src/probe.ts:1 introspection'],
    );
  });

  it('ignores inline GraphQL comments but not a # inside a GraphQL string', () => {
    const boundary = `${boundaries}/notifications-client.ts`;
    assert.deepEqual(check({ [boundary]: 'run(`query Inbox { inbox { id } } # no __schema here`);' }), []);
    assert.deepEqual(check({ [product]: "run('{ search(term: \"#\") { __typename } __schema { types { name } } }');" }), [
      `${product}:1 introspection`,
    ]);
  });

  it('does not let an introspection query exempt another operation in the same document', () => {
    const boundary = `${boundaries}/constructive-graphql.ts`;
    const schema = 'query Schema { __schema { types { ...T } } } fragment T on __Type { name }';
    for (const other of ['query Viewer { viewer { id } }', 'mutation { signOut { ok } }', '{ viewer { id } }']) {
      assert.deepEqual(check({ [boundary]: `run(\`${schema}\n${other}\`);` }), [`${boundary}:1 operation`], other);
    }
    assert.deepEqual(check({ [boundary]: `run(\`${schema}\`);` }), []);
  });

  it('allows comments, prose, __typename, and ordinary identifiers', () => {
    assert.deepEqual(
      check({
        [product]: [
          '// query Viewer { viewer { id } } reads __schema',
          "const label = 'query / onQueryChange';",
          "const help = 'The mutation failed. Retry the query (or reload).';",
          "const kind: 'query' | 'mutation' = 'query';",
          'const field = `__typename`;',
          'const key = `query-${id}`;',
          'const fields = result.__schema;',
          "const empty = '{}';",
          "const route = '{id}';",
          'const body = \'{"name": "viewer"}\';',
          "const message = '{count} items selected';",
          "const signature = '{ choices } | { skipped: true }';",
        ].join('\n'),
      }),
      [],
    );
  });

  it('exempts the data package, tests, and files outside product source', () => {
    assert.deepEqual(
      check({
        'packages/data/src/meta.ts': `${operation}\n${probe}`,
        'apps/blocks/src/feature.test.ts': operation,
        'packages/sheets/src/__tests__/harness.tsx': probe,
        'apps/blocks/e2e-live/live.ts': operation,
        'packages/sheets/dist/index.js': operation,
      }),
      [],
    );
    assert.deepEqual(check({ 'packages/data-extra/src/meta.ts': operation }), [
      'packages/data-extra/src/meta.ts:1 operation',
    ]);
  });

  it('limits each allowlisted boundary to the kind it was allowed for', () => {
    assert.deepEqual(
      check({
        [`${boundaries}/notifications-client.ts`]: `${operation}\n${probe}`,
        [`${boundaries}/constructive-graphql.ts`]: `${operation}\n${probe}\nrun('query Schema { __schema { queryType { name } } }');`,
      }),
      [
        `${boundaries}/constructive-graphql.ts:1 operation`,
        `${boundaries}/notifications-client.ts:2 introspection`,
      ],
    );
  });
});
