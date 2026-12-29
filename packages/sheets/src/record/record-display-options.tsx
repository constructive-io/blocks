'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { FilePickerGridVariant } from '@constructive-io/ui/storage';

/**
 * Visual layout for single-image / Avatar fields in a Record card:
 * - `'banner'`: full-bleed rounded landscape banner with bottom dark scrim, filename, and overlay Upload/Pick/Clear icons.
 * - `'square'`: compact rounded square thumbnail with expand/replace corner icons and filename/size beside it.
 * - `'circle'`: circular avatar with camera badge, filename/size, and right-aligned Upload/Pick/Clear icons.
 */
export type RecordMediaVariant = 'banner' | 'square' | 'circle';

export interface RecordDisplayOptions {
	/** Layout variant for single-image / Avatar record fields. Default: `'square'`. */
	mediaVariant?: RecordMediaVariant;
	/** Alias for `mediaVariant`. */
	avatarVariant?: RecordMediaVariant;
	/** Default or controlled grid variant for the File Picker card opened from record fields. */
	filePickerGridVariant?: FilePickerGridVariant;
	/** Show an interactive Banner / Square / Circle switcher inside the record view. */
	showMediaVariantToggle?: boolean;
	/** Show the Overlay / Captioned / Masonry switcher inside the File Picker toolbar. Default: `true`. */
	showGridVariantToggle?: boolean;
	onMediaVariantChange?: (variant: RecordMediaVariant) => void;
	onFilePickerGridVariantChange?: (variant: FilePickerGridVariant) => void;
	/** Internal flag set by CardStackRecordDrawer so RecordView omits the duplicate table label already shown in the card header. */
	inStackCard?: boolean;
}

const RecordDisplayOptionsContext = createContext<RecordDisplayOptions>({});

export interface RecordDisplayOptionsProviderProps extends RecordDisplayOptions {
	children: ReactNode;
}

export function RecordDisplayOptionsProvider({
	children,
	...options
}: RecordDisplayOptionsProviderProps) {
	const parent = useContext(RecordDisplayOptionsContext);
	const value = useMemo<RecordDisplayOptions>(
		() => ({
			mediaVariant: options.mediaVariant ?? options.avatarVariant ?? parent.mediaVariant ?? parent.avatarVariant,
			avatarVariant: options.avatarVariant ?? options.mediaVariant ?? parent.avatarVariant ?? parent.mediaVariant,
			filePickerGridVariant: options.filePickerGridVariant ?? parent.filePickerGridVariant,
			showMediaVariantToggle: options.showMediaVariantToggle ?? parent.showMediaVariantToggle,
			showGridVariantToggle: options.showGridVariantToggle ?? parent.showGridVariantToggle,
			onMediaVariantChange: options.onMediaVariantChange ?? parent.onMediaVariantChange,
			onFilePickerGridVariantChange: options.onFilePickerGridVariantChange ?? parent.onFilePickerGridVariantChange,
			inStackCard: options.inStackCard ?? parent.inStackCard,
		}),
		[
			options.avatarVariant,
			options.filePickerGridVariant,
			options.inStackCard,
			options.mediaVariant,
			options.onFilePickerGridVariantChange,
			options.onMediaVariantChange,
			options.showGridVariantToggle,
			options.showMediaVariantToggle,
			parent.avatarVariant,
			parent.filePickerGridVariant,
			parent.inStackCard,
			parent.mediaVariant,
			parent.onFilePickerGridVariantChange,
			parent.onMediaVariantChange,
			parent.showGridVariantToggle,
			parent.showMediaVariantToggle,
		],
	);
	return <RecordDisplayOptionsContext.Provider value={value}>{children}</RecordDisplayOptionsContext.Provider>;
}

export function useRecordDisplayOptions(): RecordDisplayOptions {
	return useContext(RecordDisplayOptionsContext);
}
