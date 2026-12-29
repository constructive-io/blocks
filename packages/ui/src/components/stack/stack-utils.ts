import type { CardSpec, LayoutMode } from './stack.types';

// =============================================================================
// Offset Calculations
// =============================================================================

/**
 * Calculate the X offset for a card in cascade mode.
 * Cards below the top are pushed left by (cardsAbove * peekOffset).
 */
export function getCascadeOffset(
	cardIndex: number,
	totalCards: number,
	cards: CardSpec[],
	defaultPeekOffset: number,
): number {
	const cardsAbove = totalCards - cardIndex - 1;
	if (cardsAbove <= 0) return 0;

	// Use card-specific peekOffset if defined, else default
	const card = cards[cardIndex];
	const peekOffset = card?.peekOffset ?? defaultPeekOffset;

	return cardsAbove * peekOffset;
}

/**
 * Calculate the X offset for a card in side-by-side mode.
 * - Top card: no offset
 * - Second card: pushed by top card's width (fully visible side-by-side)
 * - Deeper cards: expose a peek strip, then slimmer strips behind it
 */
export function getSideBySideOffset(
	cardIndex: number,
	totalCards: number,
	topCardWidth: number,
	defaultPeekOffset: number,
	cards: CardSpec[] = [],
	defaultWidth: number = topCardWidth,
): number {
	return getSideBySidePlacement(cardIndex, totalCards, cards, topCardWidth, defaultPeekOffset, 1, defaultWidth).offset;
}

/**
 * Get the offset for a card based on layout mode.
 */
export function getCardOffset(
	cardIndex: number,
	totalCards: number,
	cards: CardSpec[],
	layoutMode: LayoutMode,
	topCardWidth: number,
	defaultPeekOffset: number,
	defaultWidth: number = topCardWidth,
): number {
	if (layoutMode === 'side-by-side') {
		return getSideBySideOffset(cardIndex, totalCards, topCardWidth, defaultPeekOffset, cards, defaultWidth);
	}
	return getCascadeOffset(cardIndex, totalCards, cards, defaultPeekOffset);
}

// =============================================================================
// Responsive Offset Compression
// =============================================================================

/** Minimum visible peek for a card (in px) before it collapses - must be large enough to click */
const MIN_VISIBLE_PEEK = 24;
/** Side-by-side strip width once a card has three or more cards in front */
export const BACK_SLIVER_WIDTH = 14;

function getSideBySidePeekWidth(cardsAbove: number, peekOffset: number) {
	return cardsAbove >= 3 ? BACK_SLIVER_WIDTH : Math.max(MIN_VISIBLE_PEEK, peekOffset);
}

export function getSideBySidePeekSpace(cards: CardSpec[], peekDepth: number, defaultPeekOffset: number) {
	let space = 0;
	for (let depth = 2; depth <= Math.min(peekDepth, cards.length - 1); depth++) {
		const card = cards[cards.length - depth - 1];
		if (!card?.allowCover) space += getSideBySidePeekWidth(depth, card?.peekOffset ?? defaultPeekOffset);
	}
	return space;
}

export function getSideBySidePlacement(
	cardIndex: number,
	totalCards: number,
	cards: CardSpec[],
	topCardWidth: number,
	adjustedPeekOffset: number,
	compressionRatio: number,
	defaultWidth: number,
): { offset: number; peekWidth: number } {
	if (cardIndex >= totalCards - 1) return { offset: 0, peekWidth: 0 };

	const getWidth = (index: number) => parseWidthToPixels(cards[index]?.width) ?? defaultWidth;
	const secondWidth = getWidth(totalCards - 2);
	const overlap = Math.max(0, secondWidth - MIN_VISIBLE_PEEK) * (1 - compressionRatio);
	const secondOffset = topCardWidth - overlap;
	if (cardIndex === totalCards - 2) return { offset: secondOffset, peekWidth: 0 };

	// Compare left edges (offset + width), rather than offsets alone, to preserve the visible strip.
	let leftmostEdge = secondOffset + secondWidth;
	for (let index = totalCards - 3; index >= cardIndex; index--) {
		const cardsAbove = totalCards - index - 1;
		const card = cards[index];
		const width = getWidth(index);
		const desiredPeek = getSideBySidePeekWidth(cardsAbove, card?.peekOffset === undefined
			? adjustedPeekOffset
			: card.peekOffset * compressionRatio);
		const offset = card?.allowCover
			? secondOffset + (cardsAbove - 1) * adjustedPeekOffset
			: leftmostEdge + Math.min(width, desiredPeek) - width;
		const leftEdge = offset + width;
		if (index === cardIndex) return { offset, peekWidth: Math.min(width, Math.max(0, leftEdge - leftmostEdge)) };
		leftmostEdge = Math.max(leftmostEdge, leftEdge);
	}

	return { offset: 0, peekWidth: 0 };
}

/** Padding from viewport edges */
const VIEWPORT_PADDING = 16;

