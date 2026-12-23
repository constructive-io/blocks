'use client';

import { c, css, diff, go, java, python, rust } from 'sugar-high/presets';

/**
 * Map common language labels to sugar-high presets. No label means JS/TS/JSX,
 * the default preset. `null` means sugar-high has no preset for the language
 * (a shell command, say), so the code renders plain instead of as JS.
 */
export function optionsForLanguage(language?: string) {
	if (!language) return undefined;
	const key = language.toLowerCase().trim();
	switch (key) {
		case 'ts':
		case 'tsx':
		case 'typescript':
		case 'js':
		case 'jsx':
		case 'javascript':
		case 'mjs':
		case 'cjs':
			return undefined;
		case 'py':
		case 'python':
			return python;
		case 'rs':
		case 'rust':
			return rust;
		case 'go':
		case 'golang':
			return go;
		case 'java':
			return java;
		case 'c':
		case 'h':
		case 'cpp':
		case 'c++':
		case 'cxx':
		case 'cc':
			return c;
		case 'css':
		case 'scss':
		case 'less':
			return css;
		case 'diff':
		case 'patch':
			return diff;
		default:
			return null;
	}
}
