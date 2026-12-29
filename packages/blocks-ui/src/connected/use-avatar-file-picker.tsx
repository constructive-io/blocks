'use client';

import * as React from 'react';
import { Sheet, SheetContent, SheetTitle } from '@constructive-io/ui/sheet';
import { useOptionalCardStack } from '@constructive-io/ui/stack';
import { StorageFilePickerDrawer, type StorageObject } from '@constructive-io/ui/storage';

import type { ConstructiveAvatarUploadAdapter } from './avatar-upload-adapter';

interface AvatarFilePickerCardProps {
	adapter: ConstructiveAvatarUploadAdapter;
	accept: string;
	onPick: (object: StorageObject | null) => void;
}

function AvatarFilePickerCard({ adapter, accept, onPick }: AvatarFilePickerCardProps) {
	const cancel = () => onPick(null);
	return (
		<StorageFilePickerDrawer
			transport={adapter.transport}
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
					setPending({ accept, settle });
					return;
				}
				stack.push({
					id: cardId,
					title: 'Choose a photo',
					hideHeader: true,
					width: 960,
					Component: AvatarFilePickerCard,
					props: { adapter, accept, onPick: settle },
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
					<AvatarFilePickerCard adapter={adapter} accept={pending.accept} onPick={pending.settle} />
				</SheetContent>
			</Sheet>
		) : null;

	return { open, element };
}
