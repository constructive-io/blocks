'use client';

import {
	isAbortError,
	type StorageObjectSummary,
	type StorageTransport,
} from '@constructive-io/data';
import { pageContext } from '../../lib/page-context';
import {
	CheckIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	DownloadIcon,
	FilmIcon,
	FolderOpenIcon,
	InfoIcon,
	LayoutGridIcon,
	LayoutListIcon,
	Link2Icon,
	ListIcon,
	Loader2Icon,
	MoreHorizontalIcon,
	PlayIcon,
	PlusIcon,
	Rows3Icon,
	SearchIcon,
	SlidersHorizontalIcon,
	Trash2Icon,
	UploadIcon,
	XIcon,
} from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '../dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { focusRingClass } from '../workspace-kit/primitives';
import { externalPosterUrl, parseExternalLink, type ExternalLink } from './external-link';
import { FileTypeIcon } from './file-type-icon';
import { useObjectUrl, type ResolveObjectUrl } from './object-grid';
import { ObjectSortMenu } from './object-toolbar';
import type { ObjectSort, StorageBucket, StorageObject, UploadItem } from './types';
import {
	bucketDisplayName,
	fileCategory,
	formatCount,
	formatDateTime,
	humanizeBytes,
	matchesTypeFilter,
	objectDisplayName,
	shortMimeLabel,
	type FileTypeFilter,
} from './utils';

export type FilePickerDrawerView = 'gallery' | 'captioned' | 'masonry' | 'list';

const DRAWER_TYPE_FILTERS: { value: FileTypeFilter; label: string }[] = [
	{ value: 'image', label: 'Images' },
	{ value: 'vector', label: 'Vectors' },
	{ value: 'document', label: 'Documents' },
	{ value: 'video', label: 'Videos' },
];

const ALL_TYPE_FILTERS: FileTypeFilter[] = DRAWER_TYPE_FILTERS.map((item) => item.value);

const VIEW_OPTIONS: {
	value: FilePickerDrawerView;
	label: string;
	icon: React.ComponentType<{ className?: string }>;
}[] = [
	{ value: 'gallery', label: 'Gallery', icon: LayoutGridIcon },
	{ value: 'captioned', label: 'Captioned', icon: Rows3Icon },
	{ value: 'masonry', label: 'Masonry', icon: LayoutListIcon },
	{ value: 'list', label: 'List', icon: ListIcon },
];

const TRANSPARENT_IMAGE_TYPES = new Set([
	'image/png',
	'image/svg+xml',
	'image/webp',
	'image/gif',
	'image/avif',
]);

const CHECKERBOARD_CLASS =
	'bg-[repeating-conic-gradient(hsl(0_0%_93%)_0%_25%,hsl(0_0%_98%)_0%_50%)] dark:bg-[repeating-conic-gradient(hsl(0_0%_16%)_0%_25%,hsl(0_0%_12%)_0%_50%)] [background-size:14px_14px]';

const MONO_CHECKBOX_CLASS =
	'[&_[data-slot=checkbox-indicator]]:data-checked:bg-foreground [&_[data-slot=checkbox-indicator]]:text-background';

const MONO_PRIMARY_BUTTON_CLASS =
	'border-foreground bg-foreground text-background shadow-none hover:bg-foreground/90 data-disabled:hover:bg-foreground';

const CONTROL_TRIGGER_CLASS =
	'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 disabled:cursor-not-allowed disabled:opacity-45';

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
	onObjectDragEnd?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	/**
	 * Offers adding an external video/file link (Vimeo, YouTube or direct URL).
	 * Return false to refuse the link.
	 */
	onSelectLink?: (link: ExternalLink) => boolean | void;
	/** Open a host-owned stacked External Link card instead of the inline URL bar. */
	onOpenExternalLink?: () => void;
	/** Open a host-owned stacked External Link card pre-focused on video links. */
	onOpenVideoLink?: () => void;
	/** Omit the top title header bar and render controls + close chevron flush at the top. */
	hideHeader?: boolean;
	/** Preview URL for an image or video object that carries no `downloadUrl`. */
	resolveObjectUrl?: ResolveObjectUrl;
	/** The view the drawer opens in (`grid` is accepted as an alias for `gallery`). Default: `gallery`. */
	defaultView?: FilePickerDrawerView | 'grid';
	/** Called whenever the user switches view mode (gallery, captioned, masonry, list). */
	onViewChange?: (view: FilePickerDrawerView) => void;
	/** When false, hides the view mode switcher dropdown. Defaults to true. */
	showViewSwitcher?: boolean;
	/** Open the inline URL bar on initial mount (useful for stories or deep-linked flows). */
	defaultShowLinkBar?: boolean;
	/** Current object sort. */
	sort: ObjectSort;
	onSortChange: (sort: ObjectSort) => void;
	/** Search filter string. */
	query: string;
	onQueryChange: (query: string) => void;
	/** Allow choosing more than one file. Default: false. */
	multiple?: boolean;
	/** Accepted MIME types or extensions forwarded to the upload input. */
	accept?: string;
	/** Upload handler for dropping or browsing new files into the active bucket. */
	onUploadFiles?: (files: FileList) => void;
	/** In-flight and recent upload items. */
	uploads?: UploadItem[];
	onCancelUpload?: (id: string) => void;
	onDismissUpload?: (id: string) => void;
	/** Download objects (row menu & info popover action). */
	onDownload?: (objects: StorageObject[]) => void;
	/** Delete objects (row menu & info popover action). */
	onDelete?: (objects: StorageObject[]) => void;
	/** Confirm the selected objects. */
	onConfirm?: (objects: StorageObject[]) => void;
	/** Close / cancel the drawer. */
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
	/** Optional header subtitle. */
	description?: string;
	/** Custom icon rendered beside the header title. */
	icon?: React.ReactNode;
	confirmLabel?: string;
	className?: string;
}

function normalizeView(view: FilePickerDrawerView | 'grid' | undefined): FilePickerDrawerView {
	if (!view || view === 'grid') return 'gallery';
	return view;
}

function isTransparentAsset(mimeType: string | null | undefined): boolean {
	return TRANSPARENT_IMAGE_TYPES.has(mimeType?.toLowerCase() ?? '');
}

function hasExternalFiles(transfer: DataTransfer | null | undefined): boolean {
	if (!transfer) return false;
	const types = transfer.types ? Array.from(transfer.types) : [];
	return types.includes('Files') || (transfer.files?.length ?? 0) > 0;
}

