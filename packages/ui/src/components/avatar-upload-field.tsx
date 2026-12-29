'use client';

import * as React from 'react';
import { Camera, FolderOpen, Link2, Loader2, Trash2, Upload, User } from 'lucide-react';

import { cn } from '../lib/utils';

export type AvatarUploadSize = 'sm' | 'md' | 'lg';

export type AvatarUploadResult = string | { url: string };

export type AvatarUploadHandler = (
	file: File,
) => Promise<AvatarUploadResult> | AvatarUploadResult;

/** A file the host's picker returned. Its name, type and size are checked like an upload's. */
export interface AvatarFileChoice {
	url: string;
	name: string;
	type: string;
	size: number;
}

export interface AvatarChooseFileOptions {
	accept: string;
	/** The field's size limit, for pickers that can also upload. */
	maxSizeBytes?: number;
	/** Call when a file is chosen but not ready yet: the field shows its progress state until the promise settles. */
	onProcessing?: () => void;
}

/** Opens the host's file picker. Resolves null when the user cancels. */
export type AvatarChooseFileHandler = (options: AvatarChooseFileOptions) => Promise<AvatarFileChoice | null>;

/** Turns a stored value into a displayable image URL. */
export type AvatarUrlResolver = (
	value: string,
) => string | null | undefined | Promise<string | null | undefined>;

export interface AvatarUploadFieldProps {
	id?: string;
	name?: string;
	/** Current avatar URL or storage key. Empty default is `null`. */
	value?: string | null;
	onChange?: (value: string | null) => void;
	/**
	 * Injectable upload handler (e.g. Constructive Storage API upload).
	 * When omitted, falls back to a local object URL preview so the field works standalone.
	 */
	onUpload?: AvatarUploadHandler;
	/** Optional resolver to turn a stored key, path or file id into a displayable image URL. */
	resolveUrl?: AvatarUrlResolver;
	/** Shows a `Choose from Files` action that opens the host's file picker. */
	onChooseFile?: AvatarChooseFileHandler;
	/** Semantic circular avatar preview size. Defaults to `'md'`. */
	size?: AvatarUploadSize;
	/** Explicit 1-2 character initials shown when empty or when image fails to load. */
	initials?: string;
	/** Optional full name used to derive initials when `initials` is not provided. */
	fallbackName?: string;
	/** Accessible alt text for the avatar preview image. */
	alt?: string;
	/** Accepted file MIME types. Defaults to `'image/*'`. */
	accept?: string;
	/** Optional maximum file size in bytes. */
	maxSizeBytes?: number;
	/** Show the optional `Use External Link` toggle to paste an image URL directly. Defaults to `true`. */
	allowExternalUrl?: boolean;
	uploadLabel?: string;
	replaceLabel?: string;
	removeLabel?: string;
	chooseFileLabel?: string;
	externalUrlLabel?: string;
	externalUrlPlaceholder?: string;
	helperText?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

const SIZE_CLASSES: Record<AvatarUploadSize, { circle: string; text: string; icon: string }> = {
	sm: { circle: 'size-12', text: 'text-sm', icon: 'size-5' },
	md: { circle: 'size-16', text: 'text-base', icon: 'size-6' },
	lg: { circle: 'size-24', text: 'text-xl', icon: 'size-8' },
};

function computeInitials(explicit?: string, fallbackName?: string): string | null {
	if (explicit && explicit.trim()) {
		return explicit.trim().slice(0, 2).toUpperCase();
	}
	if (fallbackName && fallbackName.trim()) {
		const parts = fallbackName.trim().split(/\s+/).filter(Boolean);
		if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
		if (parts.length > 1) return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase();
	}
	return null;
}

const IMAGE_EXTENSIONS_BY_MIME: Record<string, readonly string[]> = {
	'image/png': ['.png'],
	'image/jpeg': ['.jpg', '.jpeg'],
	'image/webp': ['.webp'],
	'image/gif': ['.gif'],
	'image/avif': ['.avif'],
	'image/svg+xml': ['.svg'],
};

const ALL_COMMON_IMAGE_EXTENSIONS = Object.values(IMAGE_EXTENSIONS_BY_MIME).flat();

function matchesAccept(file: Pick<File, 'name' | 'type'>, accept: string): boolean {
	const tokens = accept
		.split(',')
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0 || tokens.includes('*/*')) return true;

	const mime = file.type.trim().toLowerCase();
	const name = file.name.trim().toLowerCase();

