const selectorMethods = new Set(['locator', 'frameLocator', '$', '$$', '$eval', '$$eval', 'waitForSelector']);
const semanticKey = /^\[\s*data-(?:col-key|testid)\s*=\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\w\0-]+)\s*\]$/u;
const quotedText = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')$/u;
const textEngine = /^\*?text\s*=/u;

function staticSelector(argument) {
  if (argument?.type === 'Literal' && typeof argument.value === 'string') {
    return argument.value.trim();
  }
  if (argument?.type === 'TemplateLiteral') {
    const parts = argument.quasis.map(({ value }) => value.cooked ?? value.raw);
    if (parts.some((part) => part.trim())) {
      return parts.join('\0').trim();
    }
  }
  return '';
}

function* selectorParts(selector) {
  let quote;
  let start = 0;
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector[index];
    if (char === '\\') {
      index += 1;
    } else if (quote) {
      if (char === quote) quote = undefined;
    } else if (char === '>' && selector[index + 1] === '>') {
      yield selector.slice(start, index).trim();
      index += 1;
      start = index + 1;
    } else if (char === '"' || char === "'" || char === '`') {
      const prefix = selector.slice(start, index).trimStart();
      if (!textEngine.test(prefix) || !prefix.replace(textEngine, '').trim()) quote = char;
    }
  }
  yield selector.slice(start).trim();
}

function brittleSelectorKind(selector) {
  for (const part of selectorParts(selector)) {
    if (!part || textEngine.test(part) || quotedText.test(part)) continue;
    if (/^(?:xpath\s*=|\(*\/\/|\.\/\/|\.\.)/u.test(part)) return 'xpath';
    if (part.includes('data-slot')) return 'dataSlot';
    if (!semanticKey.test(part) && !/^role\s*=/u.test(part)) return 'css';
  }
  return null;
}

export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'Prefer semantic Playwright locators to brittle selectors.' },
    schema: [],
    messages: {
      xpath: 'Avoid XPath selectors. Use getByRole, getByLabel, or getByTestId.',
      dataSlot: 'Avoid selecting by data-slot. Scope getByRole, getByLabel, or getByTestId to the owning component.',
      css: 'Avoid raw CSS selectors. Use getByRole, getByLabel, or getByTestId.',
    },
  },
  create(context) {
    return {
      CallExpression({ callee, arguments: [argument] }) {
        if (callee.type !== 'MemberExpression') return;
        const method = callee.computed ? callee.property.value : callee.property.name;
        if (!selectorMethods.has(method)) return;

        const messageId = brittleSelectorKind(staticSelector(argument));
        if (messageId) context.report({ node: argument, messageId });
      },
    };
  },
};