function DrawerMediaThumb({
	object,
	resolveUrl,
	compact = false,
	fit = 'cover',
	onDimensions,
	className,
}: {
	object: StorageObject;
	resolveUrl?: ResolveObjectUrl;
	compact?: boolean;
	fit?: 'cover' | 'natural';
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
		media = poster ? (
			<img
				src={poster}
				alt=""
				loading="lazy"
				draggable={false}
				className={fit === 'natural' ? 'h-auto w-full object-cover' : 'size-full object-cover'}
			/>
		) : null;
	} else if (category === 'image' && source) {
		media = (
			<img
				src={source}
				alt=""
				loading="lazy"
				decoding="async"
				draggable={false}
				onError={fail}
				onLoad={(event) => onDimensions?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
				className={cn(
					fit === 'natural' ? 'h-auto w-full' : 'size-full',
					transparent ? (compact ? 'object-contain p-0.5' : 'object-contain p-3') : 'object-cover',
				)}
			/>
		);
	} else if (category === 'video' && source) {
		media = (
			<video
				src={source}
				muted
				playsInline
				preload="metadata"
				onError={fail}
				onLoadedMetadata={(event) => {
					const video = event.currentTarget;
					if (video.videoWidth > 0 && video.videoHeight > 0) {
						onDimensions?.(video.videoWidth, video.videoHeight);
					}
				}}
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
				transparent ? CHECKERBOARD_CLASS : 'bg-muted/45',
				className,
			)}
		>
			{media ?? (
				<FileTypeIcon
					mimeType={object.mimeType}
					className={compact ? 'size-4' : 'size-8 opacity-85'}
				/>
			)}
			{isVideo ? (
				<span
					data-slot="drawer-video-play"
					aria-hidden="true"
					className={cn(
						'pointer-events-none absolute flex items-center justify-center rounded-full bg-foreground/85 text-background shadow-sm',
						compact ? 'size-4.5' : 'size-9',
					)}
				>
					<PlayIcon className={cn('fill-current', compact ? 'ml-0.5 size-2.5' : 'ml-0.5 size-4')} />
				</span>
			) : null}
		</div>
	);
}

/**
 * `FilePickerDrawer` — sleek, full-width media picker with a minimal top `+ Add`
 * menu, single control bar, inline URL bar, multi-layout media canvas, and slim
 * bottom selection bar. Built on theme tokens for both light and dark modes.
 */
