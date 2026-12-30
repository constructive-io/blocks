'use client';

import * as React from 'react';
import type { StorageResolvedImage, StorageTransport } from '@constructive-io/data';
import { Sheet, SheetContent, SheetTitle } from '@constructive-io/ui/sheet';
import { useOptionalCardStack } from '@constructive-io/ui/stack';
import { StorageFilePickerDrawer, humanizeBytes, type StorageObject } from '@constructive-io/ui/storage';

import type { ConstructiveMarkdownImageAdapter, StoredMarkdownImage } from './markdown-image-adapter';

interface MarkdownImagePickerCardProps {
	adapter: ConstructiveMarkdownImageAdapter;
	accept: string;
	maxSizeBytes?: number;
	onPick: (object: StorageObject | null) => void;
}

function limitUploads(transport: StorageTransport, maxSizeBytes: number | undefined): StorageTransport {
	if (!maxSizeBytes) return transport;
	return {
		...transport,
		uploadObject: async (input) => {
			if (input.file.size > maxSizeBytes) {
				throw new Error(`Image must be ${humanizeBytes(maxSizeBytes)} or smaller.`);
			}
			return transport.uploadObject(input);
		},
	};
}

function MarkdownImagePickerCard({ adapter, accept, maxSizeBytes, onPick }: MarkdownImagePickerCardProps) {
	const cancel = () => onPick(null);
	const transport = React.useMemo(() => limitUploads(adapter.transport, maxSizeBytes), [adapter, maxSizeBytes]);
	return (
		<StorageFilePickerDrawer
			transport={transport}
			databaseId={adapter.databaseId}
			initialBucketKey={adapter.bucketKey}
			accept={accept}
			allowDelete={false}
			hideHeader
			title="Choose an image"
			confirmLabel="Insert image"
			onSelect={(objects) => onPick(objects[0] ?? null)}
			onClose={cancel}
			onCancel={cancel}
			className="h-full min-h-0 flex-1"
		/>
	);
}

interface PendingPick {
	accept: string;
	maxSizeBytes?: number;
	settle: (object: StorageObject | null) => void;
}

export interface UseConstructiveMarkdownImagesOptions {
	/** Accepted MIME types for the file picker. Default `'image/*'`. */
	accept?: string;
	/** Optional upload size cap enforced before uploading to Storage. */
	maxSizeBytes?: number;
	/** Enable `Choose from Files` via `FilePickerDrawer`. Default `true`. */
	chooseFromFiles?: boolean;
	/** Optional callback invoked whenever a file is uploaded or selected for insertion. */
	onStored?: (stored: StoredMarkdownImage) => void;
}

export interface MarkdownImagePickerSelection {
	fileId: string;
	src: string;
	alt?: string;
	resolved?: StorageResolvedImage;
}

/**
 * Pairs `FilePickerDrawer` (on the surrounding CardStack or a fallback Sheet),
 * direct Storage API image upload, and adaptive `storage://<file-id>` resolution.
 *
 * Pass `{ onUploadImage, onChooseImage, resolveImage }` straight to
 * `TipTapMarkdownEditor` or `createMarkdownFormRegistry`, and render `element`.
 */
export function useConstructiveMarkdownImages(
	adapter: ConstructiveMarkdownImageAdapter | undefined,
	{
		accept: defaultAccept = 'image/*',
		maxSizeBytes,
		chooseFromFiles = true,
		onStored,
	}: UseConstructiveMarkdownImagesOptions = {},
) {
	const stack = useOptionalCardStack();
	const cardId = `markdown-image-picker:${React.useId()}`;
	const [pending, setPending] = React.useState<PendingPick | null>(null);
	const settleRef = React.useRef<((object: StorageObject | null) => void) | null>(null);

	const openPicker = React.useCallback(
		(accept: string) => {
			settleRef.current?.(null);
			return new Promise<StorageObject | null>((resolve) => {
				if (!adapter) {
					resolve(null);
					return;
				}
				const settle = (object: StorageObject | null) => {
					if (settleRef.current !== settle) return;
					settleRef.current = null;
					setPending(null);
					stack?.dismiss(cardId, { cascade: false });
					resolve(object);
				};
				settleRef.current = settle;
				if (!stack) {
					setPending({ accept, maxSizeBytes, settle });
					return;
				}
				stack.push({
					id: cardId,
					title: 'Choose an image',
					hideHeader: true,
					width: 960,
					Component: MarkdownImagePickerCard,
					props: { adapter, accept, maxSizeBytes, onPick: settle },
					onClose: () => settle(null),
				});
			});
		},
		[adapter, stack, cardId, maxSizeBytes],
	);

	React.useEffect(() => () => settleRef.current?.(null), []);

	const onUploadImage = React.useMemo(
		() =>
			adapter
				? async (file: File): Promise<MarkdownImagePickerSelection> => {
						if (maxSizeBytes && file.size > maxSizeBytes) {
							throw new Error(`Image must be ${humanizeBytes(maxSizeBytes)} or smaller.`);
						}
						const stored = await adapter.upload(file);
						onStored?.(stored);
						return {
							fileId: stored.fileId,
							src: stored.storageUri,
							alt: stored.alt,
							resolved: stored.resolved,
						};
					}
				: undefined,
		[adapter, maxSizeBytes, onStored],
	);

	const onChooseImage = React.useMemo(
		() =>
			adapter && chooseFromFiles
				? async (options?: { accept?: string }): Promise<MarkdownImagePickerSelection | null> => {
						const object = await openPicker(options?.accept ?? defaultAccept);
						if (!object) return null;
						const stored = await adapter.select(object);
						onStored?.(stored);
						return {
							fileId: stored.fileId,
							src: stored.storageUri,
							alt: stored.alt,
							resolved: stored.resolved,
						};
					}
				: undefined,
		[adapter, chooseFromFiles, defaultAccept, openPicker, onStored],
	);

	const resolveImage = React.useMemo(
		() => (adapter ? (fileId: string, context?: { signal?: AbortSignal }) => adapter.resolveImage(fileId, context) : undefined),
		[adapter],
	);

	const element =
		pending && adapter ? (
			<Sheet open onOpenChange={(next) => !next && pending.settle(null)}>
				<SheetContent showClose={false} className="flex flex-col p-0 sm:max-w-4xl">
					<SheetTitle className="sr-only">Choose an image</SheetTitle>
					<MarkdownImagePickerCard
						adapter={adapter}
						accept={pending.accept}
						maxSizeBytes={pending.maxSizeBytes}
						onPick={pending.settle}
					/>
				</SheetContent>
			</Sheet>
		) : null;

	return { onUploadImage, onChooseImage, resolveImage, element };
}