export type ResponsiveOffsetConfig = {
	viewportWidth: number;
	topCardWidth: number;
	secondCardWidth: number;
	totalCards: number;
	defaultPeekOffset: number;
	layoutMode: LayoutMode;
	sideBySidePeekSpace?: number;
};

export type ResponsiveOffsetResult = {
	/** Compression ratio (1 = full, 0 = fully compressed) */
	compressionRatio: number;
	/** Whether cards should collapse to mobile/single-card mode */
	shouldCollapse: boolean;
	/** Adjusted peek offset after compression */
	adjustedPeekOffset: number;
	/** Available space for peek offsets */
	availableSpace: number;
};

/**
 * Calculate responsive offset compression based on viewport width.
 * As viewport shrinks, offsets compress until hitting mobile breakpoint.
 *
 * The algorithm:
 * 1. Calculate space needed: topCardWidth + secondCardWidth (for side-by-side)
 * 2. Calculate available space: viewportWidth - padding
 * 3. If not enough space, compress the second card's offset
 * 4. When compression reaches threshold, trigger collapse to mobile
 */
export function calculateResponsiveOffset(config: ResponsiveOffsetConfig): ResponsiveOffsetResult {
	const {
		viewportWidth,
		topCardWidth,
		secondCardWidth,
		totalCards,
		defaultPeekOffset,
		layoutMode,
		sideBySidePeekSpace = 0,
	} = config;

	// Available viewport space (with padding)
	const availableWidth = viewportWidth - VIEWPORT_PADDING * 2;

	if (totalCards <= 1) {
		return {
			compressionRatio: 1,
			shouldCollapse: false,
			adjustedPeekOffset: defaultPeekOffset,
			availableSpace: availableWidth,
		};
	}

	if (layoutMode === 'side-by-side') {
	// Side-by-side: reserve space for both full cards and the visible strips.
		const idealWidth = topCardWidth + secondCardWidth + sideBySidePeekSpace;

		if (availableWidth >= idealWidth) {
			// Plenty of space - full side-by-side
			return {
				compressionRatio: 1,
				shouldCollapse: false,
				adjustedPeekOffset: defaultPeekOffset,
				availableSpace: availableWidth - topCardWidth,
			};
		}

		// Calculate how much we need to compress
		// The second card gets pushed under the top card
		const overflow = idealWidth - availableWidth;
		const maxCompression = secondCardWidth - MIN_VISIBLE_PEEK;

		if (overflow >= maxCompression) {
			// Not enough space even with full compression - collapse to mobile
			return {
				compressionRatio: 0,
				shouldCollapse: true,
				adjustedPeekOffset: 0,
				availableSpace: 0,
			};
		}

		// Compress the offset - second card slides under top card
		// compressionRatio: 1 = full visibility, 0 = collapsed
		const compressionRatio = 1 - overflow / maxCompression;
		const adjustedSecondCardVisible = secondCardWidth - overflow;

		return {
			compressionRatio,
			shouldCollapse: false,
			adjustedPeekOffset: defaultPeekOffset * compressionRatio,
			availableSpace: adjustedSecondCardVisible,
		};
	}

	// Cascade mode: calculate based on peek offsets
	const cascadeDepth = totalCards - 1;
	const totalPeekNeeded = cascadeDepth * defaultPeekOffset;
	const idealWidth = topCardWidth + totalPeekNeeded;

	if (availableWidth >= idealWidth) {
		return {
			compressionRatio: 1,
			shouldCollapse: false,
			adjustedPeekOffset: defaultPeekOffset,
			availableSpace: totalPeekNeeded,
		};
	}

	// Compress peek offsets proportionally
	const availableForPeek = Math.max(0, availableWidth - topCardWidth);
	const minPeekNeeded = cascadeDepth * MIN_VISIBLE_PEEK;

	if (availableForPeek < minPeekNeeded) {
		// Not enough space - collapse
		return {
			compressionRatio: 0,
			shouldCollapse: true,
			adjustedPeekOffset: 0,
			availableSpace: 0,
		};
	}

	// Calculate compressed peek offset
	const compressionRatio = availableForPeek / totalPeekNeeded;
	const adjustedPeekOffset = defaultPeekOffset * compressionRatio;

	return {
		compressionRatio,
		shouldCollapse: false,
		adjustedPeekOffset: Math.max(MIN_VISIBLE_PEEK, adjustedPeekOffset),
		availableSpace: availableForPeek,
	};
}

/**
 * Get responsive card offset that compresses based on viewport.
 * Preserves the visible strip when cards have different widths.
 */
