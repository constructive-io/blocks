import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';

import {
	buildGoogleFontsStylesheetUrl,
	GoogleFontsIntegrationCard,
	mergeGoogleFonts,
	parseGoogleFontsSnippet,
	SettingsStack,
	type GoogleFontsValue,
} from '../src/components/settings-cards';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function cleanupFontLinks() {
	document.head.querySelectorAll('link[data-constructive-google-fonts]').forEach((el) => el.remove());
}

afterEach(() => {
	cleanupFontLinks();
});

async function click(element: HTMLElement) {
	await act(async () => element.click());
}

async function fillTextarea(textarea: HTMLTextAreaElement, value: string) {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, value);
		textarea.dispatchEvent(new Event('input', { bubbles: true }));
	});
}

describe('parseGoogleFontsSnippet', () => {
	it('parses CSS2 multi-link embed snippets with preconnect links and HTML-encoded ampersands', () => {
		const snippet = `
			<link rel="preconnect" href="https://fonts.googleapis.com">
			<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
			<link href="https://fonts.googleapis.com/css2?family=Abril+Fatface&amp;family=Archivo+Narrow:ital,wght@0,400;0,700;1,400&amp;display=swap" rel="stylesheet">
		`;
		expect(parseGoogleFontsSnippet(snippet)).toEqual([
			{ family: 'Abril Fatface', spec: 'Abril+Fatface', stylesCount: 1 },
			{ family: 'Archivo Narrow', spec: 'Archivo+Narrow:ital,wght@0,400;0,700;1,400', stylesCount: 3 },
		]);
	});

	it('parses legacy CSS1 links with pipe-separated families and converts variants to CSS2 specs', () => {
		const snippet = '<link href="http://fonts.googleapis.com/css?family=Vollkorn|Crimson+Text:400,400i,700|Roboto:light,mediumitalic,bold" rel="stylesheet" type="text/css">';
		expect(parseGoogleFontsSnippet(snippet)).toEqual([
			{ family: 'Vollkorn', spec: 'Vollkorn', stylesCount: 1 },
			{ family: 'Crimson Text', spec: 'Crimson+Text:ital,wght@0,400;0,700;1,400', stylesCount: 3 },
			{ family: 'Roboto', spec: 'Roboto:ital,wght@0,300;0,700;1,500', stylesCount: 3 },
		]);
	});

	it('parses @import rules inside or outside style tags and bare URLs', () => {
		const importSnippet = `<style>@import url('https://fonts.googleapis.com/css2?family=Lora:wght@400;600;700&display=swap');</style>`;
		expect(parseGoogleFontsSnippet(importSnippet)).toEqual([
			{ family: 'Lora', spec: 'Lora:wght@400;600;700', stylesCount: 3 },
		]);

		const bareUrl = 'https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap';
		expect(parseGoogleFontsSnippet(bareUrl)).toEqual([
			{ family: 'Inter', spec: 'Inter:wght@100..900', stylesCount: 1 },
		]);
	});

	it('parses plain family names and rejects non-Google-Fonts URLs or markup', () => {
		expect(parseGoogleFontsSnippet('IBM Plex Sans, Playfair Display\nibm plex sans')).toEqual([
			{ family: 'IBM Plex Sans', spec: 'IBM+Plex+Sans', stylesCount: 1 },
			{ family: 'Playfair Display', spec: 'Playfair+Display', stylesCount: 1 },
		]);
		expect(parseGoogleFontsSnippet('<link href="https://example.com/evil.css" rel="stylesheet">')).toEqual([]);
		expect(parseGoogleFontsSnippet('<script>alert(1)</script>')).toEqual([]);
		expect(parseGoogleFontsSnippet('   ')).toEqual([]);
	});

	it('rejects CSS2 URLs with invalid axis selectors or out-of-range weights', () => {
		expect(
			parseGoogleFontsSnippet('https://fonts.googleapis.com/css2?family=Roboto:wght@9999&display=swap'),
		).toEqual([]);
		expect(
			parseGoogleFontsSnippet('https://fonts.googleapis.com/css2?family=Roboto:wght@&display=swap'),
		).toEqual([]);
		expect(
			parseGoogleFontsSnippet('https://fonts.googleapis.com/css2?family=Roboto:ital,wght@2,400&display=swap'),
		).toEqual([]);
		expect(
			parseGoogleFontsSnippet('https://fonts.googleapis.com/css2?family=Roboto:badaxis@abc&display=swap'),
		).toEqual([]);
	});
});

