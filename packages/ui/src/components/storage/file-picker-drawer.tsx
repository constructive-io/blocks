'use client';

import {
	isAbortError,
	type StorageObjectSummary,
	type StorageTransport,
} from '@constructive-io/data';
import {
	CheckIcon,
	ChevronsRightIcon,
	DownloadIcon,
	FilmIcon,
	FolderOpenIcon,
	ImageIcon,
	LayoutGridIcon,
	ListIcon,
	Loader2Icon,
	PlayIcon,
	SearchIcon,
	Trash2Icon,
	UploadIcon,
	XIcon,
} from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { focusRingClass } from '../workspace-kit/primitives';
import { externalPosterUrl, parseExternalLink, type ExternalLink } from './external-link';
import { ExternalLinkForm } from './external-link-form';
import { FileTypeIcon } from './file-type-icon';
import type { FilePickerView } from './file-picker';
import { useObjectUrl, type ResolveObjectUrl } from './object-grid';
import { ObjectSortMenu } from './object-toolbar';
import type { ObjectSort, StorageBucket, StorageObject, UploadItem } from './types';
import {
	bucketDisplayName,
	fileCategory,
	formatCount,
	formatDate,
	humanizeBytes,
	matchesTypeFilter,
	objectDisplayName,
	shortMimeLabel,
	type FileTypeFilter,
} from './utils';

const DRAWER_TYPE_FILTERS: { value: FileTypeFilter; label: string }[] = [
	{ value: 'video', label: 'videos' },
	{ value: 'document', label: 'documents' },
	{ value: 'image', label: 'images' },
	{ value: 'vector', label: 'vectors' },
];

const ALL_TYPE_FILTERS: FileTypeFilter[] = DRAWER_TYPE_FILTERS.map((item) => item.value);

const TRANSPARENT_IMAGE_TYPES = new Set([
	'image/png',
	'image/svg+xml',
	'image/webp',
	'image/gif',
	'image/avif',
]);

const CHECKERBOARD_CLASS =
	'bg-[repeating-conic-gradient(hsl(0_0%_93%)_0%_25%,hsl(0_0%_98%)_0%_50%)] dark:bg-[repeating-conic-gradient(hsl(0_0%_16%)_0%_25%,hsl(0_0%_12%)_0%_50%)] [background-size:14px_14px]';

const UPLOAD_HATCH_CLASS =
	'bg-[repeating-linear-gradient(-45deg,transparent,transparent_6px,color-mix(in_oklab,var(--foreground)_4%,transparent)_6px,color-mix(in_oklab,var(--foreground)_4%,transparent)_7px)]';

const MONO_CHECKBOX_CLASS =
	'[&_[data-slot=checkbox-indicator]]:data-checked:bg-foreground [&_[data-slot=checkbox-indicator]]:text-background';

const MONO_PRIMARY_BUTTON_CLASS =
	'border-foreground bg-foreground text-background shadow-none hover:bg-foreground/90 data-disabled:hover:bg-foreground';

export interface FilePickerDrawerProps {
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
	 * Offers adding an external video/file link (Vimeo, YouTube or direct URL).
	 * Return false to refuse the link.
	 */
	onSelectLink?: (link: ExternalLink) => boolean | void;
	/** Open a host-owned stacked External Link card instead of the inline link form. */
	onOpenExternalLink?: () => void;
	/** Preview URL for an image or video object that carries no `downloadUrl`. */
	resolveObjectUrl?: ResolveObjectUrl;
	/** The view the drawer opens in. Default: `grid`. */
	defaultView?: FilePickerView;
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
	/** Download currently selected objects (top header action). */
	onDownload?: (objects: StorageObject[]) => void;
	/** Delete currently selected objects (top header action). */
	onDelete?: (objects: StorageObject[]) => void;
	/** Confirm the selected objects. */
	onConfirm?: (objects: StorageObject[]) => void;
	/** Collapse / close the drawer (top header chevron). */
	onClose?: () => void;
	/** Alias for `onClose` to match `FilePickerProps`. */
	onCancel?: () => void;
	/** Loading state for buckets or objects. */
	isLoading?: boolean;
	/** Bucket id currently fetching objects. */
	busyBucketId?: string | null;
	/** Error banner shown inside the drawer. */
	error?: string | null;
	/** Header title. Default: `File Picker`. */
	title?: string;
	/** Header subtitle. Default: `Select, upload, or drag media assets`. */
	description?: string;
	/** Custom icon rendered inside the standardized 40px rounded-xl header icon tile. */
	icon?: React.ReactNode;
	confirmLabel?: string;
	className?: string;
}

function isTransparentAsset(mimeType: string | null | undefined): boolean {
	return TRANSPARENT_IMAGE_TYPES.has(mimeType?.toLowerCase() ?? '');
}