export function FilePickerDrawer({
	buckets,
	selectedBucketId,
	onSelectBucket,
	objects,
	selectedIds,
	onSelectionChange,
	onObjectDragStart,
	onObjectDragEnd,
	onSelectLink,
	onOpenExternalLink,
	onOpenVideoLink,
	hideHeader = false,
	resolveObjectUrl,
	defaultView = 'gallery',
	onViewChange,
	showViewSwitcher = true,
	defaultShowLinkBar = false,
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
	description,
	icon,
	confirmLabel,
	className,
}: FilePickerDrawerProps) {
	const [view, setView] = React.useState<FilePickerDrawerView>(() => normalizeView(defaultView));
	const [enabledTypes, setEnabledTypes] = React.useState<FileTypeFilter[]>(ALL_TYPE_FILTERS);
	const [showLinkBar, setShowLinkBar] = React.useState(defaultShowLinkBar);
	const [linkUrl, setLinkUrl] = React.useState('');
	const [linkError, setLinkError] = React.useState<string | null>(null);
	const [isDragging, setIsDragging] = React.useState(false);
	const [dimensionsById, setDimensionsById] = React.useState<Record<string, string>>({});

	const fileInputRef = React.useRef<HTMLInputElement>(null);
	const linkInputRef = React.useRef<HTMLInputElement>(null);
	const dragDepthRef = React.useRef(0);

	const activeBucket = React.useMemo(
		() => buckets.find((bucket) => bucket.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	const typeCounts = React.useMemo(() => {
		const counts: Record<FileTypeFilter, number> = {
			image: 0,
			vector: 0,
			document: 0,
			video: 0,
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

	const selectedObjects = React.useMemo(() => {
		const idSet = new Set(selectedIds);
		return objects.filter((obj) => idSet.has(obj.id));
	}, [selectedIds, objects]);

	const inspected =
		selectedObjects.find((obj) => obj.id === selectedIds[selectedIds.length - 1]) ??
		selectedObjects[0] ??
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
			if (!onUploadFiles || !activeBucket || !hasExternalFiles(event.dataTransfer)) return;
			event.preventDefault();
			dragDepthRef.current += 1;
			setIsDragging(true);
		},
		[activeBucket, onUploadFiles],
	);

	const handleDragOver = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket || !hasExternalFiles(event.dataTransfer)) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = 'copy';
		},
		[activeBucket, onUploadFiles],
	);

	const handleDragLeave = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket || dragDepthRef.current === 0) return;
			event.preventDefault();
			dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
			if (dragDepthRef.current === 0) setIsDragging(false);
		},
		[activeBucket, onUploadFiles],
	);

	const handleDrop = React.useCallback(
		(event: React.DragEvent) => {
			if (!onUploadFiles || !activeBucket || !hasExternalFiles(event.dataTransfer)) return;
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

	const openLinkBar = React.useCallback(() => {
		if (!onSelectLink && onOpenExternalLink) {
			onOpenExternalLink();
			return;
		}
		setLinkError(null);
		setShowLinkBar(true);
		requestAnimationFrame(() => linkInputRef.current?.focus());
	}, [onOpenExternalLink, onSelectLink]);

	const handleLinkSubmit = React.useCallback(
		(event: React.FormEvent) => {
			event.preventDefault();
			if (!onSelectLink) return;
			const parsed = parseExternalLink(linkUrl);
			if (!parsed) {
				setLinkError('Enter an https:// URL — direct file, YouTube, or Vimeo.');
				return;
			}
			const accepted = onSelectLink(parsed);
			if (accepted !== false) {
				setLinkUrl('');
				setLinkError(null);
				setShowLinkBar(false);
			}
		},
		[linkUrl, onSelectLink],
	);

	const closeHandler = onClose ?? onCancel;
	const canUpload = Boolean(onUploadFiles && activeBucket);
	const canAddLink = Boolean(onSelectLink || onOpenExternalLink);
	const canAddAnything = canUpload || canAddLink;

	const resolvedConfirmLabel =
		confirmLabel ??
		(selectedObjects.length > 1
			? `Select ${selectedObjects.length} files`
			: 'Select file');

	const emptyLabel = activeBucket
		? query.trim() || !allTypesEnabled
			? 'No files match this filter.'
			: 'This bucket has no files yet. Drop files here or use + Add.'
		: 'Select a bucket to browse files.';

	const activeViewMeta = VIEW_OPTIONS.find((item) => item.value === view) ?? VIEW_OPTIONS[0]!;
	const ActiveViewIcon = activeViewMeta.icon;

	const inspectedSummary = React.useMemo(() => {
		if (!inspected) return [];
		return [
			shortMimeLabel(inspected.mimeType),
			inspected.sizeLabel ?? humanizeBytes(inspected.size),
			dimensionsById[inspected.id] ?? null,
		].filter((part): part is string => Boolean(part));
	}, [dimensionsById, inspected]);

	const inspectedFacts = React.useMemo(() => {
		if (!inspected) return [];
		return [
			['Type', shortMimeLabel(inspected.mimeType)],
			['Size', inspected.sizeLabel ?? humanizeBytes(inspected.size)],
			['Dimensions', dimensionsById[inspected.id] ?? null],
			['Modified', formatDateTime(inspected.updatedAt ?? inspected.createdAt)],
		].filter((fact): fact is [string, string] => Boolean(fact[1]));
	}, [dimensionsById, inspected]);

	const disabledFilterCount = ALL_TYPE_FILTERS.length - enabledTypes.length;

	return (
		<div
			{...pageContext.view({
				view: 'storage/files',
				label: activeBucket ? bucketDisplayName(activeBucket) : title,
				...(activeBucket ? { extra: { bucket: activeBucket.id } } : {}),
			})}
			data-slot="file-picker-drawer"
			onDragEnter={handleDragEnter}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
			className={cn(
				'@container/drawer relative flex h-full min-h-0 flex-col overflow-hidden bg-card text-card-foreground',
				className,
			)}
		>
			<input
				ref={fileInputRef}
				type="file"
				multiple={multiple}
				accept={accept}
				onChange={handleFileInput}
				className="sr-only"
				tabIndex={-1}
				aria-hidden="true"
			/>

			{/* Top Header Bar (omitted when hideHeader is true) */}
			{!hideHeader ? (
				<header
					data-slot="file-picker-drawer-header"
					className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3"
				>
					<div className="flex min-w-0 items-center gap-2.5">
						<span
							data-slot="file-picker-drawer-icon"
							className="flex size-7 shrink-0 items-center justify-center rounded-lg text-foreground/90"
						>
							{icon ?? <FolderOpenIcon className="size-4.5 stroke-[1.75]" aria-hidden="true" />}
						</span>
						<div className="min-w-0">
							<h2 className="truncate text-[15px] font-semibold leading-tight tracking-tight text-foreground">
								{title}
							</h2>
							{description ? (
								<p className="mt-0.5 truncate text-xs leading-tight text-muted-foreground">{description}</p>
							) : null}
						</div>
					</div>

					{canAddAnything ? (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<button
									type="button"
									aria-label="Add content"
									className={cn(CONTROL_TRIGGER_CLASS, 'px-3', focusRingClass)}
								>
									<PlusIcon className="size-3.5" aria-hidden="true" />
									<span>Add</span>
									<ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
								</button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="min-w-44">
								{canUpload ? (
									<DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
										<UploadIcon className="size-4 text-muted-foreground" aria-hidden="true" />
										<span>Upload files</span>
									</DropdownMenuItem>
								) : null}
								{canAddLink ? (
									<>
										<DropdownMenuItem
											onClick={() => {
												if (onOpenExternalLink) {
													onOpenExternalLink();
												} else {
													openLinkBar();
												}
											}}
										>
											<Link2Icon className="size-4 text-muted-foreground" aria-hidden="true" />
											<span>Add from URL</span>
										</DropdownMenuItem>
										<DropdownMenuItem
											onClick={() => {
												if (onOpenVideoLink) {
													onOpenVideoLink();
												} else if (onOpenExternalLink) {
													onOpenExternalLink();
												} else {
													openLinkBar();
												}
											}}
										>
											<FilmIcon className="size-4 text-muted-foreground" aria-hidden="true" />
											<span>Add video link</span>
										</DropdownMenuItem>
									</>
								) : null}
							</DropdownMenuContent>
						</DropdownMenu>
					) : null}
				</header>
			) : null}

			{/* Single Minimal Control Bar */}
			<div
				data-slot="file-picker-drawer-controls"
				className={cn(
					'flex shrink-0 items-center justify-between gap-4 border-b border-border/60',
					hideHeader ? 'px-6 py-4' : 'px-4 py-2.5',
				)}
			>
				<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
				{buckets.length > 0 ? (
					<>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<button
									type="button"
									aria-label="Select bucket"
									className={cn(CONTROL_TRIGGER_CLASS, 'max-w-[180px]', focusRingClass)}
								>
									<FolderOpenIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
									<span className="truncate">
										{activeBucket ? bucketDisplayName(activeBucket) : 'Buckets'}
									</span>
									{busyBucketId && busyBucketId === selectedBucketId ? (
										<Loader2Icon
											className="size-3 shrink-0 animate-spin text-muted-foreground"
											aria-hidden="true"
										/>
									) : (
										<ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
									)}
								</button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="start" className="min-w-48">
								<DropdownMenuRadioGroup
									value={selectedBucketId ?? ''}
									onValueChange={(value) => {
										if (typeof value === 'string') onSelectBucket(value);
									}}
								>
									{buckets.map((bucket) => (
										<DropdownMenuRadioItem key={bucket.id} value={bucket.id}>
											<span className="flex-1 truncate">{bucketDisplayName(bucket)}</span>
											{bucket.objectCount != null ? (
												<span className="ml-2 text-[11px] text-muted-foreground tabular-nums">
													{formatCount(bucket.objectCount)}
												</span>
											) : null}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuContent>
						</DropdownMenu>
						<span aria-hidden="true" className="hidden h-4 w-px bg-border/80 @min-[30rem]/drawer:inline-block" />
					</>
				) : null}

				{/* Search input */}
				<div className="flex h-8 min-w-[150px] flex-1 items-center gap-2 rounded-lg border border-border bg-muted/25 px-2.5 transition-colors focus-within:border-foreground/35 focus-within:bg-background">
					<SearchIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					<input
						type="search"
						value={query}
						onChange={(event) => onQueryChange(event.target.value)}
						placeholder="Search files"
						aria-label="Search files"
						className="h-full min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
					/>
				</div>

				{/* Filter dropdown */}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							aria-label="Filter by file type"
							className={cn(CONTROL_TRIGGER_CLASS, focusRingClass)}
						>
							<SlidersHorizontalIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
							<span>Filter</span>
							{disabledFilterCount > 0 ? (
								<span className="flex size-4 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background tabular-nums">
									{enabledTypes.length}
								</span>
							) : null}
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="min-w-44">
						{DRAWER_TYPE_FILTERS.map(({ value, label }) => {
							const checked = enabledTypes.includes(value);
							const count = typeCounts[value];
							return (
								<DropdownMenuCheckboxItem
									key={value}
									checked={checked}
									onCheckedChange={(next) => handleToggleType(value, Boolean(next))}
								>
									<span className="flex-1">{label}</span>
									<span className="ml-2 text-[11px] text-muted-foreground tabular-nums">({count})</span>
								</DropdownMenuCheckboxItem>
							);
						})}
						{!allTypesEnabled ? (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuItem onClick={() => setEnabledTypes(ALL_TYPE_FILTERS)}>
									Show all types
								</DropdownMenuItem>
							</>
						) : null}
					</DropdownMenuContent>
				</DropdownMenu>

				{/* Sort menu */}
				<ObjectSortMenu sort={sort} onSortChange={onSortChange} />

				{/* View switcher dropdown */}
				{showViewSwitcher ? (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<button
								type="button"
								aria-label={`View mode: ${activeViewMeta.label}`}
								className={cn(CONTROL_TRIGGER_CLASS, 'px-2', focusRingClass)}
							>
								<ActiveViewIcon className="size-3.5 text-foreground" aria-hidden="true" />
								<ChevronDownIcon className="size-3 text-muted-foreground" aria-hidden="true" />
							</button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="min-w-36">
							<DropdownMenuRadioGroup
								value={view}
								onValueChange={(value) => {
									if (typeof value === 'string') {
										const nextView = value as FilePickerDrawerView;
										setView(nextView);
										onViewChange?.(nextView);
									}
								}}
							>
								{VIEW_OPTIONS.map(({ value, label, icon: OptionIcon }) => (
									<DropdownMenuRadioItem key={value} value={value}>
										<OptionIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
										<span>{label}</span>
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				) : null}

				{hideHeader && canAddAnything ? (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<button
								type="button"
								aria-label="Add content"
								className={cn(CONTROL_TRIGGER_CLASS, 'px-3', focusRingClass)}
							>
								<PlusIcon className="size-3.5" aria-hidden="true" />
								<span>Add</span>
								<ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
							</button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="min-w-44">
							{canUpload ? (
								<DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
									<UploadIcon className="size-4 text-muted-foreground" aria-hidden="true" />
									<span>Upload files</span>
								</DropdownMenuItem>
							) : null}
							{canAddLink ? (
								<>
									<DropdownMenuItem
										onClick={() => {
											if (onOpenExternalLink) {
												onOpenExternalLink();
											} else {
												openLinkBar();
											}
										}}
									>
										<Link2Icon className="size-4 text-muted-foreground" aria-hidden="true" />
										<span>Add from URL</span>
									</DropdownMenuItem>
									<DropdownMenuItem
										onClick={() => {
											if (onOpenVideoLink) {
												onOpenVideoLink();
											} else if (onOpenExternalLink) {
												onOpenExternalLink();
											} else {
												openLinkBar();
											}
										}}
									>
										<FilmIcon className="size-4 text-muted-foreground" aria-hidden="true" />
										<span>Add video link</span>
									</DropdownMenuItem>
								</>
							) : null}
						</DropdownMenuContent>
					</DropdownMenu>
				) : null}
				</div>

				{hideHeader && closeHandler ? (
					<button
						type="button"
						onClick={closeHandler}
						aria-label="Close"
						className={cn(
							'ml-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/70 bg-background/80 text-muted-foreground transition-colors hover:border-border hover:bg-muted/60 hover:text-foreground',
							focusRingClass,
						)}
					>
						<ChevronRightIcon className="size-4" aria-hidden="true" />
					</button>
				) : null}
			</div>

			{/* Inline Collapsible URL Bar */}
			{showLinkBar && onSelectLink ? (
				<form
					data-slot="file-picker-drawer-link-bar"
					onSubmit={handleLinkSubmit}
					className="flex shrink-0 flex-col gap-1.5 border-b border-border bg-muted/15 px-4 py-2.5"
				>
					<div className="flex items-center gap-2">
						<div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 transition-colors focus-within:border-foreground/40">
							<Link2Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							<input
								ref={linkInputRef}
								type="url"
								value={linkUrl}
								onChange={(event) => {
									setLinkUrl(event.target.value);
									if (linkError) setLinkError(null);
								}}
								placeholder="Paste a file, YouTube or Vimeo URL"
								aria-label="External file or video URL"
								className="h-full min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
							/>
						</div>
						<Button
							type="submit"
							size="sm"
							disabled={linkUrl.trim().length === 0}
							className={cn('h-9 rounded-lg px-4 text-xs', MONO_PRIMARY_BUTTON_CLASS)}
						>
							Add link
						</Button>
						<button
							type="button"
							aria-label="Close URL bar"
							onClick={() => {
								setShowLinkBar(false);
								setLinkError(null);
							}}
							className={cn(
								'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground',
								focusRingClass,
							)}
						>
							<XIcon className="size-4" aria-hidden="true" />
						</button>
					</div>
					{linkError ? (
						<p role="alert" className="text-[11px] text-destructive">
							{linkError}
						</p>
					) : null}
				</form>
			) : null}

			{/* Error Banner */}
			{error ? (
				<div
					role="alert"
					className="shrink-0 border-b border-destructive/30 bg-destructive/5 px-4 py-2 text-xs text-destructive"
				>
					{error}
				</div>
			) : null}

			{/* Compact Upload Progress Strip */}
			{uploads.length > 0 ? (
				<ul
					aria-label="Uploads"
					className="flex max-h-28 shrink-0 flex-col gap-1.5 overflow-y-auto border-b border-border bg-muted/20 px-4 py-2"
				>
					{uploads.map((item) => (
						<li key={item.id} className="flex items-center gap-3 text-xs">
							<span className="min-w-0 flex-1 truncate font-medium text-foreground" title={item.filename}>
								{item.filename}
							</span>
							<div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-muted">
								<div
									className={cn(
										'h-full transition-[width]',
										item.status === 'error' ? 'bg-destructive' : 'bg-foreground',
									)}
									style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }}
								/>
							</div>
							{item.error ? (
								<span className="max-w-44 truncate text-[11px] text-destructive">{item.error}</span>
							) : null}
							{(item.status === 'uploading' || item.status === 'queued') && onCancelUpload ? (
								<button
									type="button"
									aria-label={`Cancel ${item.filename}`}
									onClick={() => onCancelUpload(item.id)}
									className="cursor-pointer text-muted-foreground hover:text-foreground"
								>
									<XIcon className="size-3.5" aria-hidden="true" />
								</button>
							) : onDismissUpload ? (
								<button
									type="button"
									aria-label={`Dismiss ${item.filename}`}
									onClick={() => onDismissUpload(item.id)}
									className="cursor-pointer text-muted-foreground hover:text-foreground"
								>
									<XIcon className="size-3.5" aria-hidden="true" />
								</button>
							) : null}
						</li>
					))}
				</ul>
			) : null}

			{/* Full-Width Media Canvas */}
			<div data-slot="file-picker-drawer-media" className="min-h-0 flex-1 overflow-auto">
				{isLoading ? (
					<div
						aria-busy="true"
						aria-label="Loading files"
						className="grid grid-cols-2 gap-3.5 p-4 @min-[34rem]/drawer:grid-cols-3 @min-[48rem]/drawer:grid-cols-4"
					>
						{Array.from({ length: 8 }).map((_, idx) => (
							<div key={idx} className="aspect-[16/10] animate-pulse rounded-xl bg-muted/60" />
						))}
					</div>
				) : visibleObjects.length === 0 ? (
					<div {...pageContext.collection({ entity: 'storage-object', count: 0 })} className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 px-6 py-12 text-center">
						<FolderOpenIcon className="size-8 stroke-[1.35] text-muted-foreground/50" aria-hidden="true" />
						<p className="max-w-xs text-xs text-muted-foreground">{emptyLabel}</p>
					</div>
				) : view === 'list' ? (
					<table {...pageContext.collection({ entity: 'storage-object', count: visibleObjects.length })} className="w-full border-collapse text-left">
						<thead>
							<tr className="border-b border-border text-[11px] font-medium text-muted-foreground">
								<th scope="col" className="w-10 py-2.5 pl-4 pr-2">
									<span className="sr-only">Select</span>
								</th>
								<th scope="col" className="w-[42%] py-2.5 pr-3 font-medium">
									Name
								</th>
								<th scope="col" className="hidden w-20 py-2.5 pr-3 font-medium @min-[28rem]/drawer:table-cell">
									Type
								</th>
								<th scope="col" className="hidden w-24 py-2.5 pr-3 font-medium @min-[34rem]/drawer:table-cell">
									Size
								</th>
								<th scope="col" className="hidden w-48 py-2.5 pr-3 font-medium @min-[44rem]/drawer:table-cell">
									Modified
								</th>
								<th scope="col" className="w-10 py-2.5 pr-4">
									<span className="sr-only">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border/70">
							{visibleObjects.map((obj) => {
								const selected = selectedIds.includes(obj.id);
								const name = objectDisplayName(obj);
								return (
									<tr
										key={obj.id}
										{...(obj.id
											? pageContext.record({
													id: obj.id,
													label: name,
													state: selected ? ['selected'] : [],
													extra: { kind: obj.kind === 'folder' ? 'folder' : 'file' },
												})
											: {})}
										draggable={Boolean(onObjectDragStart)}
										onDragStart={onObjectDragStart ? (e) => onObjectDragStart(obj, e) : undefined}
										onDragEnd={onObjectDragEnd ? (e) => onObjectDragEnd(obj, e) : undefined}
										onClick={() => handleToggleObject(obj)}
										onDoubleClick={() => onConfirm?.([obj])}
										aria-selected={selected}
										className={cn(
											'group cursor-pointer transition-colors hover:bg-muted/40',
											onObjectDragStart && 'cursor-grab active:cursor-grabbing',
											selected && 'bg-muted/55',
										)}
									>
										<td
											className="py-2.5 pl-4 pr-2"
											onClick={(event) => event.stopPropagation()}
										>
											<Checkbox
												checked={selected}
												onCheckedChange={() => handleToggleObject(obj)}
												aria-label={`Select ${name}`}
												className={MONO_CHECKBOX_CLASS}
											/>
										</td>
										<td className="max-w-0 py-2.5 pr-3">
											<div className="flex items-center gap-3">
												<DrawerMediaThumb
													object={obj}
													resolveUrl={resolveObjectUrl}
													compact
													onDimensions={(w, h) => handleDimensions(obj.id, w, h)}
													className="h-8 w-12 shrink-0 rounded-md border border-border/60"
												/>
												<span className="truncate text-[13px] font-medium text-foreground" title={name}>
													{name}
												</span>
											</div>
										</td>
										<td className="hidden py-2.5 pr-3 text-xs text-muted-foreground @min-[28rem]/drawer:table-cell">
											{shortMimeLabel(obj.mimeType) ?? '—'}
										</td>
										<td className="hidden py-2.5 pr-3 text-xs text-muted-foreground tabular-nums @min-[34rem]/drawer:table-cell">
											{obj.sizeLabel ?? humanizeBytes(obj.size) ?? '—'}
										</td>
										<td
											className="hidden py-2.5 pr-3 text-xs text-muted-foreground tabular-nums @min-[44rem]/drawer:table-cell"
											suppressHydrationWarning
										>
											{formatDateTime(obj.updatedAt ?? obj.createdAt) ?? '—'}
										</td>
										<td
											className="py-2.5 pr-4 text-right"
											onClick={(event) => event.stopPropagation()}
										>
											{onDownload || onDelete ? (
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<button
															type="button"
															aria-label={`Actions for ${name}`}
															className={cn(
																'inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
																focusRingClass,
															)}
														>
															<MoreHorizontalIcon className="size-4" aria-hidden="true" />
														</button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end" className="min-w-36">
														{onDownload ? (
															<DropdownMenuItem onClick={() => onDownload([obj])}>
																<DownloadIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
																<span>Download</span>
															</DropdownMenuItem>
														) : null}
														{onDelete ? (
															<DropdownMenuItem onClick={() => onDelete([obj])}>
																<Trash2Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
																<span>Delete</span>
															</DropdownMenuItem>
														) : null}
													</DropdownMenuContent>
												</DropdownMenu>
											) : null}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				) : view === 'masonry' ? (
					<div
						{...pageContext.collection({ entity: 'storage-object', count: visibleObjects.length })}
						role="listbox"
						aria-label="Files"
						aria-multiselectable={multiple || undefined}
						className="columns-2 gap-3.5 p-4 @min-[34rem]/drawer:columns-3 @min-[48rem]/drawer:columns-4"
					>
						{visibleObjects.map((obj) => {
							const selected = selectedIds.includes(obj.id);
							const name = objectDisplayName(obj);
							const isImg = fileCategory(obj.mimeType) === 'image';
							return (
								<button
									key={obj.id}
									{...(obj.id
										? pageContext.record({
												id: obj.id,
												label: name,
												state: selected ? ['selected'] : [],
												extra: { kind: obj.kind === 'folder' ? 'folder' : 'file' },
											})
										: {})}
									type="button"
									role="option"
									aria-selected={selected}
									aria-label={`Select ${name}`}
									draggable={Boolean(onObjectDragStart)}
									onDragStart={onObjectDragStart ? (e) => onObjectDragStart(obj, e) : undefined}
									onDragEnd={onObjectDragEnd ? (e) => onObjectDragEnd(obj, e) : undefined}
									onClick={() => handleToggleObject(obj)}
									onDoubleClick={() => onConfirm?.([obj])}
									className={cn(
										'group relative mb-3.5 block w-full break-inside-avoid cursor-pointer overflow-hidden rounded-xl border border-border/70 bg-muted/30 text-left transition-all',
										onObjectDragStart && 'cursor-grab active:cursor-grabbing',
										selected
											? 'border-foreground/50 ring-2 ring-foreground ring-offset-2 ring-offset-card'
											: 'hover:border-foreground/30',
										focusRingClass,
									)}
								>
									<DrawerMediaThumb
										object={obj}
										resolveUrl={resolveObjectUrl}
										fit={isImg ? 'natural' : 'cover'}
										onDimensions={(w, h) => handleDimensions(obj.id, w, h)}
										className={isImg ? 'min-h-[110px] w-full' : 'aspect-[16/10] w-full'}
									/>
									<div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-6 pb-2.5">
										<span className="block truncate text-xs font-medium text-white" title={name}>
											{name}
										</span>
									</div>
									{selected ? (
										<span
											aria-hidden="true"
											className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-foreground text-background shadow-sm"
										>
											<CheckIcon className="size-3.5 stroke-[2.5]" />
										</span>
									) : null}
								</button>
							);
						})}
					</div>
				) : view === 'captioned' ? (
					<div
						{...pageContext.collection({ entity: 'storage-object', count: visibleObjects.length })}
						role="listbox"
						aria-label="Files"
						aria-multiselectable={multiple || undefined}
						className="grid grid-cols-2 gap-3.5 p-4 @min-[34rem]/drawer:grid-cols-3 @min-[48rem]/drawer:grid-cols-4"
					>
						{visibleObjects.map((obj) => {
							const selected = selectedIds.includes(obj.id);
							const name = objectDisplayName(obj);
							const sub = [shortMimeLabel(obj.mimeType), obj.sizeLabel ?? humanizeBytes(obj.size)]
								.filter(Boolean)
								.join(' · ');
							return (
								<button
									key={obj.id}
									{...(obj.id
										? pageContext.record({
												id: obj.id,
												label: name,
												state: selected ? ['selected'] : [],
												extra: { kind: obj.kind === 'folder' ? 'folder' : 'file' },
											})
										: {})}
									type="button"
									role="option"
									aria-selected={selected}
									aria-label={`Select ${name}`}
									draggable={Boolean(onObjectDragStart)}
									onDragStart={onObjectDragStart ? (e) => onObjectDragStart(obj, e) : undefined}
									onDragEnd={onObjectDragEnd ? (e) => onObjectDragEnd(obj, e) : undefined}
									onClick={() => handleToggleObject(obj)}
									onDoubleClick={() => onConfirm?.([obj])}
									className={cn(
										'group relative flex cursor-pointer flex-col gap-1.5 rounded-xl text-left transition-all',
										onObjectDragStart && 'cursor-grab active:cursor-grabbing',
										focusRingClass,
									)}
								>
									<div
										className={cn(
											'relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border/70 transition-all',
											selected
												? 'border-foreground/50 ring-2 ring-foreground ring-offset-2 ring-offset-card'
												: 'group-hover:border-foreground/30',
										)}
									>
										<DrawerMediaThumb
											object={obj}
											resolveUrl={resolveObjectUrl}
											onDimensions={(w, h) => handleDimensions(obj.id, w, h)}
											className="size-full"
										/>
										{selected ? (
											<span
												aria-hidden="true"
												className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-foreground text-background shadow-sm"
											>
												<CheckIcon className="size-3.5 stroke-[2.5]" />
											</span>
										) : null}
									</div>
									<div className="min-w-0 px-0.5">
										<p className="truncate text-xs font-medium text-foreground" title={name}>
											{name}
										</p>
										{sub ? (
											<p className="truncate text-[11px] text-muted-foreground tabular-nums">{sub}</p>
										) : null}
									</div>
								</button>
							);
						})}
					</div>
				) : (
					/* Default: 4-Column Overlay Gallery */
					<div
						{...pageContext.collection({ entity: 'storage-object', count: visibleObjects.length })}
						role="listbox"
						aria-label="Files"
						aria-multiselectable={multiple || undefined}
						className="grid grid-cols-2 gap-3.5 p-4 @min-[34rem]/drawer:grid-cols-3 @min-[48rem]/drawer:grid-cols-4"
					>
						{visibleObjects.map((obj) => {
							const selected = selectedIds.includes(obj.id);
							const name = objectDisplayName(obj);
							return (
								<button
									key={obj.id}
									{...(obj.id
										? pageContext.record({
												id: obj.id,
												label: name,
												state: selected ? ['selected'] : [],
												extra: { kind: obj.kind === 'folder' ? 'folder' : 'file' },
											})
										: {})}
									type="button"
									role="option"
									aria-selected={selected}
									aria-label={`Select ${name}`}
									draggable={Boolean(onObjectDragStart)}
									onDragStart={onObjectDragStart ? (e) => onObjectDragStart(obj, e) : undefined}
									onDragEnd={onObjectDragEnd ? (e) => onObjectDragEnd(obj, e) : undefined}
									onClick={() => handleToggleObject(obj)}
									onDoubleClick={() => onConfirm?.([obj])}
									className={cn(
										'group relative aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-xl border border-border/70 bg-muted/30 text-left transition-all',
										onObjectDragStart && 'cursor-grab active:cursor-grabbing',
										selected
											? 'border-foreground/50 ring-2 ring-foreground ring-offset-2 ring-offset-card'
											: 'hover:border-foreground/30',
										focusRingClass,
									)}
								>
									<DrawerMediaThumb
										object={obj}
										resolveUrl={resolveObjectUrl}
										onDimensions={(w, h) => handleDimensions(obj.id, w, h)}
										className="size-full"
									/>
									<div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-6 pb-2.5">
										<span className="block truncate text-xs font-medium text-white" title={name}>
											{name}
										</span>
									</div>
									{selected ? (
										<span
											aria-hidden="true"
											className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-foreground text-background shadow-sm"
										>
											<CheckIcon className="size-3.5 stroke-[2.5]" />
										</span>
									) : null}
								</button>
							);
						})}
					</div>
				)}
			</div>

			{/* Full-canvas drag-and-drop overlay */}
			{isDragging ? (
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-card/85 backdrop-blur-[2px]"
				>
					<div className="flex size-14 items-center justify-center rounded-full border border-foreground/30 bg-card text-foreground shadow-sm">
						<UploadIcon className="size-6 stroke-[1.5]" />
					</div>
					<p className="text-sm font-medium text-foreground">Drop files to upload</p>
				</div>
			) : null}

			{/* Slim Bottom Selection Bar */}
			<footer
				data-slot="file-picker-drawer-footer"
				className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-4 py-3"
			>
				<div className="flex min-w-0 items-center gap-2.5">
					{inspected ? (
						<>
							<DrawerMediaThumb
								object={inspected}
								resolveUrl={resolveObjectUrl}
								compact
								className="h-8 w-11 shrink-0 rounded-md border border-border/70"
							/>
							<div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
								<span
									className="max-w-[200px] truncate text-[13px] font-semibold text-foreground"
									title={objectDisplayName(inspected)}
								>
									{selectedObjects.length > 1
										? `${selectedObjects.length} files selected`
										: objectDisplayName(inspected)}
								</span>
								{inspectedSummary.map((part, idx) => (
									<React.Fragment key={`${part}-${idx}`}>
										<span aria-hidden="true" className="text-muted-foreground/60">
											·
										</span>
										<span className="text-muted-foreground tabular-nums">{part}</span>
									</React.Fragment>
								))}
							</div>
							<Popover>
								<PopoverTrigger asChild>
									<button
										type="button"
										aria-label="File details"
										title="File details"
										className={cn(
											'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground',
											focusRingClass,
										)}
									>
										<InfoIcon className="size-4" aria-hidden="true" />
									</button>
								</PopoverTrigger>
								<PopoverContent align="start" side="top" className="w-64 p-3">
									<div className="flex flex-col gap-2.5">
										<p
											className="text-xs font-semibold break-all text-foreground"
											title={objectDisplayName(inspected)}
										>
											{objectDisplayName(inspected)}
										</p>
										<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
											{inspectedFacts.map(([term, value]) => (
												<React.Fragment key={term}>
													<dt className="shrink-0 text-muted-foreground">{term}</dt>
													<dd
														className="truncate text-right text-foreground/90 tabular-nums"
														suppressHydrationWarning
													>
														{value}
													</dd>
												</React.Fragment>
											))}
										</dl>
										{onDownload || onDelete ? (
											<div className="flex items-center gap-1.5 border-t border-border pt-2">
												{onDownload ? (
													<Button
														type="button"
														size="sm"
														variant="outline"
														onClick={() => onDownload([inspected])}
														className="h-7 flex-1 gap-1.5 text-[11px]"
													>
														<DownloadIcon className="size-3" aria-hidden="true" />
														<span>Download</span>
													</Button>
												) : null}
												{onDelete ? (
													<Button
														type="button"
														size="sm"
														variant="outline"
														onClick={() => onDelete([inspected])}
														className="h-7 flex-1 gap-1.5 text-[11px]"
													>
														<Trash2Icon className="size-3" aria-hidden="true" />
														<span>Delete</span>
													</Button>
												) : null}
											</div>
										) : null}
									</div>
								</PopoverContent>
							</Popover>
						</>
					) : (
						<span className="text-xs text-muted-foreground">No file selected</span>
					)}
				</div>

				<div className="flex shrink-0 items-center gap-2">
					{closeHandler ? (
						<button
							type="button"
							onClick={closeHandler}
							className={cn(
								'inline-flex h-9 cursor-pointer items-center justify-center rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground',
								focusRingClass,
							)}
						>
							Cancel
						</button>
					) : null}
					{onConfirm ? (
						<Button
							type="button"
							size="sm"
							disabled={selectedObjects.length === 0}
							onClick={() => onConfirm(selectedObjects)}
							className={cn('h-9 rounded-lg px-4 text-xs', MONO_PRIMARY_BUTTON_CLASS)}
						>
							{resolvedConfirmLabel}
						</Button>
					) : null}
				</div>
			</footer>
		</div>
	);
}

// ---------------------------------------------------------------------------
// StorageFilePickerDrawer — transport-connected wrapper
// ---------------------------------------------------------------------------

export interface StorageFilePickerDrawerProps {
	transport: StorageTransport;
	databaseId: string;
	/** Restrict browsing and uploads to a single bucket key. */
	lockedBucketKey?: string;
	/** Initial bucket key to select when not locked. */
	initialBucketKey?: string;
	/** Allow selecting more than one file. Default: false. */
	multiple?: boolean;
	/** Accepted MIME types or extensions for uploads. */
	accept?: string;
	/** Initial view mode. Default: `gallery`. */
	defaultView?: FilePickerDrawerView | 'grid';
	/** Called whenever the user switches view mode (gallery, captioned, masonry, list). */
	onViewChange?: (view: FilePickerDrawerView) => void;
	/** When false, hides the view mode switcher dropdown. Defaults to true. */
	showViewSwitcher?: boolean;
	/** When false, disables destructive delete actions inside the picker. Defaults to true. */
	allowDelete?: boolean;
	/** Called when the user confirms their selection. */
	onSelect: (objects: StorageObject[]) => void;
	/** Offers adding an external video/file link (Vimeo, YouTube or direct URL). */
	onSelectLink?: (link: ExternalLink) => boolean | void;
	/** Open a host-owned stacked External Link card instead of the inline URL bar. */
	onOpenExternalLink?: () => void;
	/** Open a host-owned stacked External Link card pre-focused on video links. */
	onOpenVideoLink?: () => void;
	/** Omit the top title header bar and render controls + close chevron flush at the top. */
	hideHeader?: boolean;
	/** Optional host override for downloading selected objects. */
	onDownload?: (objects: StorageObject[]) => void;
	/** Optional host override for deleting selected objects. */
	onDelete?: (objects: StorageObject[]) => void | Promise<void>;
	/** Called when the user cancels or closes the drawer. */
	onClose?: () => void;
	/** Alias for `onClose`. */
	onCancel?: () => void;
	onObjectDragStart?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	onObjectDragEnd?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	/** Called when a storage operation fails. */
	onError?: (error: Error) => void;
	title?: string;
	description?: string;
	icon?: React.ReactNode;
	confirmLabel?: string;
	className?: string;
}

const DEFAULT_DRAWER_SORT: ObjectSort = { column: 'createdAt', direction: 'desc' };

function mapDrawerSummary(summary: StorageObjectSummary, fallbackBucketId: string): StorageObject {
	return {
		id: summary.id,
		bucketId: summary.bucketId ?? fallbackBucketId,
		key: summary.key,
		filename: summary.filename,
		mimeType: summary.mimeType,
		size: summary.size,
		isPublic: summary.isPublic,
		status: summary.status,
		createdAt: summary.createdAt,
		updatedAt: summary.updatedAt,
		downloadUrl: summary.downloadUrl,
	};
}

function toError(err: unknown): Error {
	return err instanceof Error ? err : new Error(String(err));
}

function matchesAccept(file: File, accept: string | undefined): boolean {
	if (!accept) return true;
	const rules = accept
		.split(',')
		.map((r) => r.trim().toLowerCase())
		.filter(Boolean);
	if (rules.length === 0) return true;
	const mime = file.type.toLowerCase();
	const name = file.name.toLowerCase();
	return rules.some((rule) => {
		if (rule === '*/*') return true;
		if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
		if (rule.startsWith('.')) return name.endsWith(rule);
		return mime === rule;
	});
}

function sortDrawerObjects(objects: StorageObject[], sort: ObjectSort): StorageObject[] {
	const dir = sort.direction === 'asc' ? 1 : -1;
	return [...objects].sort((a, b) => {
		switch (sort.column) {
			case 'filename':
				return objectDisplayName(a).localeCompare(objectDisplayName(b)) * dir;
			case 'size':
				return ((a.size ?? 0) - (b.size ?? 0)) * dir;
			case 'mimeType':
				return (a.mimeType ?? '').localeCompare(b.mimeType ?? '') * dir;
			case 'createdAt':
			default:
				return (a.updatedAt ?? a.createdAt ?? '').localeCompare(b.updatedAt ?? b.createdAt ?? '') * dir;
		}
	});
}

/**
 * Transport-connected `FilePickerDrawer`. Lists buckets and objects, uploads
 * with progress and cancellation, resolves previews, and handles download and
 * deletion directly through a `StorageTransport`.
 */
export function StorageFilePickerDrawer({
	transport,
	databaseId,
	lockedBucketKey,
	initialBucketKey,
	multiple = false,
	accept,
	defaultView = 'gallery',
	onViewChange,
	showViewSwitcher = true,
	allowDelete = true,
	onSelect,
	onSelectLink,
	onOpenExternalLink,
	onOpenVideoLink,
	hideHeader,
	onDownload,
	onDelete,
	onClose,
	onCancel,
	onObjectDragStart,
	onObjectDragEnd,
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
	const [sort, setSort] = React.useState<ObjectSort>(DEFAULT_DRAWER_SORT);
	const [query, setQuery] = React.useState('');
	const [uploads, setUploads] = React.useState<UploadItem[]>([]);
	const [isLoadingBuckets, setIsLoadingBuckets] = React.useState(true);
	const [busyBucketId, setBusyBucketId] = React.useState<string | null>(null);
	const [error, setError] = React.useState<string | null>(null);
	const [refreshToken, setRefreshToken] = React.useState(0);

	const controllersRef = React.useRef<Map<string, AbortController>>(new Map());

	React.useEffect(() => {
		const controllers = controllersRef.current;
		return () => {
			for (const controller of controllers.values()) {
				controller.abort();
			}
			controllers.clear();
		};
	}, []);

	React.useEffect(() => {
		const controller = new AbortController();
		setIsLoadingBuckets(true);
		setError(null);
		transport
			.listBuckets({ databaseId, signal: controller.signal })
			.then((list) => {
				if (controller.signal.aborted) return;
				const mapped: StorageBucket[] = list.map((b) => ({
					id: b.id,
					key: b.key,
					visibility: b.visibility,
					isPublic: b.isPublic,
					allowCustomKeys: b.allowCustomKeys,
					objectCount: b.objectCount,
				}));
				const visible = lockedBucketKey ? mapped.filter((b) => b.key === lockedBucketKey) : mapped;
				setBuckets(visible);
				setSelectedBucketId((current) => {
					if (current && visible.some((b) => b.id === current)) return current;
					const preferredKey = lockedBucketKey ?? initialBucketKey;
					const preferred = preferredKey ? visible.find((b) => b.key === preferredKey) : undefined;
					return preferred?.id ?? visible[0]?.id ?? null;
				});
			})
			.catch((err) => {
				if (isAbortError(err) || controller.signal.aborted) return;
				const wrapped = toError(err);
				setError(wrapped.message);
				onError?.(wrapped);
			})
			.finally(() => {
				if (!controller.signal.aborted) setIsLoadingBuckets(false);
			});
		return () => controller.abort();
	}, [databaseId, initialBucketKey, lockedBucketKey, onError, transport]);

	const activeBucket = React.useMemo(
		() => buckets.find((b) => b.id === selectedBucketId) ?? null,
		[buckets, selectedBucketId],
	);

	React.useEffect(() => {
		if (!activeBucket) {
			setObjects([]);
			return;
		}
		const controller = new AbortController();
		setBusyBucketId(activeBucket.id);
		setError(null);
		transport
			.listObjects({
				databaseId,
				bucketId: activeBucket.id,
				query: query.trim() || undefined,
				sort,
				signal: controller.signal,
			})
			.then((loaded) => {
				if (controller.signal.aborted) return;
				setObjects(loaded.map((item) => mapDrawerSummary(item, activeBucket.id)));
			})
			.catch((err) => {
				if (isAbortError(err) || controller.signal.aborted) return;
				const wrapped = toError(err);
				setError(wrapped.message);
				onError?.(wrapped);
			})
			.finally(() => {
				if (!controller.signal.aborted) setBusyBucketId(null);
			});
		return () => controller.abort();
	}, [activeBucket, databaseId, onError, query, refreshToken, sort, transport]);

	const sortedObjects = React.useMemo(() => sortDrawerObjects(objects, sort), [objects, sort]);

	const handleCancelUpload = React.useCallback((id: string) => {
		const controller = controllersRef.current.get(id);
		controller?.abort();
		controllersRef.current.delete(id);
		setUploads((prev) => prev.filter((item) => item.id !== id));
	}, []);

	const handleDismissUpload = React.useCallback((id: string) => {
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
						anchor.target = '_blank';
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

	const handleSelectBucket = React.useCallback(
		(bucketId: string) => {
			if (bucketId === selectedBucketId) return;
			setSelectedBucketId(bucketId);
			setSelectedIds([]);
			setObjects([]);
		},
		[selectedBucketId],
	);

	return (
		<FilePickerDrawer
			buckets={buckets}
			selectedBucketId={selectedBucketId}
			onSelectBucket={handleSelectBucket}
			objects={sortedObjects}
			selectedIds={selectedIds}
			onSelectionChange={setSelectedIds}
			onObjectDragStart={onObjectDragStart}
			onObjectDragEnd={onObjectDragEnd}
			onSelectLink={onSelectLink}
			onOpenExternalLink={onOpenExternalLink}
			onOpenVideoLink={onOpenVideoLink}
			hideHeader={hideHeader}
			resolveObjectUrl={resolveObjectUrl}
			defaultView={defaultView}
			onViewChange={onViewChange}
			showViewSwitcher={showViewSwitcher}
			sort={sort}
			onSortChange={setSort}
			query={query}
			onQueryChange={setQuery}
			multiple={multiple}
			accept={accept}
			onUploadFiles={handleUploadFiles}
			uploads={uploads}
			onCancelUpload={handleCancelUpload}
			onDismissUpload={handleDismissUpload}
			onDownload={handleDownload}
			onDelete={allowDelete ? handleDelete : undefined}
			onConfirm={onSelect}
			onClose={onClose}
			onCancel={onCancel}
			isLoading={isLoadingBuckets || (busyBucketId !== null && objects.length === 0)}
			busyBucketId={busyBucketId}
			error={error}
			title={title}
			description={description}
			icon={icon}
			confirmLabel={confirmLabel}
			className={className}
		/>
	);
}
