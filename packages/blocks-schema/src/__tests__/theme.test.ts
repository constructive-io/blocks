import { describe, expect, it } from 'vitest';

import {
	completeFormTheme,
	DEFAULT_FORM_THEME_PRESETS,
	findFormThemePreset,
	FORM_THEME_STYLE_PRESETS,
	formThemePresetSchema,
	formThemeSchema,
	isSafeThemeLogoUrl,
	parseDocument,
} from '../index';

describe('canonical FormTheme tokens and schemas', () => {
	it('ships all seven style presets and validates each against the strict schema', () => {
		expect(DEFAULT_FORM_THEME_PRESETS.map((preset) => preset.id)).toEqual([...FORM_THEME_STYLE_PRESETS]);
		expect(DEFAULT_FORM_THEME_PRESETS.map((preset) => preset.label)).toEqual([
			'Classic',
			'Borderless',
			'Muted',
			'Outline',
			'Raised',
			'Soft',
			'Monochrome',
		]);

		for (const preset of DEFAULT_FORM_THEME_PRESETS) {
			expect(formThemePresetSchema.parse(preset)).toEqual(preset);
			const theme = { ...completeFormTheme(preset, preset), preset: preset.id };
			expect(formThemeSchema.parse(theme)).toEqual(theme);
			expect(findFormThemePreset(theme)?.id).toBe(preset.id);
		}
	});

	it('rejects raw CSS keys, invalid hex colors, and unsafe logo URLs', () => {
		const valid = { ...completeFormTheme(null, DEFAULT_FORM_THEME_PRESETS[0]!), preset: 'classic' };

		expect(formThemeSchema.safeParse({ ...valid, css: 'body { color: red; }' }).success).toBe(false);
		expect(formThemeSchema.safeParse({ ...valid, style: { color: 'red' } }).success).toBe(false);
		expect(formThemeSchema.safeParse({ ...valid, className: 'bg-red-500' }).success).toBe(false);
		expect(formThemeSchema.safeParse({ ...valid, primary: 'rgb(255, 0, 0)' }).success).toBe(false);
		expect(formThemeSchema.safeParse({ ...valid, headerLogoUrl: 'javascript:alert(1)' }).success).toBe(false);
		expect(formThemeSchema.safeParse({ ...valid, headerLogoUrl: '//cdn.example.com/logo.png' }).success).toBe(false);

		expect(formThemeSchema.safeParse({ ...valid, headerLogoUrl: 'https://example.com/logo.svg' }).success).toBe(true);
		expect(formThemeSchema.safeParse({ ...valid, headerLogoUrl: '/assets/logo.svg' }).success).toBe(true);
		expect(isSafeThemeLogoUrl('data:image/svg+xml,<svg/>')).toBe(false);
	});

	it('matches presets across partial bindings and custom header copy while keeping empty defaults omitted', () => {
		const raised = DEFAULT_FORM_THEME_PRESETS.find((preset) => preset.id === 'raised')!;
		expect(findFormThemePreset({ primary: raised.primary, radius: raised.radius })?.id).toBe('raised');

		const withHeader = {
			...completeFormTheme({ ...raised, headerTitle: 'Intake', headerSubtitle: '' }, raised),
			preset: raised.id,
		};
		expect(findFormThemePreset(withHeader)?.id).toBe('raised');
		expect('headerSubtitle' in withHeader).toBe(false);
		expect('headerLogoUrl' in withHeader).toBe(false);

		expect(findFormThemePreset({ ...withHeader, mode: 'dark' })).toBeUndefined();
	});

	it('accepts ColorThemePickerField props on a UIDocument without raw style props', () => {
		const doc = parseDocument({
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'theme-doc',
			page: {
				type: 'Page',
				key: 'page',
				props: {},
				children: [
					{
						type: 'ColorThemePickerField',
						key: 'theme',
						props: { name: 'theme', label: 'Theme', customizable: true, showPreview: true },
						children: [],
					},
				],
			},
		});
		expect(doc.page.children[0]?.props.showPreview).toBe(true);
	});

	it('validates metadata.theme strictly on UIDocument parsing', () => {
		const valid = parseDocument({
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'themed-doc',
			metadata: {
				theme: { preset: 'soft', primary: '#EA580C' },
			},
			page: { type: 'Page', key: 'page', props: {}, children: [] },
		});
		expect(valid.metadata?.theme?.preset).toBe('soft');

		expect(() =>
			parseDocument({
				formatVersion: '1.0',
				type: 'UISchema',
				id: 'bad-themed-doc',
				metadata: {
					theme: 'dark',
				},
				page: { type: 'Page', key: 'page', props: {}, children: [] },
			}),
		).toThrow();
	});
});
