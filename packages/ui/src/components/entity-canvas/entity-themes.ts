'use client';

import { useEffect, useState } from 'react';

export interface EntityAccentTheme {
	primary: string;
	fill: string;
	border: string;
	rail: string;
}

interface DepthAccent {
	light: EntityAccentTheme;
	dark: EntityAccentTheme;
}

/** Mirrors the `ColorTheme` shape of policy-diagram/diagram-themes.ts. */
export const DEPTH_ACCENTS: DepthAccent[] = [
	{
		light: { primary: '#0F766E', fill: '#CCFBF1', border: '#5EEAD4', rail: '#14B8A6' },
		dark: { primary: '#5EEAD4', fill: '#042F2E', border: '#115E59', rail: '#2DD4BF' },
	},
	{
		light: { primary: '#1D4ED8', fill: '#DBEAFE', border: '#93C5FD', rail: '#3B82F6' },
		dark: { primary: '#93C5FD', fill: '#172554', border: '#1E40AF', rail: '#60A5FA' },
	},
	{
		light: { primary: '#7E22CE', fill: '#F3E8FF', border: '#D8B4FE', rail: '#A855F7' },
		dark: { primary: '#D8B4FE', fill: '#3B0764', border: '#6B21A8', rail: '#C084FC' },
	},
	{
		light: { primary: '#C2410C', fill: '#FFEDD5', border: '#FDBA74', rail: '#F97316' },
		dark: { primary: '#FDBA74', fill: '#431407', border: '#9A3412', rail: '#FB923C' },
	},
	{
		light: { primary: '#BE123C', fill: '#FFE4E6', border: '#FDA4AF', rail: '#F43F5E' },
		dark: { primary: '#FDA4AF', fill: '#4C0519', border: '#9F1239', rail: '#FB7185' },
	},
];

export function getEntityAccent(depth: number, mode: 'light' | 'dark' = 'light'): EntityAccentTheme {
	const accent = DEPTH_ACCENTS[Math.abs(depth) % DEPTH_ACCENTS.length];
	return accent[mode];
}

function useIsDarkMode(): boolean {
	const [isDark, setIsDark] = useState(() =>
		typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
	);
	useEffect(() => {
		if (typeof document === 'undefined') return;
		const root = document.documentElement;
		const update = () => setIsDark(root.classList.contains('dark'));
		update();
		const observer = new MutationObserver(update);
		observer.observe(root, { attributes: true, attributeFilter: ['class'] });
		return () => observer.disconnect();
	}, []);
	return isDark;
}

export function useEntityAccentMode(modeOverride?: 'light' | 'dark'): 'light' | 'dark' {
	const isDark = useIsDarkMode();
	return modeOverride ?? (isDark ? 'dark' : 'light');
}

export function useEntityAccent(depth: number, modeOverride?: 'light' | 'dark'): EntityAccentTheme {
	return getEntityAccent(depth, useEntityAccentMode(modeOverride));
}
