'use client';

import { useCallback, useEffect, useState } from 'react';

import type { MobileConfig } from './stack.types';
import { getStackDevice, type StackDevice } from './stack-utils';

// =============================================================================
// Constants
// =============================================================================

const DEFAULT_MOBILE_BREAKPOINT = 768;

// =============================================================================
// Hook
// =============================================================================

export type UseStackResponsiveOptions = MobileConfig;

export type UseStackResponsiveResult = {
	/** Whether the current viewport is mobile-sized */
	isMobile: boolean;
	/** Current viewport width */
	viewportWidth: number;
	/** Phone snaps cards to the viewport; tablet splits it in half; desktop keeps card widths */
	device: StackDevice;
	/** The breakpoint being used */
	breakpoint: number;
};

/**
 * Hook to detect mobile viewport and provide responsive information.
 */
export function useStackResponsive(
	options: UseStackResponsiveOptions = {},
): UseStackResponsiveResult {
	const { breakpoint = DEFAULT_MOBILE_BREAKPOINT } = options;

	const read = useCallback((): Omit<UseStackResponsiveResult, 'breakpoint'> => {
		const width = window.innerWidth;
		const device = getStackDevice({
			width,
			height: window.innerHeight,
			coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
			breakpoint,
		});
		return { isMobile: device === 'phone', viewportWidth: width, device };
	}, [breakpoint]);

	// During SSR, assume desktop
	const [state, setState] = useState(() =>
		typeof window === 'undefined'
			? { isMobile: false, viewportWidth: 1024, device: 'desktop' as StackDevice }
			: read(),
	);

	const updateState = useCallback(() => {
		const next = read();
		setState((prev) =>
			prev.viewportWidth === next.viewportWidth && prev.device === next.device ? prev : next,
		);
	}, [read]);

	useEffect(() => {
		// Update on mount (in case SSR assumption was wrong)
		updateState();

		window.addEventListener('resize', updateState);
		window.addEventListener('orientationchange', updateState);
		return () => {
			window.removeEventListener('resize', updateState);
			window.removeEventListener('orientationchange', updateState);
		};
	}, [updateState]);

	return { ...state, breakpoint };
}

/**
 * Simple hook to just get isMobile boolean.
 */
export function useIsMobile(breakpoint = DEFAULT_MOBILE_BREAKPOINT): boolean {
	const { isMobile } = useStackResponsive({ breakpoint });
	return isMobile;
}