describe('mergeGoogleFonts & buildGoogleFontsStylesheetUrl', () => {
	it('preserves existing fonts and enabled state while deduplicating case-insensitively', () => {
		const existing = [
			{ family: 'Abril Fatface', spec: 'Abril+Fatface', stylesCount: 1, enabled: false },
			{ family: 'Crimson Text', spec: 'Crimson+Text', stylesCount: 1, enabled: true },
		];
		const incoming = [
			{ family: 'crimson text', spec: 'Crimson+Text:wght@400;600', stylesCount: 2 },
			{ family: 'Vollkorn', spec: 'Vollkorn', stylesCount: 1 },
		];
		const merged = mergeGoogleFonts(existing, incoming);
		expect(merged).toEqual([
			{ family: 'Abril Fatface', spec: 'Abril+Fatface', stylesCount: 1, enabled: false },
			{ family: 'Crimson Text', spec: 'Crimson+Text:wght@400;600', stylesCount: 2, enabled: true },
			{ family: 'Vollkorn', spec: 'Vollkorn', stylesCount: 1, enabled: true },
		]);
		expect(buildGoogleFontsStylesheetUrl(merged.filter((font) => font.enabled))).toBe(
			'https://fonts.googleapis.com/css2?family=Crimson+Text:wght@400;600&family=Vollkorn&display=swap',
		);
	});

	it('merges additional weights and italic styles into an already-installed font', () => {
		const existing = [
			{ family: 'Roboto', spec: 'Roboto:wght@400', stylesCount: 1, enabled: true },
		];
		const withBold = mergeGoogleFonts(existing, [
			{ family: 'Roboto', spec: 'Roboto:wght@700', stylesCount: 1 },
		]);
		expect(withBold).toEqual([
			{ family: 'Roboto', spec: 'Roboto:wght@400;700', stylesCount: 2, enabled: true },
		]);

		const withItalic = mergeGoogleFonts(withBold, [
			{ family: 'Roboto', spec: 'Roboto:ital,wght@1,400', stylesCount: 1 },
		]);
		expect(withItalic).toEqual([
			{ family: 'Roboto', spec: 'Roboto:ital,wght@0,400;0,700;1,400', stylesCount: 3, enabled: true },
		]);
	});
});

