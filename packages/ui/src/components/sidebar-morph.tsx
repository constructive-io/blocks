'use client';

import {
	type CSSProperties,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';

import { cn } from '../lib/utils';

export const SIDEBAR_MORPH_SETTLE_MS = 340;

/**
 * Decides whether a measured host width should replace the remembered expanded
 * width (`--sidebar-expanded-w`).
 *
 * Transient mid-flight widths during an expand animation are ignored unless the
 * user is actively dragging a panel separator, and widths below `minExpandedWidth`
 * are ignored so collapsed/sliver measurements never squish future transitions.
 */
export function nextRecordedExpandedWidth({
	measuredWidth,
	minExpandedWidth,
	collapsed,
	settling,
	draggingSeparator,
}: {
	measuredWidth: number;
	minExpandedWidth: number;
	collapsed: boolean;
	settling: boolean;
	draggingSeparator: boolean;
}): number | null {
	if (collapsed) return null;
	if (settling && !draggingSeparator) return null;
	const rounded = Math.round(measuredWidth);
	if (!Number.isFinite(rounded) || rounded < minExpandedWidth) return null;
	return rounded;
}

export interface SidebarMorphProps {
	/** Whether the parent resizable panel is collapsed. */
	collapsed: boolean;
	/** Edge the sidebar anchors to; controls slide direction and layer pinning. */
	side?: 'left' | 'right';
	/** Fallback expanded width in px (or CSS length) used before first expanded measure. */
	expandedWidth?: number | string;
	/** Minimum expanded width (px) recorded by ResizeObserver. */
	minExpandedWidth?: number;
	/** Expanded sidebar content; width-locked mid-transition so rows never squish. */
	expanded: ReactNode;
	/** Optional collapsed rail pinned to the anchored edge so icons stay in place. */
	rail?: ReactNode;
	/** Width/layout classes for the pinned rail layer (defaults to `w-14` / 56px). */
	railClassName?: string;
	/**
	 * Wrap `rail` in `[data-rail-body]` automatically so it participates in the
	 * morph transition. Pass `false` when the rail marks its own `[data-rail-body]`
	 * (e.g. below an Electron `drag-region` titlebar spacer).
	 */
	wrapRailBody?: boolean;
	/** Optional overlay rendered between expanded and rail layers (e.g. titlebar cap). */
	overlay?: ReactNode;
	className?: string;
	style?: CSSProperties;
	'data-testid'?: string;
}

function toCssLength(value: number | string | undefined): string | undefined {
	if (value === undefined) return undefined;
	return typeof value === 'number' ? `${value}px` : value;
}

/**
 * Shared morphing collapsible sidebar container rendered inside a resizable
 * `react-resizable-panels` `<Panel>`.
 *
 * Coordinates the panel's smooth width transition (and drag-to-snap) with a
 * blurred directional cross-fade between an expanded sidebar and an optional
 * pinned icon rail (or 0px hidden state). Locking the expanded layer to its
 * remembered width during collapse and expand prevents content from squishing
 * mid-flight; pinning the rail to its edge keeps icons anchored instead of
 * sliding across the shrinking width.
 */
export function SidebarMorph({
	collapsed,
	side = 'left',
	expandedWidth,
	minExpandedWidth = 160,
	expanded,
	rail,
	railClassName = 'w-14',
	wrapRailBody = true,
	overlay,
	className,
	style,
	'data-testid': dataTestId,
}: SidebarMorphProps) {
	const hostRef = useRef<HTMLDivElement>(null);
	const expandedLayerRef = useRef<HTMLDivElement>(null);
	const railLayerRef = useRef<HTMLDivElement>(null);

	// Flip `settling` synchronously during render on `collapsed: true -> false`
	// so frame 0 of expansion already locks the expanded layer's width.
	const [prevCollapsed, setPrevCollapsed] = useState(collapsed);
	const [settling, setSettling] = useState(false);
	if (prevCollapsed !== collapsed) {
		setPrevCollapsed(collapsed);
		if (prevCollapsed && !collapsed) {
			setSettling(true);
		} else if (collapsed) {
			setSettling(false);
		}
	}

	const hasRail = rail !== undefined && rail !== null;

	// Sync `inert` so keyboard focus and assistive tech skip hidden layers.
	useEffect(() => {
		const expandedEl = expandedLayerRef.current;
		const railEl = railLayerRef.current;
		if (expandedEl) expandedEl.inert = collapsed;
		if (railEl) railEl.inert = !collapsed;
	}, [collapsed, hasRail]);

	// Clear `settling` after the width/content transitions finish.
	useEffect(() => {
		if (!settling) return;
		const timer = window.setTimeout(() => {
			setSettling(false);
		}, SIDEBAR_MORPH_SETTLE_MS);
		return () => window.clearTimeout(timer);
	}, [settling]);

	// Measure and remember the live expanded width before paint (when settled)
	// and across subsequent resizes so collapse/expand never squishes content.
	useLayoutEffect(() => {
		if (collapsed) return;
		const host = hostRef.current;
		if (!host) return;

		const recordWidth = () => {
			const next = nextRecordedExpandedWidth({
				measuredWidth: host.getBoundingClientRect().width,
				minExpandedWidth,
				collapsed,
				settling,
				draggingSeparator:
					Boolean(host.closest('[data-group][data-resizing]')) ||
					document.documentElement.hasAttribute('data-separator-dragging'),
			});
			if (next !== null) {
				host.style.setProperty('--sidebar-expanded-w', `${next}px`);
			}
		};

		recordWidth();

		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(recordWidth);
		observer.observe(host);
		return () => observer.disconnect();
	}, [collapsed, settling, minExpandedWidth]);

	const targetWidthCss = toCssLength(expandedWidth);
	const hostStyle: CSSProperties & Record<string, string | number | undefined> = {
		...style,
		...(targetWidthCss !== undefined ? { '--sidebar-target-w': targetWidthCss } : null),
	};

	const edgeAnchorClass = side === 'left' ? 'left-0' : 'right-0';

	return (
		<div
			ref={hostRef}
			data-testid={dataTestId}
			data-side={side}
			data-collapsed={collapsed ? 'true' : 'false'}
			data-state={collapsed ? 'collapsed' : 'expanded'}
			data-settling={settling ? 'true' : undefined}
			style={hostStyle}
			className={cn('sidebar-morph relative size-full overflow-hidden', className)}
		>
			<div
				ref={expandedLayerRef}
				data-sidebar-layer='expanded'
				aria-hidden={collapsed || undefined}
				className={cn('sidebar-morph-expanded absolute inset-y-0', edgeAnchorClass)}
			>
				{expanded}
			</div>

			{overlay}

			{hasRail && (
				<div
					ref={railLayerRef}
					data-sidebar-layer='rail'
					aria-hidden={!collapsed || undefined}
					className={cn('sidebar-morph-rail absolute inset-y-0', edgeAnchorClass, railClassName)}
				>
					{wrapRailBody ? (
						<div data-rail-body='' className='flex size-full flex-col'>
							{rail}
						</div>
					) : (
						rail
					)}
				</div>
			)}
		</div>
	);
}
