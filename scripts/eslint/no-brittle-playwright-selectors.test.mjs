import { describe, it } from 'node:test';
import parser from '@typescript-eslint/parser';
import { RuleTester } from 'eslint';
import rule from './no-brittle-playwright-selectors.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const invalid = (code, messageId) => ({ code, errors: [{ messageId }] });
const locator = (selector) => 'page.locator(' + JSON.stringify(selector) + ')';

new RuleTester({ languageOptions: { parser } }).run('no-brittle-selectors', rule, {
  valid: [
    'page.getByRole("button", { name: "Save" })',
    'page.getByLabel("Name")',
    'page.getByTestId("feature-root")',
    'page.getByTitle("Preview").contentFrame()',
    'page.getByTestId("feature-root").locator("[data-col-key=name]")',
    locator('[data-testid="feature-trigger"]'),
    'root.locator(`[data-col-key="${columnKey}"]`)',
    locator('text=Results'),
    locator('"Results"'),
    locator('text=data-slot'),
    locator('text="a >> b"'),
    locator('"data-slot >> b"'),
    locator('text="Say \\"hello >> world\\"" >> [data-testid="greeting"]'),
    locator('[data-col-key="a >> b"]'),
    'page.locator(aLocator)',
    'page.locator(`${selector}`)',
    'page.locator()',
    'document.querySelector(".class")',
  ],
  invalid: [
    ...['xpath=//button', '//button', '(//button)[1]', './/button', '..'].map((selector) =>
      invalid(locator(selector), 'xpath'),
    ),
    invalid('page.waitForSelector("[data-slot=dialog-popup]")', 'dataSlot'),
    invalid('page.frameLocator("iframe.preview")', 'css'),
    invalid('frame.frameLocator("[data-slot=preview]")', 'dataSlot'),
    invalid(locator('text="a >> b" >> [data-slot=popup]'), 'dataSlot'),
    invalid(locator("text=can't >> .popup"), 'css'),
    invalid(locator('"Save" >> xpath=//button'), 'xpath'),
    invalid('popup.locator(`[data-slot="${slot}"]`)', 'dataSlot'),
    invalid('page.$(".trigger")', 'css'),
    invalid('page.$$("#trigger")', 'css'),
    invalid('page.$eval("button", (node) => node.textContent)', 'css'),
    invalid('page.$$eval("main > a[href]", (nodes) => nodes.length)', 'css'),
    ...[
      'aside + main',
      'li ~ li',
      'tr:nth-child(3)',
      'button:has-text("Save")',
      'css=button',
      '[aria-label=Save]',
      '[data-col-key=name] > input',
      '[data-testid=feature-root][data-state=open]',
    ].map((selector) => invalid(locator(selector), 'css')),
    invalid('page.locator(`#${id}`)', 'css'),
    invalid('root["locator"]<HTMLElement>("#status")', 'css'),
  ],
});
