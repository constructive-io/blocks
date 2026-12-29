'use client';

import { UserDirectoryProvider, type UserDirectoryProviderProps } from '../user-directory';
import type { ConstructiveAvatarUploadAdapter } from './avatar-upload-adapter';
import { useAvatarHandlers } from './constructive-avatar-upload';
import type { ConstructiveUserDirectoryAdapter } from './user-directory-adapter';

export interface ConstructiveUserDirectoryProviderProps extends UserDirectoryProviderProps {
	/** Loads users for every `UserPicker` below. */
	directory?: ConstructiveUserDirectoryAdapter;
	/** Stores photos for every `AvatarUpload` document node below. */
	avatarUpload?: ConstructiveAvatarUploadAdapter;
	/** Show `Choose from Files` on `AvatarUpload` nodes. Default true. */
	chooseFromFiles?: boolean;
}

/** `UserDirectoryProvider` over Constructive's data and Storage APIs. Its own props override the adapters. */
export function ConstructiveUserDirectoryProvider({
	directory,
	avatarUpload,
	chooseFromFiles = true,
	children,
	...overrides
}: ConstructiveUserDirectoryProviderProps) {
	const { onUpload, onChooseFile, element } = useAvatarHandlers(avatarUpload);

	return (
		<UserDirectoryProvider
			{...directory}
			uploadAvatar={onUpload}
			chooseAvatar={chooseFromFiles ? onChooseFile : undefined}
			resolveUploadedAvatar={avatarUpload?.resolveUrl}
			{...overrides}
		>
			{children}
			{element}
		</UserDirectoryProvider>
	);
}
