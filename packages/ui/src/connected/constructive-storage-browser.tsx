'use client';

import { storage as storageSdk } from '@constructive-io/react';
import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '../components/alert-dialog';
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from '../components/sheet';
import {
	BucketConfigSheet,
	type BucketConfigValue,
} from '../components/storage/bucket-config-sheet';
import { ObjectDetailSheet } from '../components/storage/object-detail-sheet';
import { StorageBrowser } from '../components/storage/storage-browser';
import type {
	BucketVisibility,
	ObjectSort,
	StorageBucket,
	StorageObject,
	StorageObjectStatus,
	UploadItem,
} from '../components/storage/types';
import { UploadDropzone } from '../components/storage/upload-dropzone';

export interface ConstructiveStorageBrowserProps {
	/** Database ID to scope buckets and files to. */
	databaseId: string;
	/** Optional actor ID passed when creating new buckets. */
	actorId?: string;
	/** Optional typed storage ORM client; overrides `<storage.ConstructiveClientProvider>`. */
	client?: storageSdk.OrmClientInstance;
	/** Optional ORM client config; creates a scoped `<storage.ConstructiveClientProvider>`. */
	config?: storageSdk.OrmClientConfig;
	/** Controlled bucket selection. */
	selectedBucketId?: string | null;
	onSelectBucket?: (bucketId: string) => void;
	/** Disable bucket creation UI when false. Default: true (when `actorId` is provided). */
	allowCreateBucket?: boolean;
	/** Optional default permanent destination bucket ID when creating `temp` buckets. */
	defaultTempDestinationBucketId?: string;
	/** Optional header title. */
	title?: string;
	framed?: boolean;
	className?: string;
	/** Optional callbacks for host notifications. */
	onNotice?: (message: string) => void;
	onError?: (error: Error) => void;
}

function toBucketVisibility(type?: string | null, isPublic?: boolean | null): BucketVisibility {
	if (type === 'public' || type === 'private' || type === 'temp') return type;
	return isPublic ? 'public' : 'private';
}

function toObjectStatus(status?: string | null): StorageObjectStatus {
	if (status === 'requested' || status === 'uploaded' || status === 'processed') {
		return status;
	}
	return 'uploaded';
}

function toFileOrderBy(sort: ObjectSort): storageSdk.FileOrderBy[] {
	const dir = sort.direction === 'asc' ? 'ASC' : 'DESC';
	switch (sort.column) {
		case 'filename':
			return [`FILENAME_${dir}` as storageSdk.FileOrderBy];
		case 'size':
			return [`SIZE_${dir}` as storageSdk.FileOrderBy];
		case 'mimeType':
			return [`MIME_TYPE_${dir}` as storageSdk.FileOrderBy];
		case 'createdAt':
		default:
			return [`CREATED_AT_${dir}` as storageSdk.FileOrderBy];
	}
}

async function computeSha256Hex(file: File): Promise<string> {
	const buffer = await file.arrayBuffer();
	const digest = await crypto.subtle.digest('SHA-256', buffer);
	return Array.from(new Uint8Array(digest))
		.map((byte) => byte.toString(16).padStart(2, '0'))
		.join('');
}

function toError(err: unknown): Error {
	return err instanceof Error ? err : new Error(String(err));
}

