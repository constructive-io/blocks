'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

interface ClientOnlyProps {
	children: ReactNode;
	fallback?: ReactNode;
}

/**
 * ClientOnly component prevents hydration mismatches by only rendering
 * children on the client-side after hydration is complete.
 *
 * This is particularly useful for components that use libraries like @dnd-kit
 * which generate dynamic IDs that can differ between server and client.
 */
export function ClientOnly({ children, fallback = null }: ClientOnlyProps) {
	// Client-only route chunks are already hydrated; do not show their fallback for another turn.
	const hasMounted = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
	if (!hasMounted) return <>{fallback}</>;

	return <>{children}</>;
}
