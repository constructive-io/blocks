'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { usePanelRef } from 'react-resizable-panels';

import { cn } from '../lib/utils';

/**
 * Shared 1px resizable panel divider with a 9px grab hit area (`::after` reaches
 * 4px past each side so pointer presses near the line never hit neighbor
 * scrollbars) and a 2px primary highlight (`::before`, delayed on hover,
 * immediate during active drag).
 */
export const PANEL_SEPARATOR = cn(
	'relative z-10 w-px shrink-0 cursor-col-resize',
	'after:absolute after:top-0 after:bottom-0 after:-inset-x-1',
	'before:absolute before:top-0 before:bottom-0 before:left-1/2 before:w-0.5 before:-translate-x-1/2 before:bg-primary before:opacity-0 before:transition-opacity',
	'hover:before:opacity-100 hover:before:delay-150',
	'data-[separator=active]:before:opacity-100 data-[separator=active]:before:delay-0',
);

/**
 * `react-resizable-panels` sets inline `overflow: auto` on a Panel's inner
 * wrapper, which beats `overflow-hidden` classes. Pass this `style` so scroll
 * areas stay strictly inside each pane's own scroll container.
 */
export const PANEL_CLIP_STYLE: CSSProperties = { overflow: 'hidden' };

export interface UseCollapsiblePanelOptions {
	/** Whether the panel should start collapsed on mount. */
	initialCollapsed?: boolean;
	/** Called whenever the collapsed state changes via drag-snap or imperative toggle. */
	onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * Coordinates a collapsible `react-resizable-panels` `<Panel>` with React state
 * and `<SidebarMorph>`:
 * - Restores `initialCollapsed` on first native measurement (so StrictMode
 *   registration replays keep the panel's remembered expanded size) while
 *   suppressing the `[data-panel]` flex-grow transition until settled.
 * - Flips `collapsed` synchronously on button toggles so toggle icons and
 *   content morph start in the same frame as the panel slide.
 * - Syncs drag-to-snap collapse/expand transitions back to React state.
 */
export function useCollapsiblePanel({
	initialCollapsed = false,
	onCollapsedChange,
}: UseCollapsiblePanelOptions = {}) {
	const panelRef = usePanelRef();
	const [collapsed, setCollapsedState] = useState(initialCollapsed);
	const [initializing, setInitializing] = useState(initialCollapsed);
	const restoreInitialRef = useRef(initialCollapsed);
	const onChangeRef = useRef(onCollapsedChange);
	onChangeRef.current = onCollapsedChange;
	const initFramesRef = useRef<{ f1: number; f2: number }>({ f1: 0, f2: 0 });

	useEffect(() => {
		const frames = initFramesRef.current;
		return () => {
			cancelAnimationFrame(frames.f1);
			cancelAnimationFrame(frames.f2);
		};
	}, []);

	const scheduleFinishInit = useCallback(() => {
		const frames = initFramesRef.current;
		cancelAnimationFrame(frames.f1);
		cancelAnimationFrame(frames.f2);
		frames.f1 = requestAnimationFrame(() => {
			frames.f2 = requestAnimationFrame(() => {
				setInitializing(false);
			});
		});
	}, []);

	const commitCollapsed = useCallback((next: boolean) => {
		setCollapsedState((prev) => {
			if (prev === next) return prev;
			onChangeRef.current?.(next);
			return next;
		});
	}, []);

	const onResize = useCallback(() => {
		const panel = panelRef.current;
		if (!panel) return;
		if (restoreInitialRef.current) {
			restoreInitialRef.current = false;
			if (!panel.isCollapsed()) {
				panel.collapse();
			}
			scheduleFinishInit();
		}
		commitCollapsed(panel.isCollapsed());
	}, [panelRef, commitCollapsed, scheduleFinishInit]);

	const setCollapsed = useCallback(
		(next: boolean) => {
			const panel = panelRef.current;
			if (!panel) return;
			restoreInitialRef.current = false;
			setInitializing(false);
			commitCollapsed(next);
			if (next) {
				if (!panel.isCollapsed()) panel.collapse();
			} else if (panel.isCollapsed()) {
				panel.expand();
			}
		},
		[panelRef, commitCollapsed],
	);

	const toggle = useCallback(() => {
		const panel = panelRef.current;
		if (!panel) return;
		setCollapsed(!panel.isCollapsed());
	}, [panelRef, setCollapsed]);

	return {
		panelRef,
		collapsed,
		initializing,
		onResize,
		setCollapsed,
		toggle,
	};
}