	return tokens.some((token) => {
		if (token.startsWith('.')) {
			return name.endsWith(token);
		}
		if (token.endsWith('/*')) {
			const prefix = token.slice(0, -1);
			if (mime) return mime.startsWith(prefix);
			if (prefix === 'image/') {
				return ALL_COMMON_IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
			}
			return false;
		}
		if (mime) return mime === token;
		const mappedExts = IMAGE_EXTENSIONS_BY_MIME[token];
		return mappedExts ? mappedExts.some((ext) => name.endsWith(ext)) : false;
	});
}

function isValidExternalImageUrl(raw: string): boolean {
	const trimmed = raw.trim();
	if (!trimmed) return false;
	if (trimmed.startsWith('/')) return true;
	if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed) || /^data:image\/svg\+xml/i.test(trimmed)) {
		return true;
	}
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === 'https:' || parsed.protocol === 'http:';
	} catch {
		return false;
	}
}

function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function describeFileProblem(
	file: Pick<File, 'name' | 'type' | 'size'>,
	accept: string,
	maxSizeBytes?: number,
): string | null {
	if (!matchesAccept(file, accept)) return 'Unsupported file type. Please choose an accepted image file.';
	if (maxSizeBytes && file.size > maxSizeBytes) return `Image must be ${formatBytes(maxSizeBytes)} or smaller.`;
	return null;
}

