'use client';

import { createContext, type ReactNode, useContext } from 'react';

import { cn } from '../lib/utils';
import { TextShimmer } from './ai/text-shimmer';

const ShimmerEnabled = createContext(true);

export interface ShimmerProps {
	children: string;
	className?: string;
	active?: boolean;
}

export function Shimmer({ children, className, active = true }: ShimmerProps) {
	const enabled = useContext(ShimmerEnabled);
	if (!active || !enabled) return <span className={className}>{children}</span>;
	return <TextShimmer className={cn('font-normal', className)}>{children}</TextShimmer>;
}

export function NoShimmer({ children }: { children: ReactNode }) {
	return <ShimmerEnabled.Provider value={false}>{children}</ShimmerEnabled.Provider>;
}