describe('GoogleFontsIntegrationCard', () => {
	it('opens from SettingsStack with plain "Google Fonts" title and supports add, deduplicate, toggle, delete, and live stylesheet sync', async () => {
		function Host() {
			const [googleFonts, setGoogleFonts] = React.useState<GoogleFontsValue>({
				enabled: true,
				fonts: [
					{ family: 'Abril Fatface', spec: 'Abril+Fatface', stylesCount: 1, enabled: false },
				],
			});
			return (
				<SettingsStack
					initialSection="integrations"
					integrations={{
						googleFonts: {
							value: googleFonts,
							onChange: setGoogleFonts,
						},
					}}
				/>
			);
		}

		const container = document.body.appendChild(document.createElement('div'));
		const root = createRoot(container);
		try {
			await act(async () => root.render(<Host />));

			const addGoogleFonts = document.querySelector<HTMLButtonElement>('button[aria-label="Add Google Fonts"]');
			expect(addGoogleFonts).toBeTruthy();
			await click(addGoogleFonts!);

			const cardHeading = Array.from(document.querySelectorAll('h2')).find(
				(heading) => heading.textContent === 'Google Fonts',
			);
			expect(cardHeading).toBeTruthy();
			expect(document.body.textContent).not.toContain('Connect Google Fonts');
			expect(document.body.textContent).not.toContain('Manage Google Fonts');

			const card = cardHeading!.closest('[data-slot="stack-card"]')!;
			const textarea = card.querySelector<HTMLTextAreaElement>('textarea')!;
			const submitBtn = Array.from(card.querySelectorAll('button')).find(
				(btn) => btn.textContent?.trim() === 'Submit',
			)!;

			// Invalid snippet shows alert
			await fillTextarea(textarea, '<script>bad()</script>');
			await click(submitBtn);
			expect(card.querySelector('[role="alert"]')?.textContent).toContain('Paste a valid Google Fonts');

			// Valid CSS2 snippet adds new fonts while preserving existing Abril Fatface
			await fillTextarea(
				textarea,
				'<link href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400&family=Abril+Fatface&display=swap" rel="stylesheet">',
			);
			await click(submitBtn);
			expect(textarea.value).toBe('');

			const listItems = Array.from(card.querySelectorAll('ul[aria-label="Installed Google Fonts"] > li'));
			expect(listItems).toHaveLength(2);
			expect(listItems[0].textContent).toContain('Abril Fatface');
			expect(listItems[0].textContent).toContain('1 style');
			expect(listItems[1].textContent).toContain('Archivo Narrow');
			expect(listItems[1].textContent).toContain('3 styles');

			// Live font-family applied on font name
			const previewHeading = listItems[1].querySelector<HTMLElement>('p')!;
			expect(previewHeading.style.fontFamily).toContain('Archivo Narrow');

			// Active stylesheet link injected in document.head for enabled font only; disabled font in preview link
			const activeLink = document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="active"]');
			expect(activeLink?.getAttribute('href')).toBe(
				'https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400&display=swap',
			);
			const previewLink = document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="active-preview"]');
			expect(previewLink?.getAttribute('href')).toBe(
				'https://fonts.googleapis.com/css2?family=Abril+Fatface&display=swap',
			);

			// Toggle master "Enable fonts" off removes active stylesheet link
			const masterToggle = card.querySelector<HTMLButtonElement>('button[role="checkbox"]:not([aria-label])')!;
			expect(masterToggle.getAttribute('aria-checked')).toBe('true');
			await click(masterToggle);
			expect(masterToggle.getAttribute('aria-checked')).toBe('false');
			expect(document.head.querySelector('link[data-constructive-google-fonts="active"]')).toBeNull();

			// Re-enable master toggle and toggle Abril Fatface on
			await click(masterToggle);
			const enableAbril = card.querySelector<HTMLButtonElement>('button[aria-label="Enable Abril Fatface"]')!;
			await click(enableAbril);
			expect(
				document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="active"]')?.getAttribute('href'),
			).toBe(
				'https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Archivo+Narrow:ital,wght@0,400;0,700;1,400&display=swap',
			);

			// Delete Archivo Narrow
			const removeArchivo = card.querySelector<HTMLButtonElement>('button[aria-label="Remove Archivo Narrow"]')!;
			await click(removeArchivo);
			expect(card.querySelectorAll('ul[aria-label="Installed Google Fonts"] > li')).toHaveLength(1);
			expect(
				document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="active"]')?.getAttribute('href'),
			).toBe('https://fonts.googleapis.com/css2?family=Abril+Fatface&display=swap');
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it('works standalone in uncontrolled mode', async () => {
		const container = document.body.appendChild(document.createElement('div'));
		const root = createRoot(container);
		try {
			await act(async () => root.render(<GoogleFontsIntegrationCard stylesheetKey="standalone" />));
			const textarea = container.querySelector<HTMLTextAreaElement>('textarea')!;
			const submitBtn = Array.from(container.querySelectorAll('button')).find(
				(btn) => btn.textContent?.trim() === 'Submit',
			)!;
			await fillTextarea(textarea, 'Vollkorn');
			await click(submitBtn);
			expect(container.textContent).toContain('Vollkorn');
			expect(
				document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="standalone"]')?.getAttribute('href'),
			).toBe('https://fonts.googleapis.com/css2?family=Vollkorn&display=swap');
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});

	it('preserves uncontrolled Google Fonts edits when closing and reopening the card in SettingsStack', async () => {
		const container = document.body.appendChild(document.createElement('div'));
		const root = createRoot(container);
		try {
			await act(async () => root.render(<SettingsStack initialSection="integrations" />));

			const addGoogleFonts = document.querySelector<HTMLButtonElement>('button[aria-label="Add Google Fonts"]')!;
			await click(addGoogleFonts);

			const getGoogleFontsCard = () =>
				Array.from(document.querySelectorAll('h2'))
					.find((heading) => heading.textContent === 'Google Fonts')
					?.closest('[data-slot="stack-card"]');

			const card = getGoogleFontsCard()!;
			const textarea = card.querySelector<HTMLTextAreaElement>('textarea')!;
			const submitBtn = Array.from(card.querySelectorAll('button')).find(
				(btn) => btn.textContent?.trim() === 'Submit',
			)!;
			await fillTextarea(textarea, 'Lora');
			await click(submitBtn);
			expect(card.textContent).toContain('Lora');

			// Close the Google Fonts card and wait for its exit transition to unmount it
			const closeBtn = card.querySelector<HTMLButtonElement>('button[aria-label="Close Google Fonts"], button[aria-label="Close"]')!;
			await click(closeBtn);
			for (let i = 0; i < 20 && getGoogleFontsCard(); i += 1) {
				await act(async () => new Promise((resolve) => setTimeout(resolve, 25)));
			}
			expect(getGoogleFontsCard()).toBeUndefined();

			// Reopen Google Fonts from the catalog and verify Lora is still installed
			await click(document.querySelector<HTMLButtonElement>('button[aria-label="Add Google Fonts"]')!);
			const reopenedCard = getGoogleFontsCard()!;
			expect(reopenedCard.textContent).toContain('Lora');
			expect(
				document.head.querySelector<HTMLLinkElement>('link[data-constructive-google-fonts="active"]')?.getAttribute('href'),
			).toBe('https://fonts.googleapis.com/css2?family=Lora&display=swap');
		} finally {
			await act(async () => root.unmount());
			container.remove();
		}
	});
});
