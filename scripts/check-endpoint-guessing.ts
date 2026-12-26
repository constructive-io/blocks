/**
 * Guardrail: endpoint URLs arrive complete from the backend or host. Source, scripts, config and doc
 * snippets must not build hostnames from service prefixes, append `/graphql`, or write
 * `NEXT_PUBLIC_*ENDPOINT` / `VITE_*ENDPOINT` env vars.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

type ViolationKind = 'hostname-prefix' | 'graphql-append' | 'endpoint-env';

export type EndpointViolation = Readonly<{ file: string; line: number; kind: ViolationKind; excerpt: string }>;

const SKIPPED_DIRECTORIES = new Set(['.git', '.next', '.turbo', '.local', 'node_modules', 'dist', 'build', 'coverage', 'out']);
const SKIPPED_PATHS = /(^|\/)public\/r$|^scripts\/check-endpoint-guessing\.test\.ts$/;

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const MARKDOWN_FILE = /\.mdx?$/;
const TEXT_FILE = /\.(sh|ya?ml)$|(^|\/)(package\.json|Dockerfile|\.env(\.(?!local$)[\w-]+)*)$/;
const SCRIPT_FENCE = /^(ts|tsx|js|jsx|typescript|javascript)$/;

const HOLE = '\u0000';
const PREFIXED_HOST = new RegExp(`(^|//|${HOLE}\\.)(api|auth|admin|storage)-${HOLE}`);
const GRAPHQL_PATH = /^\/?graphql\/?($|[?#])/;
const APPENDED_GRAPHQL = /\u0000\/graphql\/?($|[?#\s"'])/;
const ENV_NAME = /^(NEXT_PUBLIC|VITE)_([A-Z0-9_]*_)?ENDPOINTS?$/;
const ENV_LINE = /(^\s*(-\s*)?((export|ENV)\s+)?(NEXT_PUBLIC|VITE)_[A-Z0-9_]*ENDPOINTS?\s*[=:])|(\b(NEXT_PUBLIC|VITE)_[A-Z0-9_]*ENDPOINTS?=)/m;

const TEXT_RULES: readonly [ViolationKind, RegExp][] = [
  ['hostname-prefix', /(^|\/\/|=|\s|["'])(api|auth|admin|storage)-(\$[{(]?\w|<\w)/],
  ['graphql-append', /(\$\{?\w+\}?|\}\}|\))\/graphql(?![\w./-])/],
  ['endpoint-env', ENV_LINE],
];

type Found = Readonly<{ line: number; kind: ViolationKind; excerpt: string }>;

/** A string with every non-literal part replaced by a hole, plus its literal chunks. */
function flatten(node: ts.Expression): string {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => `${HOLE}${span.literal.text}`).join('');
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return flatten(node.left) + flatten(node.right);
  }
  if (ts.isParenthesizedExpression(node)) return flatten(node.expression);
  return HOLE;
}

function isConcatenation(node: ts.Node): node is ts.Expression {
  return ts.isTemplateExpression(node) ||
    (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken);
}

/** `a + '/graphql'` is an append even when `a` is itself a literal. */
function appendsLiteral(node: ts.Expression): boolean {
  return ts.isBinaryExpression(node) && ts.isStringLiteralLike(node.right) &&
    node.right.text.startsWith('/') && GRAPHQL_PATH.test(node.right.text);
}

function isGraphqlPath(node: ts.Expression | undefined): boolean {
  return !!node && GRAPHQL_PATH.test(flatten(node));
}

/** `[origin, 'graphql'].join('/')` */
function joinsGraphql(node: ts.CallExpression): boolean {
  if (!ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'join') return false;
  const parts = node.expression.expression;
  const separator = node.arguments[0];
  return !!separator && ts.isStringLiteralLike(separator) && separator.text === '/' &&
    ts.isArrayLiteralExpression(parts) && parts.elements.length > 1 && isGraphqlPath(parts.elements.at(-1));
}

function assignedName(node: ts.Expression): string | undefined {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)) {
    return node.argumentExpression.text;
  }
  return undefined;
}

function propertyName(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text;
  if (ts.isComputedPropertyName(name) && ts.isStringLiteralLike(name.expression)) return name.expression.text;
  return undefined;
}

