import { act, type ReactNode, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import { ApprovalCard } from '../src/components/ai/approval-card';
import { CodeBlock } from '../src/components/ai/code-block';
import { ScrollButton } from '../src/components/ai/scroll-button';
import { usePinToBottom } from '../src/components/ai/use-pin-to-bottom';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	root = undefined;
	vi.useRealTimers();
});

async function render(node: ReactNode) {
	if (!root) {
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	}
	await act(async () => root!.render(node));
	return container!;
}

it('arms inline confirmation without replacing the controls with an Approved card', async () => {
	vi.useFakeTimers();
	const onConfirm = vi.fn();
	const html = await render(
		<ApprovalCard variant="inline" confirmOptions={[]} armDelayMs={500} onConfirm={onConfirm} />,
	);
	const confirm = html.querySelector('button')!;
	expect(confirm.disabled).toBe(true);
	await act(async () => confirm.click());
	expect(onConfirm).not.toHaveBeenCalled();
	await act(async () => vi.advanceTimersByTime(500));
	await act(async () => confirm.click());
	expect(onConfirm).toHaveBeenCalledOnce();
	expect(onConfirm).toHaveBeenCalledWith({});
	expect(html.textContent).toBe('Confirm');
});

it('keeps short shell snippets plain and compact unless a header is requested', async () => {
	const snippet = 'echo "<span>hello</span>"';
	const html = await render(<CodeBlock code={snippet} language="sh" />);
	expect(html.querySelector('code')?.textContent).toBe(snippet);
	expect(html.querySelector('code span')).toBeNull();
	expect(html.querySelector('[data-slot="code-block-header"]')).toBeNull();
	expect(html.querySelector('button[aria-label="Copy code"]')).not.toBeNull();

	await render(<CodeBlock code={snippet} language="sh" compact={false} />);
	expect(html.querySelector('[data-slot="code-block-header"]')?.textContent).toBe('sh');
});

it('calls a standalone jump handler and respects a visibility override', async () => {
	const onJump = vi.fn();
	const html = await render(<ScrollButton onJump={onJump} badgeLabel="Approval needed" />);
	const jump = html.querySelector('button')!;
	expect(jump.textContent).toBe('Approval needed');
	await act(async () => jump.click());
	expect(onJump).toHaveBeenCalledOnce();

	await render(<ScrollButton onJump={onJump} visible={false} />);
	expect(html.querySelector('button')).toBeNull();
});

it('detaches on user scroll intent and jumps back to the latest content', async () => {
	function Transcript() {
		const ref = useRef<HTMLDivElement>(null);
		const { detached, jumpToLatest } = usePinToBottom(ref);
		return (
			<div ref={ref}>
				<ScrollButton visible={detached} onJump={() => jumpToLatest('instant')} />
			</div>
		);
	}

	const html = await render(<Transcript />);
	const transcript = html.firstElementChild as HTMLDivElement;
	transcript.scrollTop = 200;
	Object.defineProperty(transcript, 'scrollHeight', { value: 600 });
	transcript.scrollTo = vi.fn();
	expect(html.querySelector('button')).toBeNull();
	await act(async () => transcript.dispatchEvent(new WheelEvent('wheel', { deltaY: -20 })));
	await act(async () => html.querySelector('button')!.click());
	expect(transcript.scrollTo).toHaveBeenCalledWith({ top: 600, behavior: 'instant' });
	expect(html.querySelector('button')).toBeNull();
});