export function AvatarUploadField({
	id,
	name,
	value = null,
	onChange,
	onUpload,
	resolveUrl,
	onChooseFile,
	size = 'md',
	initials,
	fallbackName,
	alt,
	accept = 'image/*',
	maxSizeBytes,
	allowExternalUrl = true,
	uploadLabel = 'Upload photo',
	replaceLabel = 'Replace',
	removeLabel = 'Remove',
	chooseFileLabel = 'Choose from Files',
	externalUrlLabel = 'Use External Link',
	externalUrlPlaceholder = 'https://example.com/avatar.jpg',
	helperText = 'PNG, JPG, WebP · Click or drag & drop',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: AvatarUploadFieldProps) {
	const inputId = React.useId();
	const resolvedInputId = id ?? inputId;
	const fileInputRef = React.useRef<HTMLInputElement | null>(null);
	const objectUrlRef = React.useRef<string | null>(null);

	const [uploading, setUploading] = React.useState(false);
	const [dragging, setDragging] = React.useState(false);
	const [imageError, setImageError] = React.useState(false);
	const [localError, setLocalError] = React.useState<string | null>(null);
	const [showUrlInput, setShowUrlInput] = React.useState(false);
	const [urlDraft, setUrlDraft] = React.useState('');

	const interactive = !disabled && !readOnly && !uploading;
	const sizeSpec = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
	const normalizedValue = typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
	const resolution = React.useMemo(() => {
		if (!normalizedValue) return null;
		return resolveUrl ? (resolveUrl(normalizedValue) ?? normalizedValue) : normalizedValue;
	}, [normalizedValue, resolveUrl]);
	const [resolved, setResolved] = React.useState<{ from: unknown; url: string | null } | null>(null);

	React.useEffect(() => {
		if (!resolution || typeof resolution === 'string') return;
		let cancelled = false;
		const settle = (url: string | null) => {
			if (!cancelled) setResolved({ from: resolution, url });
		};
		resolution.then((url) => settle(url ?? null), () => settle(null));
		return () => {
			cancelled = true;
		};
	}, [resolution]);

	const displayUrl =
		typeof resolution === 'string' ? resolution : resolved?.from === resolution ? (resolved?.url ?? null) : null;

	React.useEffect(() => {
		setImageError(false);
	}, [displayUrl]);

	const revokeOwnedUrl = React.useCallback(() => {
		if (objectUrlRef.current && typeof URL !== 'undefined' && URL.revokeObjectURL) {
			URL.revokeObjectURL(objectUrlRef.current);
			objectUrlRef.current = null;
		}
	}, []);

	React.useEffect(() => revokeOwnedUrl, [revokeOwnedUrl]);

	const derivedInitials = computeInitials(initials, fallbackName);
	const resolvedAlt = alt ?? (fallbackName ? `${fallbackName} avatar` : 'Profile avatar');

	const handleFile = React.useCallback(
		async (file: File) => {
			if (!interactive) return;
			setLocalError(null);

			const problem = describeFileProblem(file, accept, maxSizeBytes);
			if (problem) {
				setLocalError(problem);
				return;
			}

			if (onUpload) {
				setUploading(true);
				try {
					const result = await onUpload(file);
					const nextUrl = typeof result === 'string' ? result : result?.url;
					if (!nextUrl || typeof nextUrl !== 'string') {
						throw new Error('Upload did not return a valid image URL.');
					}
					revokeOwnedUrl();
					setImageError(false);
					setShowUrlInput(false);
					onChange?.(nextUrl);
				} catch (err) {
					setLocalError(err instanceof Error ? err.message : 'Failed to upload image.');
				} finally {
					setUploading(false);
				}
				return;
			}

			revokeOwnedUrl();
			const url =
				typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : file.name;
			if (url.startsWith('blob:')) {
				objectUrlRef.current = url;
			}
			setImageError(false);
			setShowUrlInput(false);
			onChange?.(url);
		},
		[interactive, accept, maxSizeBytes, onUpload, revokeOwnedUrl, onChange],
	);

	const openFilePicker = React.useCallback(() => {
		if (!interactive) return;
		fileInputRef.current?.click();
	}, [interactive]);

	const handleChooseFile = React.useCallback(async () => {
		if (!interactive || !onChooseFile) return;
		setLocalError(null);
		try {
			const choice = await onChooseFile({ accept, maxSizeBytes, onProcessing: () => setUploading(true) });
			if (!choice) return;
			const problem = describeFileProblem(choice, accept, maxSizeBytes);
			if (problem) {
				setLocalError(problem);
				return;
			}
			revokeOwnedUrl();
			setImageError(false);
			setShowUrlInput(false);
			onChange?.(choice.url);
		} catch (err) {
			setLocalError(err instanceof Error ? err.message : 'Failed to use the chosen file.');
		} finally {
			setUploading(false);
		}
	}, [interactive, onChooseFile, accept, maxSizeBytes, revokeOwnedUrl, onChange]);

	const handleRemove = React.useCallback(() => {
		if (!interactive) return;
		revokeOwnedUrl();
		setLocalError(null);
		setImageError(false);
		onChange?.(null);
	}, [interactive, revokeOwnedUrl, onChange]);

	const handleApplyExternalUrl = React.useCallback(() => {
		if (!interactive) return;
		const trimmed = urlDraft.trim();
		if (!isValidExternalImageUrl(trimmed)) {
			setLocalError('Enter a valid http(s) or image URL.');
			return;
		}
		revokeOwnedUrl();
		setLocalError(null);
		setImageError(false);
		setShowUrlInput(false);
		setUrlDraft('');
		onChange?.(trimmed);
	}, [interactive, urlDraft, revokeOwnedUrl, onChange]);

	const handleDragOver = React.useCallback(
		(event: React.DragEvent) => {
			if (!interactive) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = 'copy';
			if (!dragging) setDragging(true);
		},
		[interactive, dragging],
	);

	const handleDragLeave = React.useCallback((event: React.DragEvent) => {
		if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
		setDragging(false);
	}, []);

	const handleDrop = React.useCallback(
		(event: React.DragEvent) => {
			event.preventDefault();
			setDragging(false);
			if (!interactive) return;
			const file = event.dataTransfer.files?.[0];
			if (file) {
				void handleFile(file);
			}
		},
		[interactive, handleFile],
	);

	const hasImage = Boolean(displayUrl && !imageError);

	return (
		<div
			data-slot="avatar-upload-field"
			data-size={size}
			data-dragging={dragging || undefined}
			onDragOver={handleDragOver}
			onDragLeave={handleDragLeave}
			onDrop={handleDrop}
			className={cn(
				'flex w-full min-w-0 items-center gap-4 rounded-xl border border-input bg-background p-3 text-foreground shadow-2xs transition-[border-color,box-shadow,background-color] dark:bg-input/24',
				dragging && 'border-foreground/50 bg-accent/50 ring-2 ring-foreground/20',
				invalid && 'border-destructive/80 ring-2 ring-destructive/15',
				readOnly && !disabled && 'bg-muted/45 shadow-none dark:bg-muted/25',
				disabled && 'cursor-not-allowed bg-muted/40 opacity-64 shadow-none dark:bg-muted/20',
				className,
			)}
		>
			<input
				ref={fileInputRef}
				id={resolvedInputId}
				name={name}
				type="file"
				accept={accept}
				disabled={disabled || readOnly || uploading}
				aria-invalid={invalid || undefined}
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = '';
					if (file) {
						void handleFile(file);
					}
				}}
				className="sr-only"
			/>

			<button
				type="button"
				disabled={disabled || readOnly || uploading}
				onClick={openFilePicker}
				aria-label={hasImage ? `${replaceLabel} profile photo` : `${uploadLabel}`}
				className={cn(
					'group relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full transition-[transform,box-shadow,border-color] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none',
					sizeSpec.circle,
					hasImage
						? 'bg-muted ring-1 ring-black/10 dark:ring-white/15'
						: 'border border-dashed border-border bg-muted/80 text-foreground/80 hover:border-foreground/40 hover:bg-accent/70 dark:bg-muted/50',
				)}
			>
				{hasImage ? (
					<img
						src={displayUrl!}
						alt={resolvedAlt}
						onError={() => setImageError(true)}
						className="size-full rounded-full object-cover"
					/>
				) : derivedInitials ? (
					<span aria-hidden="true" className={cn('font-semibold tracking-tight select-none', sizeSpec.text)}>
						{derivedInitials}
					</span>
				) : (
					<User aria-hidden="true" className={cn('text-muted-foreground', sizeSpec.icon)} />
				)}

				{uploading ? (
					<span className="absolute inset-0 flex items-center justify-center rounded-full bg-background/75 backdrop-blur-[1px]">
						<Loader2 aria-hidden="true" className="size-5 animate-spin text-foreground" />
					</span>
				) : (
					interactive && (
						<span
							aria-hidden="true"
							className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
						>
							<Camera className="size-4" />
						</span>
					)
				)}
			</button>

			<div className="flex min-w-0 flex-1 flex-col gap-2">
				<div className="flex flex-wrap items-center gap-1.5">
					{normalizedValue ? (
						<>
							<button
								type="button"
								disabled={!interactive}
								onClick={openFilePicker}
								className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50 dark:bg-input/32 dark:hover:bg-accent"
							>
								<Upload aria-hidden="true" className="size-3.5" />
								<span>{replaceLabel}</span>
							</button>
							<button
								type="button"
								disabled={!interactive}
								onClick={handleRemove}
								className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-transparent bg-muted px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
							>
								<Trash2 aria-hidden="true" className="size-3.5" />
								<span>{removeLabel}</span>
							</button>
						</>
					) : (
						<button
							type="button"
							disabled={!interactive}
							onClick={openFilePicker}
							className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-medium text-background shadow-2xs transition-colors hover:bg-foreground/90 disabled:pointer-events-none disabled:opacity-50"
						>
							<Upload aria-hidden="true" className="size-3.5" />
							<span>{uploading ? 'Uploading…' : uploadLabel}</span>
						</button>
					)}

					{onChooseFile && !disabled && !readOnly && (
						<button
							type="button"
							disabled={uploading}
							onClick={() => void handleChooseFile()}
							className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50 dark:bg-input/24"
						>
							<FolderOpen aria-hidden="true" className="size-3.5" />
							<span>{chooseFileLabel}</span>
						</button>
					)}

					{allowExternalUrl && !disabled && !readOnly && (
						<button
							type="button"
							disabled={uploading}
							aria-expanded={showUrlInput}
							onClick={() => {
								setLocalError(null);
								setShowUrlInput((prev) => {
									const next = !prev;
									if (next && normalizedValue && !normalizedValue.startsWith('blob:')) {
										setUrlDraft(normalizedValue);
									} else if (!next) {
										setUrlDraft('');
									}
									return next;
								});
							}}
							className={cn(
								'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
								showUrlInput
									? 'border-foreground/30 bg-accent text-foreground'
									: 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground dark:bg-input/24',
							)}
						>
							<Link2 aria-hidden="true" className="size-3.5" />
							<span>{externalUrlLabel}</span>
						</button>
					)}
				</div>

				{showUrlInput && allowExternalUrl && !disabled && !readOnly && (
					<div className="flex items-center gap-1.5">
						<input
							type="url"
							value={urlDraft}
							onChange={(event) => {
								setUrlDraft(event.target.value);
								if (localError) setLocalError(null);
							}}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									handleApplyExternalUrl();
								} else if (event.key === 'Escape') {
									event.preventDefault();
									setShowUrlInput(false);
									setLocalError(null);
								}
							}}
							placeholder={externalUrlPlaceholder}
							aria-label="External avatar URL"
							className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25 dark:bg-input/32"
						/>
						<button
							type="button"
							onClick={handleApplyExternalUrl}
							className="inline-flex h-8 shrink-0 items-center rounded-lg bg-foreground px-2.5 text-xs font-medium text-background transition-colors hover:bg-foreground/90"
						>
							Apply
						</button>
					</div>
				)}

				{localError ? (
					<p role="alert" className="text-xs text-destructive">
						{localError}
					</p>
				) : (
					<p className="truncate text-xs text-muted-foreground">
						{uploading ? 'Uploading image…' : helperText}
					</p>
				)}
			</div>
		</div>
	);
}