function DrawerMediaThumb({
	object,
	resolveUrl,
	compact = false,
	onDimensions,
	className,
}: {
	object: StorageObject;
	resolveUrl?: ResolveObjectUrl;
	compact?: boolean;
	onDimensions?: (width: number, height: number) => void;
	className?: string;
}) {
	const url = useObjectUrl(object, resolveUrl);
	const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
	const link = url ? parseExternalLink(url) : null;
	const hosted = link && link.provider !== 'external' ? link : null;
	const category = hosted ? 'video' : fileCategory(object.mimeType);
	const source = url && url !== failedUrl ? url : null;
	const transparent = isTransparentAsset(object.mimeType);
	const isVideo = category === 'video';
	const fail = () => setFailedUrl(url ?? null);

	let media: React.ReactNode = null;
	if (hosted) {
		const poster = externalPosterUrl(hosted);
		media = poster ? <img src={poster} alt="" loading="lazy" className="size-full object-cover" /> : null;
	} else if (category === 'image' && source) {
		media = (
			<img
				src={source}
				alt=""
				loading="lazy"
				decoding="async"
				onError={fail}
				onLoad={(event) => onDimensions?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
				className={cn(
					'size-full',
					transparent ? (compact ? 'object-contain p-0.5' : 'object-contain p-2.5') : 'object-cover',
				)}
			/>
		);
	} else if (isVideo && source) {
		media = (
			<video
				src={source}
				muted
				playsInline
				preload="metadata"
				onError={fail}
				onLoadedMetadata={(event) => onDimensions?.(event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
				className="size-full object-cover"
			/>
		);
	}

	return (
		<div
			data-slot="drawer-media-thumb"
			data-checkerboard={transparent ? 'true' : undefined}
			className={cn(
				'relative flex items-center justify-center overflow-hidden',
				transparent ? CHECKERBOARD_CLASS : 'bg-muted/50',
				className,
			)}
		>
			{media ??
				(isVideo ? null : (
					<FileTypeIcon
						mimeType={hosted ? 'video/mp4' : object.mimeType}
						className={cn('opacity-70', compact ? 'size-4' : 'size-7')}
					/>
				))}
			{isVideo ? (
				<span
					data-slot="drawer-video-play"
					className="pointer-events-none absolute inset-0 flex items-center justify-center"
				>
					<span
						className={cn(
							'flex items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/25',
							compact ? 'size-5' : 'size-9',
						)}
					>
						<PlayIcon className={cn('translate-x-px fill-current', compact ? 'size-2.5' : 'size-4')} aria-hidden="true" />
					</span>
				</span>
			) : null}
		</div>
	);
}

function DrawerGridTile({
	object,
	selected,
	onToggle,
	onObjectDragStart,
	resolveUrl,
	onDimensions,
}: {
	object: StorageObject;
	selected: boolean;
	onToggle: (object: StorageObject) => void;
	onObjectDragStart?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	resolveUrl?: ResolveObjectUrl;
	onDimensions?: (id: string, width: number, height: number) => void;
}) {
	const name = objectDisplayName(object);
	return (
		<li className="bg-card">
			<button
				type="button"
				aria-label={`Select ${name}`}
				aria-pressed={selected}
				draggable={onObjectDragStart ? true : undefined}
				onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
				onClick={() => onToggle(object)}
				className={cn(
					'group relative flex h-full w-full cursor-pointer flex-col overflow-hidden bg-card text-center transition-colors hover:bg-muted/40',
					selected && 'bg-muted/50 ring-2 ring-inset ring-foreground',
					focusRingClass,
				)}
			>
				<div className="w-full px-3 pt-3 pb-1.5">
					<DrawerMediaThumb
						object={object}
						resolveUrl={resolveUrl}
						onDimensions={
							onDimensions
								? (width, height) => {
										if (width && height) onDimensions(object.id, width, height);
									}
								: undefined
						}
						className="aspect-[4/3] w-full rounded-[2px]"
					/>
				</div>
				<span
					className={cn(
						'w-full truncate px-2.5 pb-2.5 text-[11px] leading-snug text-muted-foreground transition-colors group-hover:text-foreground',
						selected && 'font-medium text-foreground',
					)}
					title={name}
				>
					{name}
				</span>
				{selected ? (
					<span className="absolute top-2 right-2 flex size-4.5 items-center justify-center rounded-full bg-foreground text-background shadow-xs">
						<CheckIcon className="size-3" aria-hidden="true" />
					</span>
				) : null}
			</button>
		</li>
	);
}

/**
 * `FilePickerDrawer` — Brandcast-inspired minimal-outline media asset drawer
 * built on theme tokens for both light and dark modes.
 *
 * Features a top header bar with view toggles (grid/list), download, delete,
 * and close chevron; a hairline-divided left rail with a circular upload
 * dropzone, quick actions (`Add photos`, `Add videos`), monochrome type filter
 * checkboxes with live counts, bucket switcher, and compact `METADATA` section;
 * and an uninterrupted multi-column media grid with subtle checkerboard behind
 * transparent assets.
 */
export function FilePickerDrawer({
	buckets,
	selectedBucketId,
	onSelectBucket,
	objects,
	selectedIds,
	onSelectionChange,
	onObjectDragStart,
	onSelectLink,
	onOpenExternalLink,
	resolveObjectUrl,
	defaultView = 'grid',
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
	onDownload,
	onDelete,
	onConfirm,
	onClose,
	onCancel,
	isLoading = false,
	busyBucketId,
	error,
	title = 'File Picker',
	description = 'Select, upload, or drag media assets',
	icon,
	confirmLabel,
	className,
}: FilePickerDrawerProps) {
	const [view, setView] = React.useState<FilePickerView>(defaultView);
	const [enabledTypes, setEnabledTypes] = React.useState<FileTypeFilter[]>(ALL_TYPE_FILTERS);
	const [showLinkForm, setShowLinkForm] = React.useState(false);
	const [isDragging, setIsDragging] = React.useState(false);
	const [dimensionsById, setDimensionsById] = React.useState<Record<string, string>>({});

	const mainInputRef = React.useRef<HTMLInputElement>(null);
	const photosInputRef = React.useRef<HTMLInputElement>(null);
	const videosInputRef = React.useRef<HTMLInputElement>(null);
	const dragDepthRef = React.useRef(0);

	const activeBucket = React.useMemo(
		() => buckets.find((bucket) => bucket.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	const selectedObjects = React.useMemo(() => {
		const idSet = new Set(selectedIds);
		return objects.filter((obj) => idSet.has(obj.id));
	}, [objects, selectedIds]);

	const typeCounts = React.useMemo(() => {
		const counts: Record<FileTypeFilter, number> = {
			video: 0,
			document: 0,
			image: 0,
			vector: 0,
		};
		for (const obj of objects) {
			for (const filter of ALL_TYPE_FILTERS) {
				if (matchesTypeFilter(obj.mimeType, filter)) {
					counts[filter] += 1;
				}
			}
		}
		return counts;
	}, [objects]);

	const allTypesEnabled = enabledTypes.length === ALL_TYPE_FILTERS.length;

	const visibleObjects = React.useMemo(() => {
		if (allTypesEnabled) return objects;
		if (enabledTypes.length === 0) return [];
		return objects.filter((obj) => enabledTypes.some((type) => matchesTypeFilter(obj.mimeType, type)));
	}, [allTypesEnabled, enabledTypes, objects]);

	const visibleSelectedObjects = React.useMemo(() => {
		const idSet = new Set(selectedIds);
		return visibleObjects.filter((obj) => idSet.has(obj.id));
	}, [selectedIds, visibleObjects]);

	const inspected =
		visibleSelectedObjects.find((obj) => obj.id === selectedIds[selectedIds.length - 1]) ??
		visibleSelectedObjects[0] ??
		null;

	const handleToggleObject = React.useCallback(
		(object: StorageObject) => {
			if (multiple) {
				const exists = selectedIds.includes(object.id);
				onSelectionChange(exists ? selectedIds.filter((id) => id !== object.id) : [...selectedIds, object.id]);
			} else {
				const exists = selectedIds.length === 1 && selectedIds[0] === object.id;
				onSelectionChange(exists ? [] : [object.id]);
			}
		},
		[multiple, onSelectionChange, selectedIds],
	);

	const handleToggleType = React.useCallback((filter: FileTypeFilter, checked: boolean) => {
		setEnabledTypes((prev) => {
			if (checked) return prev.includes(filter) ? prev : [...prev, filter];
			return prev.filter((item) => item !== filter);
		});
	}, []);

	const handleFileInput = React.useCallback(
		(event: React.ChangeEvent<HTMLInputElement>) => {
			const files = event.target.files;
			if (files && files.length > 0 && onUploadFiles) {
				onUploadFiles(files);
			}
			event.target.value = '';
		},
		[onUploadFiles],
	);

	const handleDragEnter = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket) return;
			event.preventDefault();
			dragDepthRef.current += 1;
			setIsDragging(true);
		},
		[activeBucket, onUploadFiles],
	);

	const handleDragOver = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = 'copy';
		},
		[activeBucket, onUploadFiles],
	);

	const handleDragLeave = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket) return;
			event.preventDefault();
			dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
			if (dragDepthRef.current === 0) setIsDragging(false);
		},
		[activeBucket, onUploadFiles],
	);

	const handleDrop = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket) return;
			event.preventDefault();
			dragDepthRef.current = 0;
			setIsDragging(false);
			const files = event.dataTransfer.files;
			if (files && files.length > 0) onUploadFiles(files);
		},
		[activeBucket, onUploadFiles],
	);

	const handleDimensions = React.useCallback((id: string, width: number, height: number) => {
		setDimensionsById((prev) => {
			const label = `${width} × ${height}`;
			if (prev[id] === label) return prev;
			return { ...prev, [id]: label };
		});
	}, []);

	const handleAddVideos = React.useCallback(() => {
		if (onOpenExternalLink) {
			onOpenExternalLink();
		} else if (onSelectLink) {
			setShowLinkForm((prev) => !prev);
		} else if (onUploadFiles && activeBucket) {
			videosInputRef.current?.click();
		}
	}, [activeBucket, onOpenExternalLink, onSelectLink, onUploadFiles]);

	const closeHandler = onClose ?? onCancel;

	const resolvedConfirmLabel =
		confirmLabel ??
		(selectedObjects.length > 1
			? `Select ${selectedObjects.length} files`
			: selectedObjects.length === 1
				? 'Select file'
				: 'Select');

	const emptyLabel = activeBucket
		? query.trim() || !allTypesEnabled
			? 'No files match this filter.'
			: 'This bucket has no files yet. Drop files in the upload circle.'
		: 'Select a bucket to browse files.';

	const inspectedFacts = React.useMemo(() => {
		if (!inspected) return [];
		return [
			['Type', shortMimeLabel(inspected.mimeType)],
			['Size', inspected.sizeLabel ?? humanizeBytes(inspected.size)],
			['Dimensions', dimensionsById[inspected.id] ?? null],
			['Added', formatDate(inspected.createdAt)],
		].filter((fact): fact is [string, string] => Boolean(fact[1]));
	}, [dimensionsById, inspected]);

	const canUpload = Boolean(onUploadFiles && activeBucket);
	const canAddVideos = Boolean(onOpenExternalLink || onSelectLink || canUpload);

	return (
		<div
			data-slot="file-picker-drawer"
			className={cn(
				'@container/drawer flex h-full min-h-0 flex-col overflow-hidden bg-card text-card-foreground',
				className,
			)}
		>
			{/* Top Header Bar */}
			<header
				data-slot="file-picker-drawer-header"
				className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3"
			>
				<div className="flex min-w-0 items-center gap-3">
					<div
						data-slot="file-picker-drawer-icon"
						className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/50 text-foreground"
					>
						{icon ?? <FolderOpenIcon className="size-[18px]" aria-hidden="true" />}
					</div>
					<div className="min-w-0">
						<h2 className="truncate text-sm font-semibold leading-tight text-foreground">{title}</h2>
						{description ? (
							<p className="mt-0.5 truncate text-xs leading-tight text-muted-foreground">{description}</p>
						) : null}
					</div>
				</div>

				{/* Top-right Brandcast-style toolbar: download, grid/list view toggles, delete, collapse chevron */}
				<div className="flex shrink-0 items-center gap-1" role="toolbar" aria-label="File library actions">
					<button
						type="button"
						aria-label="Download selected"
						title="Download selected"
						disabled={visibleSelectedObjects.length === 0 || !onDownload}
						onClick={() => onDownload?.(visibleSelectedObjects)}
						className={cn(
							'flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-35',
							focusRingClass,
						)}
					>
						<DownloadIcon className="size-4" aria-hidden="true" />
					</button>

					<div className="flex items-center gap-0.5" role="group" aria-label="View mode">
						{(
							[
								['grid', 'Grid view', LayoutGridIcon],
								['list', 'List view', ListIcon],
							] as const
						).map(([mode, label, Icon]) => {
							const active = view === mode;
							return (
								<button
									key={mode}
									type="button"
									aria-label={label}
									title={label}
									aria-pressed={active}
									onClick={() => setView(mode)}
									className={cn(
										'flex size-8 cursor-pointer items-center justify-center rounded-md transition-colors',
										active
											? 'bg-foreground text-background hover:bg-foreground/90'
											: 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
										focusRingClass,
									)}
								>
									<Icon className="size-4" aria-hidden="true" />
								</button>
							);
						})}
					</div>

					<button
						type="button"
						aria-label="Delete selected"
						title="Delete selected"
						disabled={visibleSelectedObjects.length === 0 || !onDelete}
						onClick={() => onDelete?.(visibleSelectedObjects)}
						className={cn(
							'flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-35',
							focusRingClass,
						)}
					>
						<Trash2Icon className="size-4" aria-hidden="true" />
					</button>

					{closeHandler ? (
						<>
							<span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />
							<button
								type="button"
								aria-label="Close drawer"
								title="Close drawer"
								onClick={closeHandler}
								className={cn(
									'flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground',
									focusRingClass,
								)}
							>
								<ChevronsRightIcon className="size-4.5" aria-hidden="true" />
							</button>
						</>
					) : null}
				</div>
			</header>

			{/* Two-column body separated by a single clean hairline divider */}
			<div className="flex min-h-0 flex-1 flex-col overflow-y-auto @min-[42rem]/drawer:flex-row @min-[42rem]/drawer:overflow-hidden">
				{/* Left Control Rail */}
				<aside
					data-slot="file-picker-drawer-rail"
					className="flex w-full shrink-0 flex-col border-b border-border bg-card @min-[42rem]/drawer:w-[220px] @min-[42rem]/drawer:overflow-y-auto @min-[42rem]/drawer:border-r @min-[42rem]/drawer:border-b-0"
				>
					{/* Circular Drag-and-Drop Upload Zone */}
					<div
						data-slot="file-picker-drawer-upload"
						onDragEnter={handleDragEnter}
						onDragOver={handleDragOver}
						onDragLeave={handleDragLeave}
						onDrop={handleDrop}
						className={cn(
							'flex flex-col items-center justify-center border-b border-border px-4 py-4 transition-colors',
							UPLOAD_HATCH_CLASS,
							isDragging && 'bg-muted/70',
						)}
					>
						<button
							type="button"
							disabled={!canUpload}
							aria-label="Upload files"
							onClick={() => mainInputRef.current?.click()}
							className={cn(
								'flex size-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-full border border-foreground/25 bg-card/90 text-foreground transition-all hover:border-foreground/55 hover:bg-card disabled:cursor-not-allowed disabled:opacity-45',
								isDragging && 'scale-[1.03] border-foreground bg-card',
								focusRingClass,
							)}
						>
							<UploadIcon className="size-6 stroke-[1.5] text-foreground/85" aria-hidden="true" />
							<span className="text-[11px] font-medium text-muted-foreground">
								{isDragging ? 'Drop files' : 'Upload'}
							</span>
						</button>

						<input
							ref={mainInputRef}
							type="file"
							multiple={multiple}
							accept={accept}
							onChange={handleFileInput}
							className="sr-only"
							tabIndex={-1}
							aria-hidden="true"
						/>
						<input
							ref={photosInputRef}
							type="file"
							multiple={multiple}
							accept="image/*"
							onChange={handleFileInput}
							className="sr-only"
							tabIndex={-1}
							aria-hidden="true"
						/>
						<input
							ref={videosInputRef}
							type="file"
							multiple={multiple}
							accept="video/*"
							onChange={handleFileInput}
							className="sr-only"
							tabIndex={-1}
							aria-hidden="true"
						/>

						{uploads.length > 0 ? (
							<ul className="mt-3 flex w-full flex-col gap-1.5" aria-label="Uploads">
								{uploads.map((item) => (
									<li key={item.id} className="flex flex-col gap-1 bg-card/90 px-2 py-1.5 text-[11px]">
										<div className="flex items-center justify-between gap-1.5">
											<span className="truncate font-medium text-foreground" title={item.filename}>
												{item.filename}
											</span>
											{(item.status === 'uploading' || item.status === 'queued') && onCancelUpload ? (
												<button
													type="button"
													aria-label={`Cancel ${item.filename}`}
													onClick={() => onCancelUpload(item.id)}
													className="text-muted-foreground hover:text-foreground"
												>
													<XIcon className="size-3" aria-hidden="true" />
												</button>
											) : onDismissUpload ? (
												<button
													type="button"
													aria-label={`Dismiss ${item.filename}`}
													onClick={() => onDismissUpload(item.id)}
													className="text-muted-foreground hover:text-foreground"
												>
													<XIcon className="size-3" aria-hidden="true" />
												</button>
											) : null}
										</div>
										<div className="h-1 w-full overflow-hidden rounded-full bg-muted">
											<div
												className={cn(
													'h-full transition-[width]',
													item.status === 'error' ? 'bg-destructive' : 'bg-foreground',
												)}
												style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }}
											/>
										</div>
										{item.error ? <span className="text-[10px] text-destructive">{item.error}</span> : null}
									</li>
								))}
							</ul>
						) : null}
					</div>

					{/* Quick Actions: Add photos / Add videos */}
					<div className="divide-y divide-border border-b border-border">
						<button
							type="button"
							disabled={!canUpload}
							onClick={() => photosInputRef.current?.click()}
							className={cn(
								'group flex w-full cursor-pointer items-center text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-45',
								focusRingClass,
							)}
						>
							<span className="flex w-12 shrink-0 items-center justify-center border-r border-border/70 py-3 text-muted-foreground transition-colors group-hover:text-foreground">
								<ImageIcon className="size-4 stroke-[1.5]" aria-hidden="true" />
							</span>
							<span className="px-3.5 py-3 text-xs font-medium text-foreground/90 group-hover:text-foreground">
								Add photos
							</span>
						</button>

						<button
							type="button"
							disabled={!canAddVideos}
							aria-expanded={!onOpenExternalLink && onSelectLink ? showLinkForm : undefined}
							onClick={handleAddVideos}
							className={cn(
								'group flex w-full cursor-pointer items-center text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-45',
								showLinkForm && !onOpenExternalLink && 'bg-muted/60',
								focusRingClass,
							)}
						>
							<span className="flex w-12 shrink-0 items-center justify-center border-r border-border/70 py-3 text-muted-foreground transition-colors group-hover:text-foreground">
								<FilmIcon className="size-4 stroke-[1.5]" aria-hidden="true" />
							</span>
							<span className="px-3.5 py-3 text-xs font-medium text-foreground/90 group-hover:text-foreground">
								Add videos
							</span>
						</button>
					</div>

					{/* Type Filter Checkboxes with Live Counts */}
					<div className="border-b border-border px-4 py-3.5" role="group" aria-label="File types">
						<div className="flex flex-col gap-2">
							{DRAWER_TYPE_FILTERS.map(({ value, label }) => {
								const checked = enabledTypes.includes(value);
								const count = typeCounts[value];
								return (
									<label
										key={value}
										className="flex cursor-pointer items-center gap-2.5 text-xs text-foreground/90 select-none hover:text-foreground"
									>
										<Checkbox
											checked={checked}
											onCheckedChange={(next) => handleToggleType(value, Boolean(next))}
											className={MONO_CHECKBOX_CLASS}
											aria-label={`${label} (${count})`}
										/>
										<span className="flex-1">{label}</span>
										<span className="text-[11px] text-muted-foreground tabular-nums">({count})</span>
									</label>
								);
							})}
						</div>
					</div>

					{/* Bucket Switcher */}
					{buckets.length > 0 ? (
						<div className="border-b border-border px-4 py-3" role="group" aria-label="Buckets">
							<p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
								Bucket
							</p>
							<ul className="flex flex-col gap-0.5">
								{buckets.map((bucket) => {
									const active = bucket.id === selectedBucketId;
									const busy = busyBucketId === bucket.id;
									const name = bucketDisplayName(bucket);
									return (
										<li key={bucket.id}>
											<button
												type="button"
												aria-pressed={active}
												onClick={() => onSelectBucket(bucket.id)}
												className={cn(
													'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
													active
														? 'bg-muted font-medium text-foreground'
														: 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
													focusRingClass,
												)}
											>
												<span className="truncate">{name}</span>
												{busy ? (
													<Loader2Icon className="size-3 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
												) : bucket.objectCount != null ? (
													<span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
														{formatCount(bucket.objectCount)}
													</span>
												) : null}
											</button>
										</li>
									);
								})}
							</ul>
						</div>
					) : null}

					{/* Compact METADATA section */}
					<section aria-label="Metadata" className="flex flex-1 flex-col px-4 py-3.5">
						<p className="mb-2.5 text-center text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
							Metadata
						</p>
						{inspected ? (
							<div className="flex flex-col gap-2">
								<p className="text-xs font-medium break-all text-foreground" title={objectDisplayName(inspected)}>
									{objectDisplayName(inspected)}
								</p>
								<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
									{inspectedFacts.map(([term, value]) => (
										<React.Fragment key={term}>
											<dt className="shrink-0 text-muted-foreground">{term}</dt>
											<dd className="truncate text-right text-foreground/90 tabular-nums" suppressHydrationWarning>
												{value}
											</dd>
										</React.Fragment>
									))}
								</dl>
							</div>
						) : (
							<div className="flex flex-col items-center gap-2 py-3 text-muted-foreground/35" aria-label="No file selected">
								<div className="flex gap-2">
									<span className="h-px w-7 bg-current" />
									<span className="h-px w-7 bg-current" />
								</div>
								<div className="flex gap-2">
									<span className="h-px w-7 bg-current" />
									<span className="h-px w-7 bg-current" />
								</div>
								<span className="sr-only">Select a file to inspect metadata</span>
							</div>
						)}
					</section>

					{/* Confirm Bar */}
					{onConfirm ? (
						<div className="mt-auto flex flex-col gap-2 border-t border-border px-4 py-3">
							<Button
								type="button"
								size="sm"
								disabled={selectedObjects.length === 0}
								onClick={() => onConfirm(selectedObjects)}
								className={cn('w-full', MONO_PRIMARY_BUTTON_CLASS)}
							>
								{resolvedConfirmLabel}
							</Button>
						</div>
					) : null}
				</aside>

				{/* Right Wide Media Area */}
				<div
					data-slot="file-picker-drawer-media"
					className="@container/media flex min-w-0 flex-col @min-[42rem]/drawer:min-h-0 @min-[42rem]/drawer:flex-1"
				>
					{/* Minimal hairline search + sort strip */}
					<div className="flex shrink-0 items-center gap-2 border-b border-border px-3.5 py-2">
						<SearchIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
						<input
							type="search"
							value={query}
							onChange={(event) => onQueryChange(event.target.value)}
							placeholder={activeBucket ? `Filter ${bucketDisplayName(activeBucket)}…` : 'Filter files…'}
							aria-label="Filter storage files"
							className="h-7 min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
						/>
						<ObjectSortMenu sort={sort} onSortChange={onSortChange} />
					</div>

					{error ? (
						<div
							role="alert"
							className="border-b border-destructive/30 bg-destructive/5 px-4 py-2 text-xs text-destructive"
						>
							{error}
						</div>
					) : null}

					{showLinkForm && onSelectLink && !onOpenExternalLink ? (
						<div className="border-b border-border bg-muted/20 px-4 py-3 [&_button[data-slot=button]]:border-foreground [&_button[data-slot=button]]:bg-foreground [&_button[data-slot=button]]:text-background [&_button[data-slot=button]]:shadow-none">
							<ExternalLinkForm
								onSubmit={(link) => {
									if (onSelectLink(link) !== false) setShowLinkForm(false);
								}}
							/>
						</div>
					) : null}

					<div className="@min-[42rem]/drawer:min-h-0 @min-[42rem]/drawer:flex-1 @min-[42rem]/drawer:overflow-auto">
						{isLoading ? (
							<div
								aria-busy="true"
								aria-label="Loading files"
								className="grid grid-cols-2 gap-px bg-border/60 motion-safe:animate-pulse @sm/media:grid-cols-3 @lg/media:grid-cols-4 @2xl/media:grid-cols-5"
							>
								{Array.from({ length: 12 }, (_, index) => (
									<div key={index} className="bg-card p-3">
										<div className="aspect-[4/3] w-full bg-muted" />
										<div className="mx-auto mt-2 h-2.5 w-2/3 rounded bg-muted" />
									</div>
								))}
							</div>
						) : visibleObjects.length === 0 ? (
							<div className="flex h-full min-h-[220px] items-center justify-center px-6 py-12 text-center text-xs text-muted-foreground">
								{emptyLabel}
							</div>
						) : view === 'grid' ? (
							<ul
								aria-label="Files"
								className="grid grid-cols-2 gap-px border-b border-border/60 bg-border/60 @sm/media:grid-cols-3 @lg/media:grid-cols-4 @2xl/media:grid-cols-5"
							>
								{visibleObjects.map((object) => (
									<DrawerGridTile
										key={object.id}
										object={object}
										selected={selectedIds.includes(object.id)}
										onToggle={handleToggleObject}
										onObjectDragStart={onObjectDragStart}
										resolveUrl={resolveObjectUrl}
										onDimensions={handleDimensions}
									/>
								))}
							</ul>
						) : (
							<ul aria-label="Files" className="divide-y divide-border/70 border-b border-border/70">
								{visibleObjects.map((object) => {
									const name = objectDisplayName(object);
									const selected = selectedIds.includes(object.id);
									return (
										<li key={object.id}>
											<button
												type="button"
												aria-label={`Select ${name}`}
												aria-pressed={selected}
												draggable={onObjectDragStart ? true : undefined}
												onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
												onClick={() => handleToggleObject(object)}
												className={cn(
													'flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted/40',
													selected && 'bg-muted/60',
													focusRingClass,
												)}
											>
												<DrawerMediaThumb
													object={object}
													resolveUrl={resolveObjectUrl}
													compact
													className="size-9 shrink-0 rounded-[2px]"
												/>
												<span className={cn('min-w-0 flex-1 truncate text-xs text-foreground', selected && 'font-medium')}>
													{name}
												</span>
												<span className="hidden shrink-0 text-[11px] text-muted-foreground @md/media:inline">
													{shortMimeLabel(object.mimeType)}
												</span>
												<span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
													{object.sizeLabel ?? humanizeBytes(object.size)}
												</span>
												<span
													className="hidden w-24 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums @lg/media:inline"
													suppressHydrationWarning
												>
													{formatDate(object.createdAt)}
												</span>
												<span
													className={cn(
														'flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors',
														selected
															? 'border-foreground bg-foreground text-background'
															: 'border-border bg-transparent text-transparent',
													)}
												>
													<CheckIcon className="size-2.5" aria-hidden="true" />
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

export interface StorageFilePickerDrawerProps {
	/** Shared headless storage transport targeting the dedicated `storage` API. */
	transport: StorageTransport;
	/** Optional database ID forwarded to transport bucket/object queries. */
	databaseId?: string | null;
	/** Initial bucket key to pre-select when buckets load. */
	initialBucketKey?: string | null;
	/** Restrict browsing and uploads to a single bound bucket key. */
	lockedBucketKey?: string | null;
	/** Allow choosing more than one file. Default: false. */
	multiple?: boolean;
	/** Accepted MIME types or extensions (e.g. `image/*`). */
	accept?: string;
	/** Called with the chosen storage objects. */
	onSelect?: (objects: StorageObject[]) => void;
	onObjectDragStart?: FilePickerDrawerProps['onObjectDragStart'];
	/** Offers adding an external video/file link. */
	onSelectLink?: FilePickerDrawerProps['onSelectLink'];
	/** Open a host-owned stacked External Link card. */
	onOpenExternalLink?: FilePickerDrawerProps['onOpenExternalLink'];
	defaultView?: FilePickerView;
	/** Collapse / close handler for the top header chevron. */
	onClose?: () => void;
	/** Optional override for downloading selected objects. */
	onDownload?: (objects: StorageObject[]) => void;
	/** Optional override for deleting selected objects; defaults to `transport.deleteObject`. */
	onDelete?: (objects: StorageObject[]) => void | Promise<void>;
	/** Optional error callback. */
	onError?: (error: Error) => void;
	title?: string;
	description?: string;
	icon?: React.ReactNode;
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
 * `StorageFilePickerDrawer` — transport-connected Brandcast-inspired file picker drawer.
 */
export function StorageFilePickerDrawer({
	transport,
	databaseId,
	initialBucketKey,
	lockedBucketKey,
	multiple = false,
	accept,
	onSelect,
	onObjectDragStart,
	onSelectLink,
	onOpenExternalLink,
	defaultView = 'grid',
	onClose,
	onDownload,
	onDelete,
	onError,
	title,
	description,
	icon,
	confirmLabel,
	className,
}: StorageFilePickerDrawerProps) {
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

	React.useEffect(() => {
		const controllers = controllersRef.current;
		return () => {
			for (const controller of controllers.values()) controller.abort();
			controllers.clear();
		};
	}, []);

	React.useEffect(() => {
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
	}, [transport, databaseId, initialBucketKey, lockedBucketKey, onError]);

	React.useEffect(() => {
		if (!selectedBucketId) {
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
	}, [transport, databaseId, selectedBucketId, query, sort, refreshToken, onError]);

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
				setSelectedIds((prev) =>
					multiple ? Array.from(new Set([...prev, ...uploadedIds])) : [uploadedIds[uploadedIds.length - 1]!],
				);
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
				const forget = () => cache.delete(object.id);
				url.then((value) => value || forget(), forget);
			}
			return url;
		};
	}, [transport]);

	const handleDownload = React.useCallback(
		async (chosen: StorageObject[]) => {
			if (onDownload) {
				onDownload(chosen);
				return;
			}
			for (const obj of chosen) {
				try {
					const url = obj.downloadUrl ?? (await transport.getDownloadUrl(obj.id));
					if (!url) continue;
					if (typeof document !== 'undefined') {
						const anchor = document.createElement('a');
						anchor.href = url;
						anchor.download = objectDisplayName(obj);
						anchor.rel = 'noopener noreferrer';
						anchor.style.display = 'none';
						document.body.appendChild(anchor);
						anchor.click();
						anchor.remove();
					} else if (typeof window !== 'undefined') {
						window.open(url, '_blank', 'noopener,noreferrer');
					}
				} catch (err) {
					const wrapped = toError(err);
					setError(wrapped.message);
					onError?.(wrapped);
				}
			}
		},
		[onDownload, onError, transport],
	);

	const handleDelete = React.useCallback(
		async (chosen: StorageObject[]) => {
			if (onDelete) {
				await onDelete(chosen);
				return;
			}
			try {
				for (const obj of chosen) {
					await transport.deleteObject(obj.id);
				}
				const removed = new Set(chosen.map((obj) => obj.id));
				setSelectedIds((prev) => prev.filter((id) => !removed.has(id)));
				setRefreshToken((n) => n + 1);
			} catch (err) {
				const wrapped = toError(err);
				setError(wrapped.message);
				onError?.(wrapped);
			}
		},
		[onDelete, onError, transport],
	);

	const handleSelectBucket = React.useCallback((bucketId: string) => {
		setSelectedBucketId(bucketId);
		setSelectedIds([]);
	}, []);

	return (
		<FilePickerDrawer
			buckets={buckets}
			selectedBucketId={selectedBucketId}
			onSelectBucket={handleSelectBucket}
			objects={objects}
			selectedIds={selectedIds}
			onSelectionChange={setSelectedIds}
			onObjectDragStart={onObjectDragStart}
			onSelectLink={onSelectLink}
			onOpenExternalLink={onOpenExternalLink}
			resolveObjectUrl={resolveObjectUrl}
			defaultView={defaultView}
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
			onDownload={handleDownload}
			onDelete={handleDelete}
			onConfirm={onSelect}
			onClose={onClose}
			isLoading={loadingBuckets || loadingObjects}
			busyBucketId={loadingObjects ? selectedBucketId : null}
			error={error}
			title={title}
			description={description}
			icon={icon}
			confirmLabel={confirmLabel}
			className={className}
		/>
	);
}
