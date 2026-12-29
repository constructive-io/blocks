'use client';

import * as React from 'react';
import { memo, useMemo, useCallback, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

import { cn } from '../../lib/utils';

import {
	createEnterTransition,
	createExitTransition,
	createOffsetTransition,
	peekHoverSpring,
	peekDragSpring,
} from './stack-animations';
import { CardReadyProvider, useCardInjectedProps, useStackContext } from './stack-context';
import { StackHeader } from './stack-header';
import type { AnimationConfig, CardSpec, CardStackApi, GestureConfig, PeekGestureConfig } from './stack.types';
import { BACK_SLIVER_WIDTH, getCardZIndex, getResponsiveCardOffset, getSideBySidePlacement, getTabletSplitOffset, normalizeWidth, parseWidthToPixels } from './stack-utils';
import { usePeekGestures } from './use-peek-gestures';
import type { StackGestureBind } from './use-stack-gestures';

/** Default hover expansion in pixels */
const DEFAULT_HOVER_EXPANSION = 48;
const reducedMotionTransition = { duration: 0 } as const;

/** Veil strength by number of cards in front; deeper cards recede further. */
function getPeekVeilOpacity(cardsAbove: number) {
	if (cardsAbove <= 1) return 'opacity-50 dark:opacity-45';
	if (cardsAbove === 2) return 'opacity-60 dark:opacity-55';
	return 'opacity-70 dark:opacity-65';
}

export type StackCardProps = {
	/** The card specification */
	card: CardSpec;
	/** Index of this card in the stack */
	index: number;
	/** Total number of cards in the stack */
	totalCards: number;
	/** Width of the top card (for side-by-side calculations) */
	topCardWidth: number;
	/** Animation configuration */
	animation?: AnimationConfig;
	/** Whether this is a mobile viewport */
	isMobile?: boolean;
	/** Tablet layout: pixel width of every card in the stack; cards split the viewport and never peek */
	tabletWidths?: number[];
	/** Viewport width, used with tabletWidths */
	viewportWidth?: number;
	/** Gesture configuration for mobile */
	gestureConfig?: GestureConfig;
	/** Peek gesture configuration */
	peekGestureConfig?: PeekGestureConfig;
	/** Custom header renderer */
	renderHeader?: (card: CardSpec, api: CardStackApi) => React.ReactNode;
	/** Compression ratio for responsive offset (1 = full, 0 = collapsed) */
	compressionRatio?: number;
	/** Adjusted peek offset after compression */
	adjustedPeekOffset?: number;
	/** Drag state from gesture hook (for top card swipe-to-dismiss) */
	dragX?: number;
	/** Gesture bind from @use-gesture/react */
	gestureBind?: StackGestureBind;
	/** Whether this card's peek zone is hovered (viewport-coordinated) */
	isPeekHovered?: boolean;
	/** Callback when peek hover starts */
	onPeekHoverStart?: (cardIndex: number) => void;
	/** Callback when peek hover ends */
	onPeekHoverEnd?: (cardIndex: number) => void;
	/** Peek drag offset applied to this card (when cards above are being dragged via peek zone) */
	peekDragOffset?: number;
	/** Callback when peek drag starts on this card's peek zone */
	onPeekDragStart?: (cardIndex: number) => void;
	/** Callback during peek drag on this card's peek zone */
	onPeekDrag?: (cardIndex: number, offset: number) => void;
	/** Callback when peek drag ends on this card's peek zone */
	onPeekDragEnd?: (cardIndex: number, shouldDismiss: boolean) => void;
	/** Whether this is the last card (for exit animation with fade) */
	isLastCard?: boolean;
	/** Additional class name for the card */
	className?: string;
};

function StackCardInner({
	card,
	index,
	totalCards,
	topCardWidth,
	animation,
	isMobile = false,
	tabletWidths,
	viewportWidth = 0,
	renderHeader,
	peekGestureConfig,
	compressionRatio = 1,
	adjustedPeekOffset,
	dragX = 0,
	gestureBind,
	isPeekHovered = false,
	onPeekHoverStart,
	onPeekHoverEnd,
	peekDragOffset = 0,
	onPeekDragStart,
	onPeekDrag,
	onPeekDragEnd,
	isLastCard = false,
	className,
}: StackCardProps) {
	const { config, api, state } = useStackContext();
	const prefersReducedMotion = useReducedMotion();
	const injectedProps = useCardInjectedProps(card.id);

	// Track when enter animation completes - used by useCardReady() hook
	// Start true if reduced motion is preferred (no animation to wait for)
	const [isAnimationComplete, setAnimationComplete] = useState(prefersReducedMotion ?? false);

	// Handler for animation completion - fires when any animation on this element completes
	// The first animation to complete after mount is the enter animation
	const handleAnimationComplete = useCallback(() => {
		setAnimationComplete(true);
	}, []);

	// Calculate card positioning
	const isTopCard = index === totalCards - 1;
	const isSecondCard = index === totalCards - 2;
	const isSideBySide = config.layoutMode === 'side-by-side';
	// In side-by-side mode, second card is fully visible - no peek needed
	// Peek zone only for cards that are actually peeking (partially hidden under cards above)
	const zIndex = getCardZIndex(index, config.zIndexBase);

	// Use adjusted peek offset or default
	const effectivePeekOffset = adjustedPeekOffset ?? config.defaultPeekOffset;

	// Calculate responsive offset (compresses as viewport shrinks)
	const { offset: baseOffset, peekWidth } = useMemo(() => {
		const defaultWidth = parseWidthToPixels(config.defaultWidth) ?? 480;
		if (isMobile) return { offset: 0, peekWidth: 0 };
		if (tabletWidths && isSideBySide) {
			return { offset: getTabletSplitOffset(index, tabletWidths, viewportWidth), peekWidth: 0 };
		}
		if (isSideBySide) {
			return getSideBySidePlacement(index, totalCards, state.cards, topCardWidth, effectivePeekOffset, compressionRatio, defaultWidth);
		}
		const offset = getResponsiveCardOffset(
			index,
			totalCards,
			state.cards,
			config.layoutMode,
			topCardWidth,
			effectivePeekOffset,
			compressionRatio,
			defaultWidth,
		);
		return { offset, peekWidth: Math.max(32, offset) };
	}, [index, totalCards, state.cards, isSideBySide, config.layoutMode, topCardWidth, effectivePeekOffset, compressionRatio, config.defaultWidth, isMobile, tabletWidths, viewportWidth]);
	const hasPeekZone = !isTopCard && !isMobile && !(isSideBySide && isSecondCard) && peekWidth > 0;
	const isBackSliver = hasPeekZone && isSideBySide && peekWidth <= BACK_SLIVER_WIDTH;

	// Card width
	const tabletWidth = tabletWidths?.[index];
	const cardWidth = isMobile
		? '100%'
		: tabletWidth !== undefined
			? `${tabletWidth}px`
			: normalizeWidth(card.width, config.defaultWidth);
	const swipeable = isTopCard && (isMobile || tabletWidths !== undefined);

	// Animation transitions: enter/exit tweens, offset spring after settle
	const offsetTransition = createOffsetTransition(animation);
	const enterTransition = createEnterTransition(animation);
	const exitTransition = createExitTransition(animation);

	// Close handler
	const handleClose = useCallback(() => {
		api.dismiss(card.id);
	}, [api, card.id]);

	// Peek gesture callbacks
	const handlePeekClick = useCallback(() => {
		const cardsAbove = state.cards.slice(index + 1);
		if (cardsAbove.some((c) => c.dismissable === false)) return;
		api.popTo(card.id);
	}, [api, card.id, state.cards, index]);

	const handlePeekDragDismiss = useCallback(() => {
		const cardsAbove = state.cards.slice(index + 1);
		if (cardsAbove.some((c) => c.dismissable === false)) return;
		onPeekDragEnd?.(index, true);
	}, [index, onPeekDragEnd, state.cards]);

	const handlePeekDrag = useCallback(
		(offset: number) => {
			onPeekDrag?.(index, offset);
		},
		[index, onPeekDrag],
	);

	const handlePeekDragCancel = useCallback(() => {
		onPeekDragEnd?.(index, false);
	}, [index, onPeekDragEnd]);

	// Peek hover callbacks (forward to viewport)
	const handlePeekHoverStart = useCallback(() => {
		onPeekHoverStart?.(index);
	}, [index, onPeekHoverStart]);

	const handlePeekHoverEnd = useCallback(() => {
		onPeekHoverEnd?.(index);
	}, [index, onPeekHoverEnd]);

	// Peek gestures hook
	const peekGestures = usePeekGestures({
		...peekGestureConfig,
		cardIndex: index,
		totalCards,
		onPeekClick: handlePeekClick,
		onPeekDragDismiss: handlePeekDragDismiss,
		onPeekDrag: handlePeekDrag,
		onPeekDragCancel: handlePeekDragCancel,
	});

	// Calculate hover expansion using viewport-coordinated hover state
	const hoverExpansion = hasPeekZone && isPeekHovered && !peekGestures.isDragging && !prefersReducedMotion
		? (peekGestureConfig?.hoverExpansion ?? DEFAULT_HOVER_EXPANSION)
		: 0;

	// Combined X transform: base offset + swipe drag + hover expansion + peek drag from other cards
	// Note: peekDragOffset is applied when cards ABOVE this one are being dragged
	const xOffset = -baseOffset + dragX - hoverExpansion + peekDragOffset;

	// Render the card component with injected props, wrapped in CardReadyProvider
	const CardComponent = card.Component;
	const cardContent = useMemo(() => {
		return (
			<CardReadyProvider isAnimationComplete={isAnimationComplete}>
				<CardComponent {...(card.props as object)} {...injectedProps} />
			</CardReadyProvider>
		);
	}, [CardComponent, card.props, injectedProps, isAnimationComplete]);

	// Custom or default header (omitted when card.hideHeader is true)
	const headerContent = card.hideHeader ? null : renderHeader ? (
		renderHeader(card, api)
	) : (
		<StackHeader card={card} onClose={handleClose} />
	);

	// Animation states
	const animateX = xOffset;
	const initialX = prefersReducedMotion ? xOffset : '100%';
	const exitX = prefersReducedMotion ? xOffset : '100%';
	// Last card fades out as it slides for smoother exit when backdrop is also fading
	const exitOpacity = prefersReducedMotion ? 0 : (isLastCard ? 0 : 1);

	// Enter uses snappy tween until first settle; then spring for offset/peek.
	// Peek/drag always win while interacting.
	let activeTransition = prefersReducedMotion
		? reducedMotionTransition
		: isAnimationComplete
			? offsetTransition
			: enterTransition;
	if (!prefersReducedMotion) {
		if (peekGestures.isDragging || peekDragOffset > 0) {
			activeTransition = peekDragSpring;
		} else if (isPeekHovered) {
			activeTransition = peekHoverSpring;
		}
	}

	// Exit always honors the configured tween; reduced motion settles immediately.
	const exitAnimation = {
		x: exitX,
		opacity: exitOpacity,
		transition: prefersReducedMotion ? reducedMotionTransition : exitTransition,
	};

	return (
		<motion.div
			data-slot="stack-card"
			data-card-id={card.id}
			data-card-index={index}
			data-is-top={isTopCard}
			data-is-peeking={hasPeekZone || undefined}
			data-offset={baseOffset}
			initial={{ x: initialX, opacity: 1 }}
			animate={{ x: animateX, opacity: 1 }}
			exit={exitAnimation}
			transition={activeTransition}
			onAnimationComplete={handleAnimationComplete}
			style={{
				position: 'fixed',
				top: 0,
				right: 0,
				height: '100dvh',
				width: cardWidth,
				zIndex,
				// On mobile, allow vertical pan (scroll) but handle horizontal ourselves
				// This prevents conflict with iOS Safari gestures while allowing content scroll
				touchAction: isMobile || tabletWidths ? 'pan-y pinch-zoom' : undefined,
			}}
			className={cn(
				'group/stack-card flex flex-col',
				'bg-background',
				'shadow-lg',
				'border-l border-border',
				className,
			)}
			// Gesture binding for swipe-to-dismiss (from @use-gesture/react)
			{...(swipeable && gestureBind ? gestureBind() : {})}
		>
			{/* Softens receded cards into the surface: white in light mode, black in dark mode.
			    Back slivers are too narrow for content, so they fade to solid. */}
			<div
				aria-hidden="true"
				data-slot="peek-veil"
				className={cn(
					'pointer-events-none absolute inset-0 bg-white transition-opacity motion-reduce:transition-none dark:bg-black',
					isBackSliver ? 'duration-120' : 'duration-200',
					!hasPeekZone
						? 'opacity-0'
						: peekGestures.isDragging || (isPeekHovered && !isBackSliver)
							? 'opacity-20'
							: isBackSliver
								? 'opacity-100'
								: getPeekVeilOpacity(totalCards - index - 1),
				)}
				style={{ zIndex }}
			/>

			{/* Peek Zone - invisible overlay for gesture handling */}
			{hasPeekZone && (
				<button
					type="button"
					aria-label={`Back to ${card.title ?? card.id}`}
					data-slot="peek-zone"
					className={cn(
						'absolute inset-y-0',
						'cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
						isBackSliver && isPeekHovered && 'bg-foreground/10',
						peekGestures.isDragging && 'bg-primary/10',
					)}
					style={{
						left: 0,
						width: peekWidth + hoverExpansion,
						zIndex: zIndex + 1,
					}}
					// Use viewport-coordinated hover + local gesture handlers
					onMouseEnter={handlePeekHoverStart}
					onMouseLeave={handlePeekHoverEnd}
					onClick={peekGestures.handlers.onClick}
					onPointerDown={peekGestures.handlers.onPointerDown}
					onPointerMove={peekGestures.handlers.onPointerMove}
					onPointerUp={peekGestures.handlers.onPointerUp}
					onPointerCancel={peekGestures.handlers.onPointerCancel}
				/>
			)}

			{/* Hidden once the back sliver's veil is solid, so covered controls leave the tab order */}
			<div
				className={cn(
					'contents transition-[visibility] duration-120 motion-reduce:transition-none',
					isBackSliver && !peekGestures.isDragging && 'invisible',
				)}
			>
				{/* Header */}
				{headerContent}

				{/* Content */}
				<div
					data-slot="stack-card-content"
					className="flex-1 overflow-auto"
					style={{
						// Allow vertical scroll but let us handle horizontal
						touchAction: isMobile || tabletWidths ? 'pan-y pinch-zoom' : undefined,
					}}
					// Gesture binding also on content area (touch target is often inside here)
					{...(swipeable && gestureBind ? gestureBind() : {})}
				>
					{cardContent}
				</div>
			</div>
		</motion.div>
	);
}

// Memoize to prevent re-renders when other cards change
export const StackCard = memo(StackCardInner);