function ConstructiveStorageBrowserInner({
	databaseId,
	actorId,
	selectedBucketId: controlledBucketId,
	onSelectBucket,
	allowCreateBucket,
	defaultTempDestinationBucketId,
	title,
	framed,
	className,
	onNotice,
	onError,
}: Omit<ConstructiveStorageBrowserProps, 'client' | 'config'>) {
	const queryClient = useQueryClient();
	const client = storageSdk.useConstructiveClient();

	const [internalBucketId, setInternalBucketId] = React.useState<string | null>(null);
	const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
	const [sort, setSort] = React.useState<ObjectSort>({ column: 'createdAt', direction: 'desc' });
	const [query, setQuery] = React.useState('');
	const [bucketSheetOpen, setBucketSheetOpen] = React.useState(false);
	const [uploadSheetOpen, setUploadSheetOpen] = React.useState(false);
	const [uploads, setUploads] = React.useState<UploadItem[]>([]);
	const [detailObject, setDetailObject] = React.useState<StorageObject | null>(null);
	const [detailPreviewLoading, setDetailPreviewLoading] = React.useState(false);
	const [pendingDelete, setPendingDelete] = React.useState<StorageObject | null>(null);
	const [bulkDeleteProgress, setBulkDeleteProgress] = React.useState<
		{ done: number; total: number; failed: string[] } | undefined
	>(undefined);

	const bucketsQuery = storageSdk.useBucketsQuery({
		selection: {
			fields: {
				id: true,
				key: true,
				type: true,
				isPublic: true,
				allowCustomKeys: true,
				allowedMimeTypes: true,
				maxFileSize: true,
				allowedOrigins: true,
				description: true,
				createdAt: true,
				updatedAt: true,
			},
			where: { databaseId: { equalTo: databaseId } },
			orderBy: ['KEY_ASC'],
			first: 100,
		},
		enabled: Boolean(databaseId),
	});

	const buckets: StorageBucket[] = React.useMemo(() => {
		const nodes = bucketsQuery.data?.buckets?.nodes ?? [];
		return nodes.map((bucket) => ({
			id: bucket.id,
			key: bucket.key ?? bucket.id,
			visibility: toBucketVisibility(bucket.type, bucket.isPublic),
			isPublic: Boolean(bucket.isPublic),
			allowCustomKeys: Boolean(bucket.allowCustomKeys),
			allowedMimeTypes: Array.isArray(bucket.allowedMimeTypes)
				? bucket.allowedMimeTypes.filter((v): v is string => typeof v === 'string')
				: [],
			maxFileSize: bucket.maxFileSize != null ? Number(bucket.maxFileSize) : null,
			allowedOrigins: Array.isArray(bucket.allowedOrigins)
				? bucket.allowedOrigins.filter((v): v is string => typeof v === 'string')
				: [],
			description: bucket.description ?? null,
			createdAt: bucket.createdAt ?? undefined,
		}));
	}, [bucketsQuery.data]);

	const activeBucketId = controlledBucketId ?? internalBucketId ?? buckets[0]?.id ?? null;
	const activeBucket = React.useMemo(
		() => buckets.find((b) => b.id === activeBucketId) ?? null,
		[buckets, activeBucketId],
	);

	const filesQuery = storageSdk.useFilesQuery({
		selection: {
			fields: {
				id: true,
				bucketId: true,
				key: true,
				filename: true,
				mimeType: true,
				size: true,
				status: true,
				isPublic: true,
				contentHash: true,
				createdAt: true,
				updatedAt: true,
			},
			where: activeBucketId
				? {
						databaseId: { equalTo: databaseId },
						bucketId: { equalTo: activeBucketId },
					}
				: { databaseId: { equalTo: databaseId } },
			orderBy: toFileOrderBy(sort),
			first: 200,
		},
		enabled: Boolean(databaseId && activeBucketId),
	});

	const objects: StorageObject[] = React.useMemo(() => {
		const nodes = filesQuery.data?.files?.nodes ?? [];
		const normalizedQuery = query.trim().toLowerCase();
		const mapped: StorageObject[] = nodes.map((file) => ({
			id: file.id,
			bucketId: file.bucketId ?? activeBucketId ?? '',
			key: file.key ?? file.id,
			filename: file.filename ?? null,
			mimeType: file.mimeType ?? 'application/octet-stream',
			size: file.size != null ? Number(file.size) : 0,
			status: toObjectStatus(file.status),
			isPublic: Boolean(file.isPublic),
			createdAt: file.createdAt ?? new Date().toISOString(),
			updatedAt: file.updatedAt ?? file.createdAt ?? new Date().toISOString(),
		}));
		if (!normalizedQuery) return mapped;
		return mapped.filter((obj) => {
			const haystack = `${obj.filename ?? ''} ${obj.key} ${obj.mimeType ?? ''}`.toLowerCase();
			return haystack.includes(normalizedQuery);
		});
	}, [filesQuery.data, query, activeBucketId]);

	const createBucketMutation = storageSdk.useCreateBucketMutation({
		selection: { fields: { id: true, key: true } },
	});

	const renameFileMutation = storageSdk.useFilesRenameMutation({
		selection: { fields: { clientMutationId: true } },
	});

	const deleteFileMutation = storageSdk.useDeleteFileMutation({
		selection: { fields: { id: true } },
	});

	const uploadFileMutation = storageSdk.useUploadFileMutation({
		selection: {
			fields: {
				fileId: true,
				key: true,
				uploadUrl: true,
				uploadHeaders: true,
				deduplicated: true,
				expiresAt: true,
			},
		},
	});

	React.useEffect(() => {
		setSelectedIds([]);
		setDetailObject(null);
	}, [activeBucketId]);

	const handleSelectBucket = React.useCallback(
		(bucketId: string) => {
			if (controlledBucketId === undefined) {
				setInternalBucketId(bucketId);
			}
			setSelectedIds([]);
			onSelectBucket?.(bucketId);
		},
		[controlledBucketId, onSelectBucket],
	);

	const resolveDownloadUrl = React.useCallback(
		async (fileId: string): Promise<string | null> => {
			const result = await client.file
				.findOne({
					id: fileId,
					select: {
						id: true,
						downloadUrl: { args: {} },
					},
				})
				.unwrap();
			const url = result?.file?.downloadUrl;
			return typeof url === 'string' && url.length > 0 ? url : null;
		},
		[client],
	);

	const handleOpenObject = React.useCallback(
		async (object: StorageObject) => {
			setDetailObject(object);
			if (object.downloadUrl) return;
			setDetailPreviewLoading(true);
			try {
				const url = await resolveDownloadUrl(object.id);
				if (url) {
					setDetailObject((current) =>
						current && current.id === object.id ? { ...current, downloadUrl: url } : current,
					);
				}
			} catch (err) {
				onError?.(toError(err));
			} finally {
				setDetailPreviewLoading(false);
			}
		},
		[resolveDownloadUrl, onError],
	);

	const handleDownload = React.useCallback(
		async (object: StorageObject) => {
			try {
				const url = object.downloadUrl ?? (await resolveDownloadUrl(object.id));
				if (!url) return;
				window.open(url, '_blank', 'noopener,noreferrer');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[resolveDownloadUrl, onError],
	);

	const handleCopyLink = React.useCallback(
		async (object: StorageObject) => {
			try {
				const url = object.downloadUrl ?? (await resolveDownloadUrl(object.id));
				if (!url) return;
				await navigator.clipboard?.writeText(url);
				onNotice?.('Copied download link');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[resolveDownloadUrl, onNotice, onError],
	);

	const handleRename = React.useCallback(
		async (id: string, newName: string) => {
			try {
				await renameFileMutation.mutateAsync({
					input: { fileId: id, newFilename: newName },
				});
				await queryClient.invalidateQueries({ queryKey: storageSdk.fileKeys.all });
				setDetailObject((current) =>
					current && current.id === id ? { ...current, filename: newName } : current,
				);
				onNotice?.(`Renamed file to ${newName}`);
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[renameFileMutation, queryClient, onNotice, onError],
	);

	const handleDeleteSingle = React.useCallback(
		async (id: string) => {
			try {
				await deleteFileMutation.mutateAsync({ id });
				await queryClient.invalidateQueries({ queryKey: storageSdk.fileKeys.all });
				setSelectedIds((prev) => prev.filter((item) => item !== id));
				setDetailObject((current) => (current?.id === id ? null : current));
				setPendingDelete(null);
				onNotice?.('Deleted file');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[deleteFileMutation, queryClient, onNotice, onError],
	);

	const handleBulkDelete = React.useCallback(
		async (ids: string[]) => {
			const bucketIds = new Set((filesQuery.data?.files?.nodes ?? []).map((file) => file.id));
			const scopedIds = ids.filter((id) => bucketIds.has(id));
			if (scopedIds.length === 0) return;
			const failed: string[] = [];
			setBulkDeleteProgress({ done: 0, total: scopedIds.length, failed: [] });
			let done = 0;
			for (const id of scopedIds) {
				try {
					await deleteFileMutation.mutateAsync({ id });
				} catch {
					failed.push(id);
				}
				done += 1;
				setBulkDeleteProgress({ done, total: scopedIds.length, failed: [...failed] });
			}
			await queryClient.invalidateQueries({ queryKey: storageSdk.fileKeys.all });
			setSelectedIds(failed);
			setBulkDeleteProgress(undefined);
			if (failed.length > 0) {
				onError?.(new Error(`Failed to delete ${failed.length} of ${scopedIds.length} files`));
			} else {
				onNotice?.(`Deleted ${scopedIds.length} files`);
			}
		},
		[filesQuery.data, deleteFileMutation, queryClient, onNotice, onError],
	);

	const handleCreateBucket = React.useCallback(
		async (value: BucketConfigValue) => {
			if (!actorId) {
				onError?.(new Error('Creating a bucket requires an `actorId` prop.'));
				return;
			}
			const isTemp = value.visibility === 'temp';
			const destinationBucketId = isTemp
				? (defaultTempDestinationBucketId ??
					(activeBucket && activeBucket.visibility !== 'temp' ? activeBucket.id : undefined) ??
					buckets.find((bucket) => bucket.visibility !== 'temp')?.id)
				: undefined;
			if (isTemp && !destinationBucketId) {
				onError?.(
					new Error('Creating a temporary bucket requires at least one permanent destination bucket.'),
				);
				return;
			}
			try {
				const result = await createBucketMutation.mutateAsync({
					databaseId,
					actorId,
					key: value.key,
					type: value.visibility.toUpperCase() as 'PUBLIC' | 'PRIVATE' | 'TEMP',
					isPublic: value.visibility === 'public',
					allowCustomKeys: value.allowCustomKeys,
					allowedMimeTypes: value.allowedMimeTypes.length > 0 ? value.allowedMimeTypes : undefined,
					maxFileSize: value.maxFileSize != null ? String(value.maxFileSize) : undefined,
					allowedOrigins: value.allowedOrigins.length > 0 ? value.allowedOrigins : undefined,
					description: value.description || undefined,
					...(isTemp && destinationBucketId
						? { destinationBucketId, stagingTtl: { hours: 24 } }
						: {}),
				});
				await queryClient.invalidateQueries({ queryKey: storageSdk.bucketKeys.all });
				const createdId = result?.createBucket?.bucket?.id;
				if (createdId) {
					handleSelectBucket(createdId);
				}
				setBucketSheetOpen(false);
				onNotice?.(`Created bucket ${value.key}`);
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[
			actorId,
			activeBucket,
			buckets,
			defaultTempDestinationBucketId,
			createBucketMutation,
			databaseId,
			handleSelectBucket,
			queryClient,
			onNotice,
			onError,
		],
	);

	const handleUploadFiles = React.useCallback(
		async (fileList: FileList) => {
			if (!activeBucket) return;
			const files = Array.from(fileList);
			if (files.length === 0) return;

			const initialItems: UploadItem[] = files.map((file, idx) => ({
				id: `${Date.now()}-${idx}-${file.name}`,
				filename: file.name,
				size: file.size,
				progress: 0,
				status: 'queued',
			}));
			setUploads((prev) => [...initialItems, ...prev]);

			for (let idx = 0; idx < files.length; idx += 1) {
				const file = files[idx];
				const item = initialItems[idx];
				if (!file || !item) continue;

				setUploads((prev) =>
					prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 15 } : u)),
				);

				try {
					const contentHash = await computeSha256Hex(file);
					const contentType = file.type || 'application/octet-stream';
					const response = await uploadFileMutation.mutateAsync({
						input: {
							databaseId,
							bucketKey: activeBucket.key,
							contentHash,
							contentType,
							filename: file.name,
							size: file.size,
							isPublic: activeBucket.visibility === 'public',
						},
					});
					const payload = response?.uploadFile;
					if (!payload?.deduplicated && payload?.uploadUrl) {
						setUploads((prev) =>
							prev.map((u) => (u.id === item.id ? { ...u, progress: 55 } : u)),
						);
						const headers: Record<string, string> = { 'Content-Type': contentType };
						if (payload.uploadHeaders && typeof payload.uploadHeaders === 'object') {
							for (const [k, v] of Object.entries(payload.uploadHeaders as Record<string, unknown>)) {
								if (typeof v === 'string') headers[k] = v;
							}
						}
						const putRes = await fetch(payload.uploadUrl, {
							method: 'PUT',
							headers,
							body: file,
						});
						if (!putRes.ok) {
							throw new Error(`Upload failed with HTTP ${putRes.status}`);
						}
					}
					setUploads((prev) =>
						prev.map((u) => (u.id === item.id ? { ...u, status: 'done', progress: 100 } : u)),
					);
				} catch (err) {
					const error = toError(err);
					setUploads((prev) =>
						prev.map((u) =>
							u.id === item.id ? { ...u, status: 'error', error: error.message } : u,
						),
					);
					onError?.(error);
				}
			}

			await queryClient.invalidateQueries({ queryKey: storageSdk.fileKeys.all });
		},
		[activeBucket, databaseId, uploadFileMutation, queryClient, onError],
	);

	const isUploading = uploads.some((u) => u.status === 'queued' || u.status === 'uploading');
	const canCreateBucket = allowCreateBucket ?? Boolean(actorId);

	return (
		<>
			<StorageBrowser
				buckets={buckets}
				selectedBucketId={activeBucketId}
				onSelectBucket={handleSelectBucket}
				onNewBucket={canCreateBucket ? () => setBucketSheetOpen(true) : undefined}
				busyBucketId={filesQuery.isFetching ? activeBucketId : null}
				objects={objects}
				selectedIds={selectedIds}
				onSelectionChange={setSelectedIds}
				sort={sort}
				onSortChange={setSort}
				query={query}
				onQueryChange={setQuery}
				onOpenObject={handleOpenObject}
				onUpload={activeBucket ? () => setUploadSheetOpen(true) : undefined}
				isUploading={isUploading}
				uploads={uploads}
				onDismissUpload={(id) => setUploads((prev) => prev.filter((u) => u.id !== id))}
				onDropFiles={activeBucket ? handleUploadFiles : undefined}
				onBulkDelete={handleBulkDelete}
				bulkDeleteProgress={bulkDeleteProgress}
				onClearSelection={() => setSelectedIds([])}
				onDownload={handleDownload}
				onCopyLink={handleCopyLink}
				onRename={(obj) => setDetailObject(obj)}
				onDelete={(obj) => setPendingDelete(obj)}
				isLoading={bucketsQuery.isLoading || filesQuery.isLoading}
				emptyState={
					buckets.length === 0
						? 'no-buckets'
						: objects.length === 0 && !query.trim()
							? 'empty-bucket'
							: undefined
				}
				onEmptyStateAction={
					buckets.length === 0
						? canCreateBucket
							? () => setBucketSheetOpen(true)
							: undefined
						: () => setUploadSheetOpen(true)
				}
				title={title}
				framed={framed}
				className={className}
			/>

			<BucketConfigSheet
				mode="create"
				open={bucketSheetOpen}
				onOpenChange={setBucketSheetOpen}
				onSubmit={handleCreateBucket}
			/>

			<ObjectDetailSheet
				object={detailObject}
				open={Boolean(detailObject)}
				onOpenChange={(open) => {
					if (!open) setDetailObject(null);
				}}
				onDownload={handleDownload}
				onCopyLink={handleCopyLink}
				onRename={handleRename}
				onDelete={handleDeleteSingle}
				isPreviewLoading={detailPreviewLoading}
			/>

			<Sheet open={uploadSheetOpen} onOpenChange={setUploadSheetOpen}>
				<SheetContent className="sm:max-w-md">
					<SheetHeader>
						<SheetTitle>Upload files</SheetTitle>
						<SheetDescription>
							{activeBucket ? `Upload files into ${activeBucket.key}` : 'Select a bucket first'}
						</SheetDescription>
					</SheetHeader>
					<div className="px-4 py-2">
						<UploadDropzone
							onFiles={handleUploadFiles}
							uploads={uploads}
							onDismiss={(id) => setUploads((prev) => prev.filter((u) => u.id !== id))}
							maxSize={activeBucket?.maxFileSize}
						/>
					</div>
				</SheetContent>
			</Sheet>

			<AlertDialog
				open={Boolean(pendingDelete)}
				onOpenChange={(open) => {
					if (!open) setPendingDelete(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete file?</AlertDialogTitle>
						<AlertDialogDescription>
							{pendingDelete
								? `This permanently deletes "${pendingDelete.filename || pendingDelete.key}".`
								: ''}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (pendingDelete) void handleDeleteSingle(pendingDelete.id);
							}}
						>
							Delete
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

/**
 * Plug-and-play Storage Browser container wired to `@constructive-io/react`'s `storage` SDK.
 *
 * Uses `<storage.ConstructiveClientProvider>` from context by default, or creates a
 * scoped provider when `client` or `config` is supplied.
 */
export function ConstructiveStorageBrowser({
	client,
	config,
	...props
}: ConstructiveStorageBrowserProps) {
	if (client) {
		return (
			<storageSdk.ConstructiveClientProvider client={client}>
				<ConstructiveStorageBrowserInner {...props} />
			</storageSdk.ConstructiveClientProvider>
		);
	}
	if (config) {
		return (
			<storageSdk.ConstructiveClientProvider config={config}>
				<ConstructiveStorageBrowserInner {...props} />
			</storageSdk.ConstructiveClientProvider>
		);
	}
	return <ConstructiveStorageBrowserInner {...props} />;
}
