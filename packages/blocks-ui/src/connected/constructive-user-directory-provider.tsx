'use client';

import * as React from 'react';

import { UserDirectoryProvider, type UserDirectoryProviderProps } from '../user-directory';
import type { ConstructiveAvatarUploadAdapter } from './avatar-upload-adapter';
import { useAvatarHandlers } from './constructive-avatar-upload';
import { useOptionalMetaContext } from './meta-provider';
import {
	createConstructiveUserDirectoryAdapter,
	type ConstructiveUserDirectoryAdapter,
} from './user-directory-adapter';

export interface ConstructiveUserDirectoryProviderProps extends UserDirectoryProviderProps {
	/** Loads users for every `UserPicker` below. When omitted inside `<MetaProvider>`, one is created from the shared `MetaSession`. */
	directory?: ConstructiveUserDirectoryAdapter;
	/** Stores photos for every `AvatarUpload` document node below. */
	avatarUpload?: ConstructiveAvatarUploadAdapter;
	/** Show `Choose from Files` on `AvatarUpload` nodes. Default true. */
	chooseFromFiles?: boolean;
	/** Relation field pointing to the user record when auto-wiring from `<MetaProvider>`. */
	userRelation?: string | false;
	/** Relation field pointing to the profile record when auto-wiring from `<MetaProvider>`. */
	profileRelation?: string | false;
	/** Columns matched by search when auto-wiring from `<MetaProvider>`. */
	searchFields?: readonly string[];
	/** Width of avatar thumbnails in device pixels when auto-wiring from `<MetaProvider>`. */
	avatarWidth?: number;
}

/** `UserDirectoryProvider` over Constructive's data and Storage APIs. Its own props override the adapters. */
export function ConstructiveUserDirectoryProvider({
	directory,
	avatarUpload,
	chooseFromFiles = true,
	userRelation,
	profileRelation,
	searchFields,
	avatarWidth,
	children,
	...overrides
}: ConstructiveUserDirectoryProviderProps) {
	const metaContext = useOptionalMetaContext();
	const autoDirectory = React.useMemo<ConstructiveUserDirectoryAdapter | undefined>(() => {
		if (directory || !metaContext) return undefined;
		return createConstructiveUserDirectoryAdapter({
			session: metaContext.session,
			table: overrides.table,
			fieldMapping: overrides.fieldMapping,
			userRelation,
			profileRelation,
			queryParams: overrides.queryParams,
			searchFields,
			storage: metaContext.storage,
			avatarWidth,
			onError: metaContext.onError,
		});
	}, [
		directory,
		metaContext,
		overrides.table,
		overrides.fieldMapping,
		overrides.queryParams,
		userRelation,
		profileRelation,
		searchFields,
		avatarWidth,
	]);

	const resolvedDirectory = directory ?? autoDirectory;
	const directoryProps =
		resolvedDirectory && !directory && overrides.searchUsers && !overrides.fetchUsers
			? { ...resolvedDirectory, fetchUsers: undefined }
			: resolvedDirectory;
	const { onUpload, onChooseFile, element } = useAvatarHandlers(avatarUpload);

	return (
		<UserDirectoryProvider
			{...directoryProps}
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
