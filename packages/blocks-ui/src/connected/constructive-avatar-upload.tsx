'use client';

import * as React from 'react';
import type { StorageFileProjection } from '@constructive-io/data';
import {
	AvatarUploadField,
	type AvatarChooseFileHandler,
	type AvatarUploadFieldProps,
	type AvatarUploadHandler,
} from '@constructive-io/ui';

import type { ConstructiveAvatarUploadAdapter, StoredAvatar } from './avatar-upload-adapter';
import { useAvatarFilePicker } from './use-avatar-file-picker';

/** Upload and file picker handlers over an adapter. `onStored` hears about each file before its value is reported. */
export function useAvatarHandlers(
	adapter: ConstructiveAvatarUploadAdapter | undefined,
	onStored?: (stored: StoredAvatar) => void,
	untilConfirmed = false,
) {
	const { open, element } = useAvatarFilePicker(adapter);

	const onUpload = React.useMemo<AvatarUploadHandler | undefined>(
		() =>
			adapter &&
			(async (file) => {
				const stored = await adapter.upload(file, { untilConfirmed });
				onStored?.(stored);
				return stored;
			}),
		[adapter, onStored, untilConfirmed],
	);

	const onChooseFile = React.useMemo<AvatarChooseFileHandler | undefined>(
		() =>
			adapter &&
			(async (options) => {
				const object = await open(options);
				if (!object) return null;
				options.onProcessing?.();
				const stored = await adapter.select(object, { untilConfirmed });
				onStored?.(stored);
				return { url: stored.url, name: object.filename ?? object.key, type: object.mimeType, size: object.size };
			}),
		[adapter, open, onStored, untilConfirmed],
	);

	return { onUpload, onChooseFile, element };
}

export interface ConstructiveAvatarUploadProps
	extends Omit<AvatarUploadFieldProps, 'value' | 'onUpload' | 'onChooseFile' | 'resolveUrl'> {
	adapter: ConstructiveAvatarUploadAdapter;
	/** A file id, a URL, or the projection of an image or upload column. */
	value?: string | StorageFileProjection | null;
	/**
	 * The projection to write to an image or upload column; null for an external link or a removed photo.
	 * When set, the field waits for the server to confirm a new file first, because those columns refuse it before that.
	 */
	onFileChange?: (file: StorageFileProjection | null) => void;
	/** Show `Choose from Files`. Default true. */
	chooseFromFiles?: boolean;
}

/** `AvatarUploadField` over Constructive's Storage API, with `Choose from Files`. */
export function ConstructiveAvatarUpload({
	adapter,
	value,
	onChange,
	onFileChange,
	chooseFromFiles = true,
	...props
}: ConstructiveAvatarUploadProps) {
	const stored = React.useRef<StoredAvatar | null>(null);
	const remember = React.useCallback((next: StoredAvatar) => {
		stored.current = next;
	}, []);
	const { onUpload, onChooseFile, element } = useAvatarHandlers(adapter, remember, Boolean(onFileChange));

	return (
		<>
			<AvatarUploadField
				{...props}
				value={value && typeof value === 'object' ? value.id : value}
				onChange={(next) => {
					onChange?.(next);
					onFileChange?.(next !== null && stored.current?.url === next ? stored.current.file : null);
				}}
				onUpload={onUpload}
				onChooseFile={chooseFromFiles ? onChooseFile : undefined}
				resolveUrl={adapter.resolveUrl}
			/>
			{element}
		</>
	);
}