function scriptViolations(file: string, source: string): Found[] {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: Found[] = [];
  const report = (node: ts.Node, kind: ViolationKind) => {
    const start = node.getStart(tree);
    found.push({
      line: tree.getLineAndCharacterOfPosition(start).line + 1,
      kind,
      excerpt: source.slice(start, node.end).split('\n')[0]!.slice(0, 100),
    });
  };

  const visit = (node: ts.Node, nested: boolean) => {
    if (!nested && (isConcatenation(node) || ts.isStringLiteralLike(node))) {
      const text = flatten(node as ts.Expression);
      if (PREFIXED_HOST.test(text)) report(node, 'hostname-prefix');
      if (APPENDED_GRAPHQL.test(text) || appendsLiteral(node as ts.Expression)) report(node, 'graphql-append');
      if (ENV_LINE.test(text) && /=/.test(text)) report(node, 'endpoint-env');
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'concat' && node.arguments.some(isGraphqlPath)) {
      report(node, 'graphql-append');
    }
    if (ts.isCallExpression(node) && joinsGraphql(node)) report(node, 'graphql-append');
    if (ts.isNewExpression(node) && node.expression.getText(tree) === 'URL' &&
      (node.arguments?.length ?? 0) > 1 && isGraphqlPath(node.arguments![0])) {
      report(node, 'graphql-append');
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const name = assignedName(node.left);
      if (name && ENV_NAME.test(name)) report(node, 'endpoint-env');
      if (name === 'pathname' && isGraphqlPath(node.right)) report(node, 'graphql-append');
    }
    if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) {
      const name = propertyName(node.name);
      if (name && ENV_NAME.test(name)) report(node, 'endpoint-env');
    }

    ts.forEachChild(node, (child) => visit(child, isConcatenation(node) || (nested && ts.isParenthesizedExpression(node))));
  };
  visit(tree, false);
  return found;
}

function textViolations(source: string): Found[] {
  return source.split('\n').flatMap((text, index) =>
    TEXT_RULES.filter(([, pattern]) => pattern.test(text))
      .map(([kind]) => ({ line: index + 1, kind, excerpt: text.trim().slice(0, 100) })));
}

/** Only fenced code is checked, so prose may still name the patterns it warns against. */
function markdownViolations(source: string): Found[] {
  return [...source.matchAll(/^([ \t]*)(```+|~~~+)[ \t]*([\w-]*)[^\n]*\n([\s\S]*?)^\1\2[ \t]*$/gm)].flatMap((block) => {
    const [, , , language = '', code = ''] = block;
    const offset = source.slice(0, block.index).split('\n').length;
    const found = SCRIPT_FENCE.test(language) ? scriptViolations(`snippet.${language}x`.replace(/xx$/, 'x'), code) : textViolations(code);
    return found.map((violation) => ({ ...violation, line: violation.line + offset }));
  });
}

function checkedFiles(root: string, directory = ''): string[] {
  return readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = directory ? `${directory}/${entry.name}` : entry.name;
    if (SKIPPED_PATHS.test(file)) return [];
    if (entry.isDirectory()) return SKIPPED_DIRECTORIES.has(entry.name) ? [] : checkedFiles(root, file);
    return entry.isFile() && [SCRIPT_FILE, MARKDOWN_FILE, TEXT_FILE].some((type) => type.test(file)) ? [file] : [];
  });
}

/** Checks every hand-written source, script, config and doc file under `root`. */
export function checkEndpointGuessing(root: string): EndpointViolation[] {
  return checkedFiles(root).sort().flatMap((file) => {
    const source = readFileSync(path.join(root, file), 'utf8');
    const found = SCRIPT_FILE.test(file)
      ? scriptViolations(file, source)
      : MARKDOWN_FILE.test(file) ? markdownViolations(source) : textViolations(source);
    return found.map((violation) => ({ file, ...violation }));
  });
}

function main(): void {
  const violations = checkEndpointGuessing(fileURLToPath(new URL('..', import.meta.url)));
  if (violations.length === 0) {
    console.log('Endpoint guessing guardrail passed.');
    return;
  }
  for (const { file, line, kind, excerpt } of violations) console.error(`${file}:${line}  ${kind}  ${excerpt}`);
  console.error('\nUse the complete endpoint URL supplied by the backend or host; do not derive hosts or paths.');
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
