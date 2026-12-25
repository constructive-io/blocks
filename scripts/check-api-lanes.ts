// API lane guardrail (constructive-io/constructive-planning#2749): product code
// calls generated SDK operations or @constructive-io/data builders instead of
// writing GraphQL documents or introspection probes itself.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'graphql';
import ts from 'typescript';

type ViolationKind = 'operation' | 'introspection';

export type ApiLaneViolation = Readonly<{ file: string; line: number; kind: ViolationKind; excerpt: string }>;

const CONSOLE_BOUNDARIES = 'apps/blocks/src/blocks/console-kit/constructive';

const ALLOWLIST: Readonly<Record<string, readonly ViolationKind[]>> = {
  // @constructive-io/sdk has no notifications target.
  [`${CONSOLE_BOUNDARIES}/notifications-client.ts`]: ['operation'],
  // @constructive-io/sdk has no org profile or org profile grant models.
  [`${CONSOLE_BOUNDARIES}/organization-profiles-client.ts`]: ['operation'],
  // Schema capability discovery. A definition that introspects counts as introspection, not as an operation.
  [`${CONSOLE_BOUNDARIES}/constructive-graphql.ts`]: ['introspection'],
  // The published mock backend recognizes and answers introspection requests.
  'packages/sheets/src/testing/graphql-schema-mock.ts': ['introspection'],
};

const DATA_PACKAGE = 'packages/data/src/';
const TEST_FILE = /(^|\/)__(tests|mocks)__\/|\.(test|spec)\.[cm]?[jt]sx?$/;
const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const GRAPHQL_FILE = /\.(graphql|gql)$/;

// Stands in for interpolated values, so `query ${name} {` still reads as an operation.
const PLACEHOLDER = '_';
const OPERATION = /(?:^|[\n}])[ \t]*(?:query|mutation|subscription)\b\s*(?:[_A-Za-z]\w*)?\s*[({@]/;
const INTROSPECTION = /\b__(?:schema|type)\b/;
// A bare `{id}` also parses as GraphQL, but is how routes and messages write placeholders.
const PLACEHOLDER_TOKEN = /^\{\w+\}$/;
const STRING_OR_COMMENT = /"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|#[^\n]*/g;

type Text = Readonly<{ text: string; position: number }>;

const isConcatenation = (node: ts.Node): node is ts.BinaryExpression =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;

function flatten(node: ts.Expression): string {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => flatten(span.expression) + span.literal.text).join('');
  }
  if (isConcatenation(node)) return flatten(node.left) + flatten(node.right);
  if (ts.isParenthesizedExpression(node)) return flatten(node.expression);
  return PLACEHOLDER;
}

function scriptTexts(file: string, source: string): Text[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const texts: Text[] = [];
  const visit = (node: ts.Node, concatenated: boolean): void => {
    const joins = isConcatenation(node);
    if (!concatenated && (joins || ts.isStringLiteralLike(node) || ts.isTemplateExpression(node))) {
      texts.push({ text: flatten(node as ts.Expression), position: node.getStart(tree) });
    }
    ts.forEachChild(node, (child) => visit(child, joins || (concatenated && ts.isParenthesizedExpression(node))));
  };
  visit(tree, false);
  return texts;
}

const blank = (value: string) => value.replace(/[^\n]/g, ' ');

/** Splits a document after each top-level selection set, so every definition is judged on its own. */
function definitions(document: string): Text[] {
  // Braces inside GraphQL strings do not nest.
  const structure = document.replace(STRING_OR_COMMENT, blank);
  const parts: Text[] = [];
  let braces = 0;
  let parentheses = 0;
  let start = 0;
  for (let index = 0; index < structure.length; index += 1) {
    const character = structure[index];
    if (character === '(') parentheses += 1;
    else if (character === ')') parentheses -= 1;
    else if (character === '{') braces += 1;
    else if (character === '}') {
      braces -= 1;
      if (braces === 0 && parentheses === 0) {
        parts.push({ text: document.slice(start, index + 1), position: start });
        start = index + 1;
      }
    }
  }
  parts.push({ text: document.slice(start), position: start });
  return parts;
}

/** Whether the whole text is GraphQL, ignoring lines that only interpolate, such as a fragment. */
function isDocument(document: string): boolean {
  try {
    parse(document.replace(/^[ \t]*_[ \t]*$/gm, ''));
    return true;
  } catch {
    return false;
  }
}

const isShorthand = (definition: string) =>
  definition.trim().startsWith('{') && !PLACEHOLDER_TOKEN.test(definition.trim());

function fileViolations(file: string, source: string): ApiLaneViolation[] {
  const graphql = GRAPHQL_FILE.test(file);
  const lineAt = (position: number) => source.slice(0, position).split('\n').length;
  const texts = graphql ? [{ text: source, position: 0 }] : scriptTexts(file, source);

  return texts.flatMap(({ text, position }) => {
    // Blanked rather than removed, so offsets into a .graphql file still give its line numbers.
    const document = text.replace(STRING_OR_COMMENT, (token) => (token.startsWith('#') ? blank(token) : token));
    const parses = isDocument(document);
    return definitions(document).flatMap((definition) => {
      const introspects = INTROSPECTION.test(definition.text);
      if (!introspects && !OPERATION.test(definition.text) && !(parses && isShorthand(definition.text))) return [];
      const kind: ViolationKind = introspects ? 'introspection' : 'operation';
      if (ALLOWLIST[file]?.includes(kind)) return [];
      const start = definition.position + definition.text.search(/\S/);
      const excerpt = document.slice(start).split('\n')[0]!.trim().slice(0, 80);
      return [{ file, line: lineAt(graphql ? start : position), kind, excerpt }];
    });
  });
}

function sourceFiles(root: string, directory: string): string[] {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(root, file);
    return SCRIPT_FILE.test(file) || GRAPHQL_FILE.test(file) ? [file] : [];
  });
}

/** Checks every `apps/*\/src` and `packages/*\/src` tree under `root`. */
export function checkApiLanes(root: string): ApiLaneViolation[] {
  const files = ['apps', 'packages'].flatMap((group) => {
    const entries = readdirSync(root, { withFileTypes: true });
    if (!entries.some((entry) => entry.name === group)) return [];
    return readdirSync(path.join(root, group), { withFileTypes: true }).flatMap((workspace) => {
      const directory = `${group}/${workspace.name}`;
      if (!workspace.isDirectory() || !readdirSync(path.join(root, directory)).includes('src')) return [];
      return sourceFiles(root, `${directory}/src`);
    });
  });

  return files
    .filter((file) => !file.startsWith(DATA_PACKAGE) && !TEST_FILE.test(file))
    .sort()
    .flatMap((file) => fileViolations(file, readFileSync(path.join(root, file), 'utf8')));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const violations = checkApiLanes(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
  for (const { file, line, kind, excerpt } of violations) {
    console.error(`${file}:${line} handwritten GraphQL ${kind}: ${excerpt}`);
  }
  if (violations.length) {
    console.error(
      `\n${violations.length} API lane violation(s). Use a generated @constructive-io/sdk operation or an ` +
        '@constructive-io/data builder. A typed boundary for a missing SDK target goes in the allowlist in ' +
        'scripts/check-api-lanes.ts.',
    );
    process.exitCode = 1;
  } else {
    console.log('API lane guardrail passed.');
  }
}
