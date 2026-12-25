'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

const PIN_THRESHOLD = 32;
const SCROLL_UP_KEYS = new Set(['ArrowUp', 'PageUp', 'Home']);

function isEditable(target: EventTarget | null): boolean {
	return target instanceof HTMLElement &&
		(target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
}

function selectionTouches(el: HTMLElement): boolean {
	const selection = window.getSelection();
	if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false;
	const common = selection.getRangeAt(0).commonAncestorContainer;
	return el.contains(common) || common.contains(el);
}

function wheelReachesRoot(target: EventTarget | null, root: HTMLElement): boolean {
	let node = target instanceof Element ? target : null;
	while (node && node !== root) {
		const { overflowY } = getComputedStyle(node);
		if ((overflowY === 'auto' || overflowY === 'scroll') &&
			node.scrollHeight > node.clientHeight && node.scrollTop > 0) {
			return false;
		}
		node = node.parentElement;
	}
	return node === root;
}

type UsePinToBottomResult = {
	/** Read this before auto-following newly rendered content. */
	isPinnedRef: RefObject<boolean>;
	detached: boolean;
	setPinned: (pinned: boolean) => void;
	/** Detach before a programmatic jump up to an older item. */
	unpinForJump: () => void;
	/** Pin and scroll to the latest content. */
	jumpToLatest: (behavior?: ScrollBehavior) => void;
};

/** Track scroll intent for a host-owned transcript without managing content growth. */
function usePinToBottom(scrollRef: RefObject<HTMLDivElement | null>): UsePinToBottomResult {
	const isPinnedRef = useRef(true);
	const [detached, setDetached] = useState(false);
	const jumpingRef = useRef(false);

	const setPinned = useCallback((pinned: boolean) => {
		isPinnedRef.current = pinned;
		setDetached(!pinned);
	}, []);

	const unpinForJump = useCallback(() => {
		jumpingRef.current = true;
		setPinned(false);
	}, [setPinned]);

	const jumpToLatest = useCallback((behavior: ScrollBehavior = 'smooth') => {
		jumpingRef.current = false;
		setPinned(true);
		const el = scrollRef.current;
		el?.scrollTo({ top: el.scrollHeight, behavior });
	}, [scrollRef, setPinned]);

	useEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		const controller = new AbortController();
		const { signal } = controller;
		let lastTop = el.scrollTop;
		let pressed = false;
		let pressedOnScroller = false;
		let touchY: number | null = null;

		const unpinIfScrollable = () => {
			if (el.scrollTop > 0) setPinned(false);
		};
		const onScroll = () => {
			const top = el.scrollTop;
			const distance = el.scrollHeight - top - el.clientHeight;
			if (!jumpingRef.current) {
				// Programmatic movement and reflow don't unpin a transcript.
				const dragging = pressed && (pressedOnScroller || selectionTouches(el));
				if (dragging && top < lastTop) setPinned(false);
				else if (distance <= 1 || (top > lastTop && distance <= PIN_THRESHOLD)) setPinned(true);
			}
			lastTop = top;
		};
		const onScrollEnd = () => {
			if (!jumpingRef.current) return;
			jumpingRef.current = false;
			onScroll();
		};
		const onWheel = (event: WheelEvent) => {
			if (event.deltaY < 0 && wheelReachesRoot(event.target, el)) unpinIfScrollable();
		};
		const onTouchStart = (event: TouchEvent) => {
			touchY = event.touches[0]?.clientY ?? null;
		};
		const onTouchMove = (event: TouchEvent) => {
			const y = event.touches[0]?.clientY;
			if (touchY != null && y != null && y > touchY) unpinIfScrollable();
			touchY = y ?? null;
		};
		const onPointerDown = (event: PointerEvent) => {
			pressed = event.button === 0;
			pressedOnScroller = event.target === el;
		};
		const onPointerUp = () => {
			pressed = false;
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || isEditable(event.target)) return;
			if (!SCROLL_UP_KEYS.has(event.key) && !(event.key === ' ' && event.shiftKey)) return;
			if (event.target === document.body || (event.target instanceof Node && el.contains(event.target))) {
				unpinIfScrollable();
			}
		};

		el.addEventListener('scroll', onScroll, { passive: true, signal });
		el.addEventListener('scrollend', onScrollEnd, { passive: true, signal });
		el.addEventListener('wheel', onWheel, { passive: true, signal });
		el.addEventListener('touchstart', onTouchStart, { passive: true, signal });
		el.addEventListener('touchmove', onTouchMove, { passive: true, signal });
		el.addEventListener('pointerdown', onPointerDown, { signal });
		window.addEventListener('pointerup', onPointerUp, { signal });
		window.addEventListener('pointercancel', onPointerUp, { signal });
		window.addEventListener('keydown', onKeyDown, { signal });
		return () => controller.abort();
	}, [scrollRef, setPinned]);

	return { isPinnedRef, detached, setPinned, unpinForJump, jumpToLatest };
}

export { usePinToBottom };
export type { UsePinToBottomResult };
