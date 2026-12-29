'use client';

import {
	isAbortError,
	type StorageObjectSummary,
	type StorageTransport,
} from '@constructive-io/data';
import { FolderOpenIcon, SearchIcon, UploadIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '../dialog';
import { Input } from '../input';
import { BucketRail } from './bucket-rail';
import { ObjectTable } from './object-table';
import type { ObjectSort, StorageBucket, StorageObject, UploadItem } from './types';
import { UploadDropzone } from './upload-dropzone';

export interface FilePickerProps {
	/** Available buckets to browse. */
	buckets: StorageBucket[];
	/** Active bucket id. */
	selectedBucketId: string | null;
	onSelectBucket: (bucketId: string) => void;
	/** Objects in the active bucket. */
	objects: StorageObject[];
	/** Selected object ids. */
	selectedIds: string[];
	onSelectionChange: (selectedIds: string[]) => void;
	onObjectDragStart?: (object: StorageObject, event: React.DragEvent<HTMLTableRowElement>) => void;
	/** Current object sort. */
	sort: ObjectSort;
	onSortChange: (sort: ObjectSort) => void;
	/** Search filter string. */
	query: string;
	onQueryChange: (query: string) => void;
	/** Allow choosing more than one file. Default: false. */
	multiple?: boolean;
	/** Accepted MIME types or extensions forwarded to the upload dropzone. */
	accept?: string;
	/** Upload handler for dropping or browsing new files into the active bucket. */
	onUploadFiles?: (files: FileList) => void;
	/** In-flight and recent upload items. */
	uploads?: UploadItem[];
	onCancelUpload?: (id: string) => void;
	onDismissUpload?: (id: string) => void;
	/** Confirm the selected objects. */
	onConfirm: (objects: StorageObject[]) => void;
	/** Cancel / close the picker. */
	onCancel?: () => void;
	/** Loading state for buckets or objects. */
	isLoading?: boolean;
	/** Bucket id currently fetching objects. */
	busyBucketId?: string | null;
	/** Error banner shown inside the picker. */
	error?: string | null;
	/** Dialog open state (when not `inline`). */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** Render inline instead of inside a modal Dialog. Default: false. */
	inline?: boolean;
	title?: string;
	description?: string;
	confirmLabel?: string;
	className?: string;
}

/**
 * `FilePicker` — cohesive bucket file picker built from `StorageBrowser`
 * primitives (`BucketRail`, `ObjectTable`, `UploadDropzone`). Lets users browse
 * any database bucket to pick existing objects OR upload new files seamlessly.
 */
export function FilePicker({
	buckets,
	selectedBucketId,
	onSelectBucket,
	objects,
	selectedIds,
	onSelectionChange,
	onObjectDragStart,
	sort,
	onSortChange,
	query,
	onQueryChange,
	multiple = false,
	accept,
	onUploadFiles,
	uploads = [],
	onCancelUpload,
	onDismissUpload,
	onConfirm,
	onCancel,
	isLoading = false,
	busyBucketId,
	error,
	open = true,
	onOpenChange,
	inline = false,
	title = 'Choose file from storage',
	description = 'Select an existing file from any bucket or upload a new one.',
	confirmLabel,
	className,
}: FilePickerProps) {
	const [showUpload, setShowUpload] = React.useState(false);

	const activeBucket = React.useMemo(
		() => buckets.find((bucket) => bucket.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	const selectedObjects = React.useMemo(() => {
		const idSet = new Set(selectedIds);
		return objects.filter((obj) => idSet.has(obj.id));
	}, [objects, selectedIds]);

	const handleSelectionChange = React.useCallback(
		(nextIds: string[]) => {
			if (multiple) {
				onSelectionChange(nextIds);
			} else {
				const newest = nextIds.find((id) => !selectedIds.includes(id)) ?? nextIds[nextIds.length - 1];
				onSelectionChange(newest ? [newest] : []);
			}
		},
		[multiple, onSelectionChange, selectedIds],
	);

	const handleOpenObject = React.useCallback(
		(object: StorageObject) => {
			if (multiple) {
				const exists = selectedIds.includes(object.id);
				onSelectionChange(exists ? selectedIds.filter((id) => id !== object.id) : [...selectedIds, object.id]);
			} else {
				onSelectionChange([object.id]);
			}
		},
		[multiple, onSelectionChange, selectedIds],
	);

	const handleConfirm = React.useCallback(() => {
		if (selectedObjects.length === 0) return;
		onConfirm(selectedObjects);
	}, [onConfirm, selectedObjects]);

	const resolvedConfirmLabel =
		confirmLabel ??
		(selectedObjects.length > 1
			? `Select ${selectedObjects.length} files`
			: selectedObjects.length === 1
				? 'Select file'
				: 'Select');

	const body = (
		<div className={cn('flex min-h-0 flex-1 flex-col gap-3', className)} data-slot="file-picker">
			{error ? (
				<div
					role="alert"
					className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
				>
					{error}
				</div>
			) : null}

			<div className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card sm:flex-row">
				<aside className="w-full shrink-0 border-b border-border bg-muted/20 p-2 sm:w-52 sm:border-r sm:border-b-0">
					{buckets.length === 0 && !isLoading ? (
						<div className="flex h-full flex-col items-center justify-center gap-1.5 px-3 py-6 text-center text-xs text-muted-foreground">
							<FolderOpenIcon className="size-4 opacity-60" aria-hidden="true" />
							<span>No buckets found</span>
						</div>
					) : (
						<BucketRail
							buckets={buckets}
							selectedBucketId={selectedBucketId}
							onSelectBucket={onSelectBucket}
							busyBucketId={busyBucketId}
						/>
					)}
				</aside>

				<div className="flex min-h-0 min-w-0 flex-1 flex-col">
					<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
						<div className="relative min-w-[160px] flex-1">
							<SearchIcon
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								value={query}
								onChange={(event) => onQueryChange(event.target.value)}
								placeholder={activeBucket ? `Filter files in ${activeBucket.key}…` : 'Filter files…'}
								className="h-8 pl-8 text-xs"
								aria-label="Filter storage files"
							/>
						</div>
						{onUploadFiles && activeBucket ? (
							<Button
								type="button"
								size="sm"
								variant={showUpload ? 'secondary' : 'outline'}
								onClick={() => setShowUpload((prev) => !prev)}
								className="h-8 gap-1.5 text-xs"
							>
								<UploadIcon className="size-3.5" aria-hidden="true" />
								{showUpload ? 'Hide upload' : 'Upload new'}
							</Button>
						) : null}
					</div>

					{showUpload && onUploadFiles && activeBucket ? (
						<div className="border-b border-border bg-muted/20 p-3">
							<UploadDropzone
								onFiles={onUploadFiles}
								uploads={uploads}
								onCancel={onCancelUpload}
								onDismiss={onDismissUpload}
								accept={accept}
								maxSize={activeBucket.maxFileSize}
							/>
						</div>
					) : null}

					<div className="min-h-0 flex-1 overflow-auto p-2">
						<ObjectTable
							objects={objects}
							selectedIds={selectedIds}
							onSelectionChange={handleSelectionChange}
							onObjectDragStart={onObjectDragStart}
							sort={sort}
							onSortChange={onSortChange}
							onOpenObject={handleOpenObject}
							isLoading={isLoading}
							emptyLabel={
								activeBucket
									? query.trim()
										? 'No files match this filter.'
										: 'This bucket has no files yet. Upload a new file above.'
									: 'Select a bucket to browse files.'
							}
						/>
					</div>
				</div>
			</div>

			{inline ? (
				<div className="flex items-center justify-between gap-2 pt-1">
					<span className="text-xs text-muted-foreground">
						{selectedObjects.length === 0
							? multiple
								? 'Select one or more files'
								: 'Select a file'
							: `${selectedObjects.length} ${selectedObjects.length === 1 ? 'file' : 'files'} selected`}
					</span>
					<div className="flex items-center gap-2">
						{onCancel ? (
							<Button type="button" size="sm" variant="ghost" onClick={onCancel}>
								Cancel
							</Button>
						) : null}
						<Button type="button" size="sm" disabled={selectedObjects.length === 0} onClick={handleConfirm}>
							{resolvedConfirmLabel}
						</Button>
					</div>
				</div>
			) : null}
		</div>
	);

	if (inline) return body;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex max-h-[85vh] flex-col gap-3 sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{body}
				<DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
					<span className="text-xs text-muted-foreground">
						{selectedObjects.length === 0
							? multiple
								? 'Select one or more files'
								: 'Select a file'
							: `${selectedObjects.length} ${selectedObjects.length === 1 ? 'file' : 'files'} selected`}
					</span>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onClick={() => {
								onCancel?.();
								onOpenChange?.(false);
							}}
						>
							Cancel
						</Button>
						<Button type="button" size="sm" disabled={selectedObjects.length === 0} onClick={handleConfirm}>
							{resolvedConfirmLabel}
						</Button>
					</div>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export interface StorageFilePickerProps {
	/** Shared headless storage transport targeting the dedicated `storage` API. */
	transport: StorageTransport;
	/** Optional database ID forwarded to transport bucket/object queries. */
	databaseId?: string | null;
	/** Initial bucket key to pre-select when buckets load. */
	initialBucketKey?: string | null;
	/** Restrict browsing and uploads to a single bound bucket key (e.g. a bucket-bound file column). */
	lockedBucketKey?: string | null;
	/** Allow choosing more than one file. Default: false. */
	multiple?: boolean;
	/** Accepted MIME types or extensions (e.g. `image/*`). */
	accept?: string;
	/** Dialog open state (when not `inline`). */
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Called with the chosen storage objects (existing or newly uploaded). */
	onSelect: (objects: StorageObject[]) => void;
	onObjectDragStart?: FilePickerProps['onObjectDragStart'];
	/** Cancel an inline picker. */
	onCancel?: () => void;
	/** Keep the selection when the host owns dismissal (e.g. while saving). */
	keepSelectionOnConfirm?: boolean;
	/** Optional error callback. */
	onError?: (error: Error) => void;
	/** Render inline instead of inside a modal Dialog. Default: false. */
	inline?: boolean;
	title?: string;
	description?: string;
	confirmLabel?: string;
	className?: string;
}

function toStorageObject(item: StorageObjectSummary): StorageObject {
	return {
		id: item.id,
		bucketId: item.bucketId,
		key: item.key,
		filename: item.filename,
		mimeType: item.mimeType,
		size: item.size,
		isPublic: item.isPublic,
		status: item.status,
		createdAt: item.createdAt,
		updatedAt: item.updatedAt,
		downloadUrl: item.downloadUrl,
	};
}

function matchesAccept(file: File, accept?: string): boolean {
	if (!accept?.trim()) return true;
	const tokens = accept
		.split(',')
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0) return true;
	const mime = file.type.toLowerCase();
	const name = file.name.toLowerCase();
	return tokens.some((token) => {
		if (token === '*/*') return true;
		if (token.startsWith('.')) return name.endsWith(token);
		if (token.endsWith('/*')) return mime.startsWith(token.slice(0, -1));
		return mime === token;
	});
}

function toError(err: unknown): Error {
	return err instanceof Error ? err : new Error(String(err));
}

/**
 * `StorageFilePicker` — transport-connected bucket file picker.
 * Works with any `@constructive-io/data` `StorageTransport` (SDK-backed or
 * `_meta`-backed on the dedicated `storage` API).
 */
export function StorageFilePicker({
	transport,
	databaseId,
	initialBucketKey,
	lockedBucketKey,
	multiple = false,
	accept,
	open,
	onOpenChange,
	onSelect,
	onObjectDragStart,
	onCancel,
	keepSelectionOnConfirm = false,
	onError,
	inline = false,
	title,
	description,
	confirmLabel,
	className,
}: StorageFilePickerProps) {
	const [buckets, setBuckets] = React.useState<StorageBucket[]>([]);
	const [selectedBucketId, setSelectedBucketId] = React.useState<string | null>(null);
	const [objects, setObjects] = React.useState<StorageObject[]>([]);
	const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
	const [sort, setSort] = React.useState<ObjectSort>({ column: 'createdAt', direction: 'desc' });
	const [query, setQuery] = React.useState('');
	const [loadingBuckets, setLoadingBuckets] = React.useState(false);
	const [loadingObjects, setLoadingObjects] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [uploads, setUploads] = React.useState<UploadItem[]>([]);
	const [refreshToken, setRefreshToken] = React.useState(0);
	const controllersRef = React.useRef<Map<string, AbortController>>(new Map());

	const active = inline || open;

	React.useEffect(() => {
		const controllers = controllersRef.current;
		return () => {
			for (const controller of controllers.values()) controller.abort();
			controllers.clear();
		};
	}, []);

	React.useEffect(() => {
		if (!active) return;
		const controller = new AbortController();
		setLoadingBuckets(true);
		setError(null);
		transport
			.listBuckets({ databaseId, signal: controller.signal })
			.then((loaded) => {
				if (controller.signal.aborted) return;
				const visibleBuckets = lockedBucketKey
					? loaded.filter((b) => b.key === lockedBucketKey || b.id === lockedBucketKey)
					: loaded;
				setBuckets(visibleBuckets);
				setSelectedBucketId((current) => {
					if (current && visibleBuckets.some((b) => b.id === current)) return current;
					const preferredKey = lockedBucketKey ?? initialBucketKey;
					if (preferredKey) {
						const preferred = visibleBuckets.find((b) => b.key === preferredKey || b.id === preferredKey);
						if (preferred) return preferred.id;
					}
					return visibleBuckets[0]?.id ?? null;
				});
			})
			.catch((err) => {
				if (isAbortError(err) || controller.signal.aborted) return;
				const wrapped = toError(err);
				setError(wrapped.message);
				onError?.(wrapped);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingBuckets(false);
			});
		return () => controller.abort();
	}, [active, transport, databaseId, initialBucketKey, lockedBucketKey, onError]);

	React.useEffect(() => {
		if (!active || !selectedBucketId) {
			setObjects([]);
			return;
		}
		const controller = new AbortController();
		setLoadingObjects(true);
		setError(null);
		transport
			.listObjects({
				databaseId,
				bucketId: selectedBucketId,
				query,
				sort,
				signal: controller.signal,
			})
			.then((loaded) => {
				if (controller.signal.aborted) return;
				setObjects(loaded.map(toStorageObject));
			})
			.catch((err) => {
				if (isAbortError(err) || controller.signal.aborted) return;
				const wrapped = toError(err);
				setError(wrapped.message);
				onError?.(wrapped);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingObjects(false);
			});
		return () => controller.abort();
	}, [active, transport, databaseId, selectedBucketId, query, sort, refreshToken, onError]);

	const activeBucket = React.useMemo(
		() => buckets.find((bucket) => bucket.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	const handleCancelUpload = React.useCallback((id: string) => {
		const controller = controllersRef.current.get(id);
		if (controller) {
			controller.abort();
			controllersRef.current.delete(id);
		}
		setUploads((prev) => prev.filter((item) => item.id !== id));
	}, []);

	const handleUploadFiles = React.useCallback(
		async (fileList: FileList) => {
			if (!activeBucket) return;
			const allFiles = Array.from(fileList);
			if (allFiles.length === 0) return;

			const rejected = allFiles.filter((file) => !matchesAccept(file, accept));
			const files = allFiles.filter((file) => matchesAccept(file, accept));
			if (rejected.length > 0) {
				const err = new Error(
					rejected.length === 1
						? `"${rejected[0]!.name}" is not an accepted file type (${accept}).`
						: `${rejected.length} files were skipped because they do not match ${accept}.`,
				);
				setError(err.message);
				onError?.(err);
			}
			if (files.length === 0) return;

			const items: UploadItem[] = files.map((file, idx) => ({
				id: `${Date.now()}-${idx}-${file.name}`,
				filename: file.name,
				size: file.size,
				progress: 0,
				status: 'queued',
			}));
			const controllers = items.map((item) => {
				const controller = new AbortController();
				controllersRef.current.set(item.id, controller);
				return controller;
			});
			setUploads((prev) => [...items, ...prev]);

			const uploadedIds: string[] = [];
			for (let idx = 0; idx < files.length; idx += 1) {
				const file = files[idx];
				const item = items[idx];
				const controller = controllers[idx];
				if (!file || !item || !controller) continue;
				if (controller.signal.aborted) {
					controllersRef.current.delete(item.id);
					continue;
				}
				setUploads((prev) =>
					prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 0 } : u)),
				);
				try {
					const payload = await transport.uploadObject({
						databaseId,
						bucketKey: activeBucket.key,
						isPublic: activeBucket.visibility === 'public',
						file,
						signal: controller.signal,
						onProgress: (progress) => {
							setUploads((prev) =>
								prev.map((u) =>
									u.id === item.id ? { ...u, status: 'uploading', progress: progress.percentage } : u,
								),
							);
						},
					});
					uploadedIds.push(payload.file.id);
					setUploads((prev) =>
						prev.map((u) => (u.id === item.id ? { ...u, status: 'done', progress: 100 } : u)),
					);
				} catch (err) {
					if (isAbortError(err) || controller.signal.aborted) {
						setUploads((prev) => prev.filter((u) => u.id !== item.id));
					} else {
						const wrapped = toError(err);
						setUploads((prev) =>
							prev.map((u) =>
								u.id === item.id ? { ...u, status: 'error', error: wrapped.message } : u,
							),
						);
						onError?.(wrapped);
					}
				} finally {
					controllersRef.current.delete(item.id);
				}
			}

			if (uploadedIds.length > 0) {
				setRefreshToken((n) => n + 1);
				setSelectedIds((prev) => (multiple ? Array.from(new Set([...prev, ...uploadedIds])) : [uploadedIds[uploadedIds.length - 1]!]));
			}
		},
		[accept, activeBucket, databaseId, multiple, onError, transport],
	);

	const handleSelectBucket = React.useCallback((bucketId: string) => {
		setSelectedBucketId(bucketId);
		setSelectedIds([]);
	}, []);

	const handleConfirm = React.useCallback(
		(chosen: StorageObject[]) => {
			onSelect(chosen);
			if (!keepSelectionOnConfirm) {
				setSelectedIds([]);
				onOpenChange?.(false);
			}
		},
		[onSelect, onOpenChange, keepSelectionOnConfirm],
	);

	return (
		<FilePicker
			buckets={buckets}
			selectedBucketId={selectedBucketId}
			onSelectBucket={handleSelectBucket}
			objects={objects}
			selectedIds={selectedIds}
			onSelectionChange={setSelectedIds}
			onObjectDragStart={onObjectDragStart}
			sort={sort}
			onSortChange={setSort}
			query={query}
			onQueryChange={setQuery}
			multiple={multiple}
			accept={accept}
			onUploadFiles={activeBucket ? handleUploadFiles : undefined}
			uploads={uploads}
			onCancelUpload={handleCancelUpload}
			onDismissUpload={(id) => setUploads((prev) => prev.filter((item) => item.id !== id))}
			onConfirm={handleConfirm}
			onCancel={onCancel}
			isLoading={loadingBuckets || loadingObjects}
			busyBucketId={loadingObjects ? selectedBucketId : null}
			error={error}
			open={open}
			onOpenChange={onOpenChange}
			inline={inline}
			title={title}
			description={description}
			confirmLabel={confirmLabel}
			className={className}
		/>
	);
}
