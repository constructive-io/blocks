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
