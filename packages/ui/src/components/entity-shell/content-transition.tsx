'use client';

import { motion, type HTMLMotionProps } from 'motion/react';
import { createContext, useContext, useMemo } from 'react';

import { useReducedMotion } from '../workspace-kit/reduced-motion';

function motionSeconds(name: string, fallbackMs: number): number {
	if (typeof document === 'undefined') return fallbackMs / 1000;
	const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
	const number = Number.parseFloat(value);
	if (!Number.isFinite(number)) return fallbackMs / 1000;
	return value.endsWith('ms') ? number / 1000 : value.endsWith('s') ? number : fallbackMs / 1000;
}

const RevealingContent = createContext(false);

export type ContentTransitionProps = HTMLMotionProps<'div'> & {
	loading?: boolean;
	kind?: 'reveal' | 'swap';
};

/** One interruptible entrance per ready region. Loading and nested regions stay still. */
export function ContentTransition({ loading = false, kind = 'reveal', children, ...props }: ContentTransitionProps) {
	const reducedMotion = useReducedMotion();
	const parentReveals = useContext(RevealingContent);
	const animate = !loading && !reducedMotion && !parentReveals;
	const transition = useMemo(
		() => ({
			duration: animate
				? kind === 'swap'
					? motionSeconds('--page-slide-dur', 250)
					: motionSeconds('--reveal-dur', 400)
				: 0,
			ease: (kind === 'swap' ? [0.22, 1, 0.36, 1] : [0.42, 0, 0.58, 1]) as [number, number, number, number],
			delay: 0,
		}),
		[animate, kind],
	);

	return (
		<RevealingContent.Provider value={parentReveals || !loading}>
			<motion.div
				{...props}
				data-slot='content-reveal'
				initial={animate ? { opacity: 0.65 } : false}
				animate={{ opacity: animate ? [0.65, 1] : 1 }}
				transition={transition}
			>
				{children}
			</motion.div>
		</RevealingContent.Provider>
	);
}
