'use client';

import { createContext, useContext, useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';

import type { EntityLevel } from './app-shell.types';

interface SidebarLevelsContextValue {
	setLevels: Dispatch<SetStateAction<EntityLevel[]>>;
}

const SidebarLevelsContext = createContext<SidebarLevelsContextValue>({
	setLevels: () => {},
});

export { SidebarLevelsContext };

function serializeLevels(levels: EntityLevel[]): string {
	return levels
		.map((l) => `${l.id}:${l.activeEntityId}:${l.entities.map((e) => `${e.id}|${e.name}`).join(';')}`)
		.join(',');
}

/**
 * Hook for pages/layouts to inject entity levels that head sidebar sections.
 * Levels are automatically cleared on unmount.
 *
 * Callbacks (onEntityChange/onCreateNew) are wrapped to always dispatch through
 * a ref holding the latest levels. The serialized key skips re-registering when
 * only closure state (e.g. pathname) changes — without this wrapping, that skip
 * would freeze stale closures into the sidebar.
 */
export function useSetSidebarLevels(levels: EntityLevel[]) {
	const { setLevels } = useContext(SidebarLevelsContext);
	const levelsRef = useRef(levels);
	levelsRef.current = levels;
	const key = serializeLevels(levels);

	const stableLevels = useMemo<EntityLevel[]>(
		() =>
			levels.map((level, idx) => ({
				...level,
				onEntityChange: (id: string) => levelsRef.current[idx]?.onEntityChange(id),
				onCreateNew: level.onCreateNew ? () => levelsRef.current[idx]?.onCreateNew?.() : undefined,
			})),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[key],
	);

	useEffect(() => {
		setLevels(stableLevels);
		return () => setLevels([]);
	}, [stableLevels, setLevels]);
}
