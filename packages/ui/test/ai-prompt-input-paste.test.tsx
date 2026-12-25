import * as React from 'react';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	PromptInput,
	PromptInputAttachment,
	PromptInputAttachments,
	PromptInputTextarea,
} from '../src/components/ai';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	root = undefined;
});

async function render(node: React.ReactNode) {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	await act(async () => root!.render(node));
}

function dispatchPaste(target: HTMLElement, text: string, files: File[] = []) {
	const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
		clipboardData: {
			items: Array<{ kind: string; getAsFile: () => File | null }>;
			getData: (type: string) => string;
		};
	};
	Object.defineProperty(event, 'clipboardData', {
		value: {
			items: files.map((file) => ({ kind: 'file', getAsFile: () => file })),
			getData: (type: string) => (type === 'text/plain' ? text : ''),
		},
	});
	act(() => {
		target.dispatchEvent(event);
	});
	return event;
}

function ComposerHarness({ onLargePaste }: { onLargePaste?: (file: File, text: string) => void }) {
	const [value, setValue] = useState('');
	const [files, setFiles] = useState<Array<{ id: string; name: string; content: string }>>([]);
	return (
		<PromptInput value={value} onValueChange={setValue}>
			{files.length > 0 ? (
				<PromptInputAttachments>
					{files.map((item) => (
						<PromptInputAttachment
							key={item.id}
							name={item.name}
							onRemove={() => setFiles((prev) => prev.filter((f) => f.id !== item.id))}
						/>
					))}
				</PromptInputAttachments>
			) : null}
			<PromptInputTextarea
				aria-label="Message"
				existingAttachmentNames={files.map((item) => item.name)}
				onLargePaste={(file, text) => {
					setFiles((prev) => [...prev, { id: `${file.name}-${prev.length}`, name: file.name, content: text }]);
					onLargePaste?.(file, text);
				}}
			/>
		</PromptInput>
	);
}

describe('PromptInputTextarea large paste', () => {
	it('leaves short pastes inline and converts large pastes into numbered pasted.txt chips', async () => {
		const onLargePaste = vi.fn();
		await render(<ComposerHarness onLargePaste={onLargePaste} />);
		const textarea = container!.querySelector('textarea')!;

		const shortEvent = dispatchPaste(textarea, 'short snippet');
		expect(shortEvent.defaultPrevented).toBe(false);
		expect(onLargePaste).not.toHaveBeenCalled();

		const largeByChars = 'a'.repeat(1000);
		const firstEvent = dispatchPaste(textarea, largeByChars);
		expect(firstEvent.defaultPrevented).toBe(true);
		expect(onLargePaste).toHaveBeenCalledTimes(1);
		expect(onLargePaste.mock.calls[0][0].name).toBe('pasted.txt');
		expect(onLargePaste.mock.calls[0][0].type).toBe('text/plain');
		expect(onLargePaste.mock.calls[0][1]).toBe(largeByChars);

		const largeByLines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join('\r\n');
		const secondEvent = dispatchPaste(textarea, largeByLines);
		expect(secondEvent.defaultPrevented).toBe(true);
		expect(onLargePaste).toHaveBeenCalledTimes(2);
		expect(onLargePaste.mock.calls[1][0].name).toBe('pasted-1.txt');
		expect(onLargePaste.mock.calls[1][1]).toBe(largeByLines.replace(/\r\n/g, '\n'));

		const chips = Array.from(container!.querySelectorAll('[data-slot="prompt-input-attachment"]')).map(
			(el) => el.textContent,
		);
		expect(chips).toEqual(['pasted.txt', 'pasted-1.txt']);

		const removeFirst = container!.querySelector('button[aria-label="Remove pasted.txt"]') as HTMLButtonElement;
		act(() => removeFirst.click());
		const remaining = Array.from(container!.querySelectorAll('[data-slot="prompt-input-attachment"]')).map(
			(el) => el.textContent,
		);
		expect(remaining).toEqual(['pasted-1.txt']);
	});

	it('does not hijack clipboard file pastes', async () => {
		const onLargePaste = vi.fn();
		await render(<ComposerHarness onLargePaste={onLargePaste} />);
		const textarea = container!.querySelector('textarea')!;
		const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });

		const event = dispatchPaste(textarea, 'a'.repeat(1500), [file]);
		expect(event.defaultPrevented).toBe(false);
		expect(onLargePaste).not.toHaveBeenCalled();
	});
});
