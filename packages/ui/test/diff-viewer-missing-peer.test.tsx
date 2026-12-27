import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { DiffViewer } from '../src/components/coding-agent/diff-viewer';

vi.mock('@pierre/diffs', () => {
	throw new Error("Cannot find package '@pierre/diffs'");
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('says which package is missing when the optional diff renderer cannot be loaded', async () => {
	const container = document.createElement('div');
	const root = createRoot(container);
	await act(async () => root.render(<DiffViewer source={{ name: 'a.ts', before: 'one\n', after: 'two\n' }} />));
	await act(async () => void (await vi.dynamicImportSettled()));
	expect(container.textContent).toContain('@pierre/diffs is installed');
	act(() => root.unmount());
});
