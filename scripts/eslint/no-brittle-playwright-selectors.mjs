const selectorMethods = new Set(['locator', 'frameLocator', '$', '$$', '$eval', '$$eval', 'waitForSelector']);
const semanticKey = /^\[\s*data-(?:col-key|testid)\s*=\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\w\0-]+)\s*\]$/u;
const quotedText = /^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')$/u;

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

function brittleSelectorKind(selector) {
  if (/^(?:xpath\s*=|\(*\/\/|\.\/\/|\.\.)/u.test(selector)) {
    return 'xpath';
  }
  if (selector.includes('data-slot')) {
    return 'dataSlot';
  }
  if (
    !selector ||
    semanticKey.test(selector) ||
    quotedText.test(selector) ||
    (/^(?:text|role)\s*=/u.test(selector) && !selector.includes('>>'))
  ) {
    return null;
  }
  return 'css';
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
