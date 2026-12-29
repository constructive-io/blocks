'use client';

import {
	isAbortError,
	type StorageObjectSummary,
	type StorageTransport,
} from '@constructive-io/data';
import { pageContext } from '@constructive-io/data/page-context';
import { FilmIcon, FolderOpenIcon, Grid2x2Icon, Grid3x3Icon, LayoutDashboardIcon, LayoutGridIcon, Link2Icon, ListIcon, SearchIcon, UploadIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '../dialog';
import { Input } from '../input';
import { BucketRail } from './bucket-rail';
import type { ExternalLink } from './external-link';
import { ExternalLinkForm } from './external-link-form';
import { ObjectGrid, type FilePickerGridVariant, type ResolveObjectUrl } from './object-grid';
import { ObjectInspector } from './object-inspector';
import { ObjectTable } from './object-table';
import { ObjectSortMenu } from './object-toolbar';
import type { ObjectSort, StorageBucket, StorageObject, UploadItem } from './types';
import { UploadDropzone } from './upload-dropzone';
import { bucketDisplayName, matchesTypeFilter, type FileTypeFilter } from './utils';

export type FilePickerView = 'grid' | 'list';

const TYPE_FILTERS: { value: FileTypeFilter; label: string }[] = [
	{ value: 'image', label: 'Images' },
	{ value: 'vector', label: 'Vector' },
	{ value: 'document', label: 'Documents' },
	{ value: 'video', label: 'Video' },
];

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
	onObjectDragStart?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	/**
	 * Offers "Use external link": a Vimeo, YouTube or direct file URL used instead of a stored file.
	 * Return false to refuse the link.
	 */
	onSelectLink?: (link: ExternalLink) => boolean | void;
	/** Open a host-owned link editor instead of the inline link form. */
	onOpenExternalLink?: () => void;
	/** Open a host-owned link editor pre-focused on video links (Vimeo, Vimeo Pro, YouTube, direct video URLs). */
	onOpenVideoLink?: () => void;
	/** Preview URL for an image or video object that carries no `downloadUrl`. */
	resolveObjectUrl?: ResolveObjectUrl;
	/** The view the picker opens in. Default: `list`. */
	defaultView?: FilePickerView;
	/** Controlled grid layout variant when in grid view. */
	gridVariant?: FilePickerGridVariant;
	/** Initial grid layout variant when uncontrolled. Default: `'captioned'`. */
	defaultGridVariant?: FilePickerGridVariant;
	/** Called when the user switches grid layout variant. */
	onGridVariantChange?: (variant: FilePickerGridVariant) => void;
	/** Show the compact grid variant toggle (Overlay / Captioned / Masonry) in grid view. Default: `true`. */
	showGridVariantToggle?: boolean;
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
	onSelectLink,
	onOpenExternalLink,
	onOpenVideoLink,
	resolveObjectUrl,
	defaultView = 'list',
	gridVariant,
	defaultGridVariant = 'captioned',
	onGridVariantChange,
	showGridVariantToggle = true,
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
	const [panel, setPanel] = React.useState<'upload' | 'link' | 'video-link' | null>(null);
	const [view, setView] = React.useState<FilePickerView>(defaultView);
	const [internalGridVariant, setInternalGridVariant] = React.useState<FilePickerGridVariant>(defaultGridVariant);
	const activeGridVariant = gridVariant ?? internalGridVariant;
	const setGridVariant = React.useCallback(
		(next: FilePickerGridVariant) => {
			if (gridVariant === undefined) setInternalGridVariant(next);
			onGridVariantChange?.(next);
		},
		[gridVariant, onGridVariantChange],
	);
	const [types, setTypes] = React.useState<FileTypeFilter[]>([]);

	const activeBucket = React.useMemo(
		() => buckets.find((bucket) => bucket.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	const selectedObjects = React.useMemo(() => {
		const idSet = new Set(selectedIds);
		return objects.filter((obj) => idSet.has(obj.id));
	}, [objects, selectedIds]);

	const visibleObjects = React.useMemo(
		() => (types.length === 0 ? objects : objects.filter((obj) => types.some((type) => matchesTypeFilter(obj.mimeType, type)))),
		[objects, types],
	);
	const inspected = selectedObjects.find((obj) => obj.id === selectedIds[selectedIds.length - 1]) ?? selectedObjects[0] ?? null;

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

	const emptyLabel = activeBucket
		? query.trim() || types.length > 0
			? 'No files match this filter.'
			: 'This bucket has no files yet. Upload a new file above.'
		: 'Select a bucket to browse files.';

	const cancel = inline
		? onCancel
		: () => {
				onCancel?.();
				onOpenChange?.(false);
			};

	const body = (
		<div
			{...pageContext.view({
				view: 'storage/files',
				label: activeBucket ? bucketDisplayName(activeBucket) : title,
				...(activeBucket ? { extra: { bucket: activeBucket.id } } : {}),
			})}
			className={cn('@container/picker flex min-h-0 flex-1 flex-col gap-3', className)}
			data-slot="file-picker"
		>
			{error ? (
				<div
					role="alert"
					className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
				>
					{error}
				</div>
			) : null}

			{/* Stacked, the whole box scrolls and the details stay pinned at the bottom. */}
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl border border-border bg-card @min-[38rem]/picker:min-h-[340px] @min-[38rem]/picker:flex-row @min-[38rem]/picker:overflow-hidden">
				<aside className="w-full shrink-0 border-b border-border bg-muted/20 p-2 @min-[38rem]/picker:w-40 @min-[38rem]/picker:border-r @min-[38rem]/picker:border-b-0 @4xl/picker:w-48">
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

				<div className="flex min-w-0 flex-none flex-col @min-[38rem]/picker:min-h-0 @min-[38rem]/picker:flex-1">
					<div className="flex flex-col gap-2 border-b border-border px-3 py-2">
						<div className="flex flex-wrap items-center gap-2">
							<div className="relative min-w-[140px] flex-1">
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
							<ObjectSortMenu sort={sort} onSortChange={onSortChange} />
							{view === 'grid' && showGridVariantToggle ? (
								<div className="flex items-center gap-0.5 rounded-md border border-border p-0.5" role="group" aria-label="Grid layout">
									{([
										['overlay', 'Overlay grid', Grid2x2Icon],
										['captioned', 'Captioned grid', Grid3x3Icon],
										['masonry', 'Masonry grid', LayoutDashboardIcon],
									] as const).map(([value, label, Icon]) => (
										<Button
											key={value}
											type="button"
											size="icon-xs"
											variant={activeGridVariant === value ? 'secondary' : 'ghost'}
											aria-label={label}
											title={label}
											aria-pressed={activeGridVariant === value}
											onClick={() => setGridVariant(value)}
										>
											<Icon aria-hidden="true" className="size-3.5" />
										</Button>
									))}
								</div>
							) : null}
							<div className="flex items-center gap-0.5 rounded-md border border-border p-0.5" role="group" aria-label="View">
								{([['grid', 'Grid view', LayoutGridIcon], ['list', 'List view', ListIcon]] as const).map(([value, label, Icon]) => (
									<Button
										key={value}
										type="button"
										size="icon-xs"
										variant={view === value ? 'secondary' : 'ghost'}
										aria-label={label}
										title={label}
										aria-pressed={view === value}
										onClick={() => setView(value)}
									>
										<Icon aria-hidden="true" className="size-3.5" />
									</Button>
								))}
							</div>
						</div>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap gap-1" role="group" aria-label="File types">
								{TYPE_FILTERS.map(({ value, label }) => {
									const on = types.includes(value);
									return (
										<Button
											key={value}
											type="button"
											size="xs"
											variant={on ? 'secondary' : 'ghost'}
											aria-pressed={on}
											className={cn('rounded-full border border-border px-2.5 text-xs', on && 'border-foreground/30')}
											onClick={() => setTypes((prev) => (on ? prev.filter((item) => item !== value) : [...prev, value]))}
										>
											{label}
										</Button>
									);
								})}
							</div>
							<div className="flex flex-wrap gap-1.5">
								{onUploadFiles && activeBucket ? (
									<Button
										type="button"
										size="sm"
										variant={panel === 'upload' ? 'secondary' : 'outline'}
										onClick={() => setPanel((prev) => (prev === 'upload' ? null : 'upload'))}
										className="h-8 gap-1.5 text-xs"
									>
										<UploadIcon className="size-3.5" aria-hidden="true" />
										{panel === 'upload' ? 'Hide upload' : 'Upload new'}
									</Button>
								) : null}
								{onSelectLink || onOpenExternalLink ? (
									<Button
										type="button"
										size="sm"
										variant={panel === 'link' ? 'secondary' : 'outline'}
										aria-expanded={onOpenExternalLink ? undefined : panel === 'link'}
										onClick={onOpenExternalLink ?? (() => setPanel((prev) => (prev === 'link' ? null : 'link')))}
										className="h-8 gap-1.5 text-xs"
									>
										<Link2Icon className="size-3.5" aria-hidden="true" />
										Use external link
									</Button>
								) : null}
								{onSelectLink || onOpenVideoLink || onOpenExternalLink ? (
									<Button
										type="button"
										size="sm"
										variant={panel === 'video-link' ? 'secondary' : 'outline'}
										aria-expanded={onOpenVideoLink || (!onSelectLink && onOpenExternalLink) ? undefined : panel === 'video-link'}
										onClick={
											onOpenVideoLink
											?? (!onSelectLink && onOpenExternalLink ? onOpenExternalLink : () => setPanel((prev) => (prev === 'video-link' ? null : 'video-link')))
										}
										className="h-8 gap-1.5 text-xs"
									>
										<FilmIcon className="size-3.5" aria-hidden="true" />
										Add video link
									</Button>
								) : null}
							</div>
						</div>
					</div>

					{panel === 'upload' && onUploadFiles && activeBucket ? (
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
					{panel === 'link' && onSelectLink && !onOpenExternalLink ? (
						<div className="border-b border-border bg-muted/20 p-3">
							<ExternalLinkForm onSubmit={onSelectLink} />
						</div>
					) : null}
					{panel === 'video-link' && onSelectLink && !onOpenVideoLink ? (
						<div className="border-b border-border bg-muted/20 p-3">
							<ExternalLinkForm mode="video" onSubmit={onSelectLink} />
						</div>
					) : null}

					<div className="min-h-0 flex-1 overflow-auto p-2">
						{view === 'grid' ? (
							<ObjectGrid
								objects={visibleObjects}
								selectedIds={selectedIds}
								onToggle={handleOpenObject}
								onObjectDragStart={onObjectDragStart}
								resolveUrl={resolveObjectUrl}
								variant={activeGridVariant}
								isLoading={isLoading}
								emptyLabel={emptyLabel}
							/>
						) : (
							<ObjectTable
								objects={visibleObjects}
								selectedIds={selectedIds}
								onSelectionChange={handleSelectionChange}
								onObjectDragStart={onObjectDragStart}
								sort={sort}
								onSortChange={onSortChange}
								onOpenObject={handleOpenObject}
								isLoading={isLoading}
								emptyLabel={emptyLabel}
							/>
						)}
					</div>
				</div>

				<section
					aria-label="File details"
					className="sticky bottom-0 z-10 flex shrink-0 flex-col border-t border-border bg-card @min-[38rem]/picker:static @min-[38rem]/picker:w-52 @min-[38rem]/picker:border-t-0 @min-[38rem]/picker:border-l @min-[38rem]/picker:bg-muted/20 @4xl/picker:w-64"
				>
					<div className={cn('max-h-28 min-h-0 flex-1 overflow-auto p-3 @min-[38rem]/picker:max-h-none', !inspected && 'hidden @min-[38rem]/picker:block')}>
						{inspected ? (
							<ObjectInspector object={inspected} resolveUrl={resolveObjectUrl} />
						) : (
							<p className="py-10 text-center text-xs text-muted-foreground">Select a file to see its details.</p>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-2 border-t border-border p-3 @min-[38rem]/picker:flex-col @min-[38rem]/picker:items-stretch">
						<span className="mr-auto text-xs text-muted-foreground @min-[38rem]/picker:mr-0">
							{selectedObjects.length === 0
								? multiple
									? 'Select one or more files'
									: 'Select a file'
								: `${selectedObjects.length} ${selectedObjects.length === 1 ? 'file' : 'files'} selected`}
						</span>
						<Button
							type="button"
							size="sm"
							className="border-foreground bg-foreground text-background hover:border-foreground/90 hover:bg-foreground/90 disabled:border-border disabled:bg-muted disabled:text-muted-foreground"
							disabled={selectedObjects.length === 0}
							onClick={handleConfirm}
						>
							{resolvedConfirmLabel}
						</Button>
						{cancel ? (
							<Button type="button" size="sm" variant="outline" onClick={cancel}>
								Cancel
							</Button>
						) : null}
					</div>
				</section>
			</div>
		</div>
	);

	if (inline) return body;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex max-h-[85vh] flex-col gap-3 overflow-y-auto sm:max-w-5xl">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{body}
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
	/** Offers "Use external link"; the dialog closes on use unless `keepSelectionOnConfirm`. */
	onSelectLink?: FilePickerProps['onSelectLink'];
	onOpenExternalLink?: FilePickerProps['onOpenExternalLink'];
	onOpenVideoLink?: FilePickerProps['onOpenVideoLink'];
	defaultView?: FilePickerView;
	gridVariant?: FilePickerGridVariant;
	defaultGridVariant?: FilePickerGridVariant;
	onGridVariantChange?: (variant: FilePickerGridVariant) => void;
	showGridVariantToggle?: boolean;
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
	onSelectLink,
	onOpenExternalLink,
	onOpenVideoLink,
	defaultView,
	gridVariant,
	defaultGridVariant,
	onGridVariantChange,
	showGridVariantToggle,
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

	const resolveObjectUrl = React.useMemo(() => {
		const cache = new Map<string, Promise<string | null>>();
		return (object: StorageObject) => {
			let url = cache.get(object.id);
			if (!url) {
				url = Promise.resolve(transport.getDownloadUrl(object.id));
				cache.set(object.id, url);
				// Only a real URL is kept: an unconfirmed upload has none yet.
				const forget = () => cache.delete(object.id);
				url.then((value) => value || forget(), forget);
			}
			return url;
		};
	}, [transport]);

	const handleSelectLink = React.useCallback(
		(link: ExternalLink) => {
			if (onSelectLink?.(link) === false) return;
			if (!keepSelectionOnConfirm) onOpenChange?.(false);
		},
		[onSelectLink, onOpenChange, keepSelectionOnConfirm],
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
			onSelectLink={onSelectLink ? handleSelectLink : undefined}
			onOpenExternalLink={onOpenExternalLink}
			onOpenVideoLink={onOpenVideoLink}
			resolveObjectUrl={resolveObjectUrl}
			defaultView={defaultView}
			gridVariant={gridVariant}
			defaultGridVariant={defaultGridVariant}
			onGridVariantChange={onGridVariantChange}
			showGridVariantToggle={showGridVariantToggle}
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