export function getResponsiveCardOffset(
	cardIndex: number,
	totalCards: number,
	cards: CardSpec[],
	layoutMode: LayoutMode,
	topCardWidth: number,
	adjustedPeekOffset: number,
	compressionRatio: number,
	defaultWidth: number = 480,
): number {
	if (totalCards === 0) return 0;

	const cardsAbove = totalCards - cardIndex - 1;
	if (cardsAbove === 0) return 0;

	if (layoutMode === 'side-by-side') {
		return getSideBySidePlacement(cardIndex, totalCards, cards, topCardWidth, adjustedPeekOffset, compressionRatio, defaultWidth).offset;
	}

	// Cascade mode - use adjusted peek offset
	const card = cards[cardIndex];
	const peekOffset = card?.peekOffset ?? adjustedPeekOffset;
	return cardsAbove * peekOffset * compressionRatio + cardsAbove * MIN_VISIBLE_PEEK * (1 - compressionRatio);
}

// =============================================================================
// Device Layout
// =============================================================================

export type StackDevice = 'phone' | 'tablet' | 'desktop';

/** Touch viewports up to this width (iPad Pro 12.9" landscape) lay out as a tablet */
const TABLET_MAX_WIDTH = 1366;
/** Below this width every viewport lays out as a tablet, whatever the pointer */
const TABLET_BREAKPOINT = 1024;
/** A touch viewport whose shorter side is below this is a phone; an iPad mini is 744 */
const PHONE_MAX_SHORT_SIDE = 600;
/** A card this many times wider than the default is a wide card (Files, File Picker) */
const WIDE_CARD_RATIO = 1.5;

export function getStackDevice({
	width,
	height,
	coarsePointer,
	breakpoint,
}: {
	width: number;
	height: number;
	coarsePointer: boolean;
	breakpoint: number;
}): StackDevice {
	if (coarsePointer) {
		if (Math.min(width, height) < PHONE_MAX_SHORT_SIDE) return 'phone';
		if (width <= TABLET_MAX_WIDTH) return 'tablet';
	}
	if (width < breakpoint) return 'phone';
	if (width < Math.max(breakpoint, TABLET_BREAKPOINT)) return 'tablet';
	return 'desktop';
}

/**
 * Tablet card width: regular cards take half the viewport, wide cards take all of it.
 */
export function getTabletCardWidth(
	width: string | number | undefined,
	defaultWidth: string | number,
	viewportWidth: number,
): number {
	const base = parseWidthToPixels(defaultWidth) ?? 480;
	const pixels = parseWidthToPixels(width ?? defaultWidth);
	const isWide = pixels === undefined ? width !== undefined : pixels > base * WIDE_CARD_RATIO;
	return isWide ? viewportWidth : Math.floor(viewportWidth / 2);
}

/**
 * Tablet side-by-side offset: the top two cards sit next to each other when both fit,
 * everything else stays under the top card.
 */
export function getTabletSplitOffset(cardIndex: number, widths: number[], viewportWidth: number): number {
	const top = widths.length - 1;
	if (cardIndex !== top - 1) return 0;
	return widths[top]! + widths[cardIndex]! <= viewportWidth ? widths[top]! : 0;
}

// =============================================================================
// Width Utilities
// =============================================================================

/**
 * Normalize width to CSS value.
 */
export function normalizeWidth(width: string | number | undefined, defaultWidth: string | number): string {
	if (width === undefined) {
		return typeof defaultWidth === 'number' ? `${defaultWidth}px` : defaultWidth;
	}
	return typeof width === 'number' ? `${width}px` : width;
}

/**
 * Parse width to pixels (for offset calculations).
 * Returns undefined if width cannot be parsed to pixels.
 */
export function parseWidthToPixels(width: string | number | undefined): number | undefined {
	if (width === undefined) return undefined;
	if (typeof width === 'number') return width;

	// Handle px values
	if (width.endsWith('px')) {
		const parsed = parseFloat(width);
		return isNaN(parsed) ? undefined : parsed;
	}

	// Handle rem values (assume 16px base)
	if (width.endsWith('rem')) {
		const parsed = parseFloat(width);
		return isNaN(parsed) ? undefined : parsed * 16;
	}

	// Can't parse percentage or other values without DOM measurement
	return undefined;
}

// =============================================================================
// Z-Index Utilities
// =============================================================================

/**
 * Calculate z-index for a card based on its position in the stack.
 */
export function getCardZIndex(cardIndex: number, zIndexBase: number): number {
	return zIndexBase + cardIndex * 10;
}

// =============================================================================
// Visibility Utilities
// =============================================================================

/**
 * Determine which cards should be rendered based on peekDepth.
 * Returns indices of cards that should be rendered (from bottom to top).
 */
export function getVisibleCardIndices(totalCards: number, peekDepth: number): number[] {
	if (totalCards === 0) return [];

	// Always render the top card
	const startIndex = Math.max(0, totalCards - peekDepth - 1);
	const indices: number[] = [];

	for (let i = startIndex; i < totalCards; i++) {
		indices.push(i);
	}

	return indices;
}

/**
 * Check if a card should be rendered based on peekDepth.
 */
export function isCardVisible(cardIndex: number, totalCards: number, peekDepth: number): boolean {
	if (totalCards === 0) return false;
	const startIndex = Math.max(0, totalCards - peekDepth - 1);
	return cardIndex >= startIndex;
}
