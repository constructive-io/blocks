'use client';

import { useEffect, useState } from 'react';

export function useArmed(delayMs: number): boolean {
	const [armed, setArmed] = useState(delayMs <= 0);
	useEffect(() => {
		if (delayMs <= 0) return;
		const id = window.setTimeout(() => setArmed(true), delayMs);
		return () => window.clearTimeout(id);
	}, [delayMs]);
	return armed;
}
