'use client';

import type { CSSProperties } from 'react';

import { cn } from '../../lib/utils';
import { ConstructiveIcon } from '../constructive-icon';
import { monogram } from '../workspace-kit/menu';

const HUES = [25, 60, 95, 150, 190, 235, 275, 325] as const;

/** Stable hue for an id: the same entity gets the same colour on every page and every visit. */
export function entityHue(id: string) {
	let hash = 0;
	for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
	return HUES[hash % HUES.length];
}

const LOGO = { sm: 'size-3.5', scope: 'size-3.5', md: 'size-[18px]', lg: 'size-5' } as const;

const SIZE = {
	sm: 'size-5 text-[9px] rounded-[5px]',
	scope: 'size-[22px] text-[10px] rounded-md',
	md: 'size-7 text-[11px] rounded-lg',
	lg: 'size-9 text-xs rounded-[10px]',
} as const;

export type EntityMarkSize = keyof typeof SIZE;

export interface EntityMarkProps {
	id: string;
	name: string;
	size?: EntityMarkSize;
	round?: boolean;
	platform?: boolean;
	className?: string;
}

export function EntityMark({ id, name, size = 'md', round = false, platform = false, className }: EntityMarkProps) {
	if (platform) {
		return (
			<span aria-hidden='true' className={cn('bg-card shadow-card grid shrink-0 place-items-center', SIZE[size], className)}>
				<ConstructiveIcon className={cn('text-primary', LOGO[size])} />
			</span>
		);
	}
	return (
		<span
			aria-hidden='true'
			style={{ '--mark-hue': entityHue(id) } as CSSProperties}
			className={cn(
				'grid shrink-0 place-items-center font-semibold tracking-tight select-none',
				'bg-[oklch(0.65_0.12_var(--mark-hue)/0.14)] text-[oklch(0.45_0.11_var(--mark-hue))] ring-1 ring-[oklch(0.65_0.12_var(--mark-hue)/0.22)] ring-inset',
				'dark:bg-[oklch(0.65_0.12_var(--mark-hue)/0.18)] dark:text-[oklch(0.84_0.09_var(--mark-hue))]',
				SIZE[size],
				round && 'rounded-full',
				className,
			)}
		>
			{monogram(name).slice(0, 2) || '?'}
		</span>
	);
}
