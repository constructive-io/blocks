'use client';

import * as React from 'react';
import type { StorageTransport } from '@constructive-io/data';
import type { AvatarChooseFileOptions } from '@constructive-io/ui';
import { Sheet, SheetContent, SheetTitle } from '@constructive-io/ui/sheet';
import { useOptionalCardStack } from '@constructive-io/ui/stack';
import { StorageFilePickerDrawer, humanizeBytes, type StorageObject } from '@constructive-io/ui/storage';

import type { ConstructiveAvatarUploadAdapter } from './avatar-upload-adapter';

interface AvatarFilePickerCardProps {
	adapter: ConstructiveAvatarUploadAdapter;
	accept: string;
	maxSizeBytes?: number;
	onPick: (object: StorageObject | null) => void;
}

/** The same transport, refusing files over the field's limit before they reach storage. */
function limitUploads(transport: StorageTransport, maxSizeBytes: number | undefined): StorageTransport {
	if (!maxSizeBytes) return transport;
	return {
		endpoint: transport.endpoint,
		listBuckets: (input) => transport.listBuckets(input),
		listObjects: (input) => transport.listObjects(input),
		getDownloadUrl: (fileId, signal) => transport.getDownloadUrl(fileId, signal),
		deleteObject: (fileId, signal) => transport.deleteObject(fileId, signal),
		uploadObject: async (input) => {
			if (input.file.size > maxSizeBytes) throw new Error(`Image must be ${humanizeBytes(maxSizeBytes)} or smaller.`);
			return transport.uploadObject(input);
		},
	};
}

function AvatarFilePickerCard({ adapter, accept, maxSizeBytes, onPick }: AvatarFilePickerCardProps) {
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
			title="Choose a photo"
			confirmLabel="Use photo"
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

/**
 * Opens `FilePickerDrawer` as a promise: on the surrounding CardStack when there
 * is one, else in a side sheet. Render `element` for the sheet.
 */
export function useAvatarFilePicker(adapter: ConstructiveAvatarUploadAdapter | undefined) {
	const stack = useOptionalCardStack();
	const cardId = `avatar-file-picker:${React.useId()}`;
	const [pending, setPending] = React.useState<PendingPick | null>(null);
	const settleRef = React.useRef<((object: StorageObject | null) => void) | null>(null);

	const open = React.useCallback(
		({ accept, maxSizeBytes }: AvatarChooseFileOptions) => {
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
					title: 'Choose a photo',
					hideHeader: true,
					width: 960,
					Component: AvatarFilePickerCard,
					props: { adapter, accept, maxSizeBytes, onPick: settle },
					onClose: () => settle(null),
				});
			});
		},
		[adapter, stack, cardId],
	);

	React.useEffect(() => () => settleRef.current?.(null), []);

	const element =
		pending && adapter ? (
			<Sheet open onOpenChange={(next) => !next && pending.settle(null)}>
				<SheetContent showClose={false} className="flex flex-col p-0 sm:max-w-4xl">
					<SheetTitle className="sr-only">Choose a photo</SheetTitle>
					<AvatarFilePickerCard adapter={adapter} accept={pending.accept} maxSizeBytes={pending.maxSizeBytes} onPick={pending.settle} />
				</SheetContent>
			</Sheet>
		) : null;

	return { open, element };
}
