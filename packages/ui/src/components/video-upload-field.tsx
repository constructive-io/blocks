'use client';

import * as React from 'react';
import { Film, Link2, RefreshCw, Upload, X } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface VideoUploadValue {
	name: string;
	url: string;
	size?: number;
	type?: string;
	duration?: number;
	source?: 'upload' | 'external';
}

export interface VideoUploadFieldProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	id?: string;
	name?: string;
	value?: VideoUploadValue | null;
	defaultValue?: VideoUploadValue | null;
	onChange?: (value: VideoUploadValue | null) => void;
	/** Optional host upload hook (e.g. Constructive `storage` API). */
	onUpload?: (file: File) => Promise<string | VideoUploadValue>;
	/** Show a "Use External Link" option alongside browsing local files. Defaults to `true`. */
	allowExternalLink?: boolean;
	accept?: string;
	maxSizeBytes?: number;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

function matchesAccept(file: File, accept: string | undefined): boolean {
	if (!accept || !accept.trim()) return true;
	const tokens = accept
		.split(',')
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0) return true;
	const mime = (file.type || '').toLowerCase();
	const name = file.name.toLowerCase();
	return tokens.some((token) => {
		if (token === '*/*') return true;
		if (token.startsWith('.')) return name.endsWith(token);
		if (token.endsWith('/*')) {
			const prefix = token.slice(0, -1);
			if (mime) return mime.startsWith(prefix);
			if (prefix === 'video/') return /\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi)$/.test(name);
			return false;
		}
		return mime === token;
	});
}

function parseExternalUrl(raw: string): { url: string; name: string } | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
		const segment = parsed.pathname.split('/').filter(Boolean).pop();
		const name = segment ? decodeURIComponent(segment) : parsed.hostname;
		return { url: parsed.toString(), name };
	} catch {
		return null;
	}
}

function formatBytes(bytes?: number): string | null {
	if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return null;
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds?: number): string | null {
	if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return null;
	const rounded = Math.round(seconds);
	const mins = Math.floor(rounded / 60);
	const secs = rounded % 60;
	return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VideoUploadField({
	id,
	name,
	value,
	defaultValue = null,
	onChange,
	onUpload,
	allowExternalLink = true,
	accept = 'video/*',
	maxSizeBytes,
	placeholder = 'Drag and drop your video',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: VideoUploadFieldProps) {
	const [current, setCurrent] = useControllableState<VideoUploadValue | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [isDragging, setIsDragging] = React.useState(false);
	const [uploading, setUploading] = React.useState(false);
	const [uploadError, setUploadError] = React.useState<string | null>(null);
	const [linkMode, setLinkMode] = React.useState(false);
	const [linkInput, setLinkInput] = React.useState('');

	const fallbackId = React.useId();
	const inputId = id ?? fallbackId;
	const inputRef = React.useRef<HTMLInputElement | null>(null);
	const objectUrlRef = React.useRef<string | null>(null);

	const locked = disabled || readOnly;

	const revokeOwnedUrl = React.useCallback(() => {
		if (objectUrlRef.current && typeof URL !== 'undefined' && URL.revokeObjectURL) {
			URL.revokeObjectURL(objectUrlRef.current);
			objectUrlRef.current = null;
		}
	}, []);

	React.useEffect(() => revokeOwnedUrl, [revokeOwnedUrl]);

	const processFile = async (file: File | undefined) => {
		if (!file || locked) return;
		setUploadError(null);

		if (!matchesAccept(file, accept)) {
			setUploadError('Please select a valid video file.');
			return;
		}

		if (maxSizeBytes && file.size > maxSizeBytes) {
			setUploadError(`Video exceeds maximum size of ${formatBytes(maxSizeBytes)}.`);
			return;
		}

		if (onUpload) {
			setUploading(true);
			try {
				const result = await onUpload(file);
				revokeOwnedUrl();
				const nextValue: VideoUploadValue =
					typeof result === 'string'
						? { name: file.name, url: result, size: file.size, type: file.type || undefined, source: 'upload' }
						: {
								name: result.name || file.name,
								url: result.url,
								size: result.size ?? file.size,
								type: result.type ?? (file.type || undefined),
								duration: result.duration,
								source: result.source ?? 'upload',
							};
				setCurrent(nextValue);
			} catch (err) {
				setUploadError(err instanceof Error ? err.message : 'Video upload failed.');
			} finally {
				setUploading(false);
			}
			return;
		}

		revokeOwnedUrl();
		const url =
			typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
		if (url) objectUrlRef.current = url;
		setCurrent({
			name: file.name,
			url,
			size: file.size,
			type: file.type || undefined,
			source: 'upload',
		});
	};

	const handleClear = () => {
		if (locked) return;
		revokeOwnedUrl();
		setUploadError(null);
		setLinkMode(false);
		setLinkInput('');
		setCurrent(null);
	};

	const handleSubmitExternalLink = () => {
		if (locked) return;
		const parsed = parseExternalUrl(linkInput);
		if (!parsed) {
			setUploadError('Enter a valid http:// or https:// URL.');
			return;
		}
		revokeOwnedUrl();
		setUploadError(null);
		setLinkMode(false);
		setLinkInput('');
		setCurrent({ name: parsed.name, url: parsed.url, source: 'external' });
	};

	const sizeLabel = formatBytes(current?.size);
	const durationLabel = formatDuration(current?.duration);

	return (
		<div
			data-slot="video-upload-field"
			data-disabled={disabled ? '' : undefined}
			aria-invalid={invalid || Boolean(uploadError) || undefined}
			className={cn('w-full space-y-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<input
				ref={inputRef}
				id={inputId}
				name={name}
				type="file"
				accept={accept}
				disabled={locked || uploading}
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = '';
					void processFile(file);
				}}
				className="sr-only"
			/>

			{current ? (
				<div
					className={cn(
						'overflow-hidden rounded-lg border border-border bg-background dark:bg-card/40',
						(invalid || uploadError) && 'border-destructive/80',
					)}
				>
					{current.url ? (
						<video
							src={current.url}
							controls
							playsInline
							preload="metadata"
							aria-label={current.name}
							onLoadedMetadata={(event) => {
								const dur = event.currentTarget.duration;
								if (
									Number.isFinite(dur) &&
									dur > 0 &&
									(current.duration === undefined || Math.abs(current.duration - dur) > 0.5)
								) {
									setCurrent({ ...current, duration: Math.round(dur * 10) / 10 });
								}
							}}
							className="max-h-64 w-full bg-black object-contain"
						/>
					) : (
						<div className="flex h-36 items-center justify-center bg-muted/35 text-muted-foreground">
							<Film aria-hidden="true" className="size-6" />
						</div>
					)}

					<div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
						<div className="flex min-w-0 items-center gap-2">
							<Film aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
							<div className="min-w-0">
								<p className="truncate text-sm font-medium text-foreground">{current.name}</p>
								{(current.source === 'external' || sizeLabel || durationLabel) && (
									<p className="text-xs text-muted-foreground">
										{[
											current.source === 'external' ? 'External link' : null,
											sizeLabel,
											durationLabel,
										]
											.filter(Boolean)
											.join(' · ')}
									</p>
								)}
							</div>
						</div>

						{!locked && (
							<div className="flex items-center gap-1">
								<button
									type="button"
									disabled={uploading}
									onClick={() => inputRef.current?.click()}
									className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
								>
									<RefreshCw aria-hidden="true" className="size-3" />
									<span>Replace</span>
								</button>
								<button
									type="button"
									aria-label={`Remove ${current.name}`}
									disabled={uploading}
									onClick={handleClear}
									className="inline-flex size-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground dark:bg-card/60"
								>
									<X aria-hidden="true" className="size-3.5" />
								</button>
							</div>
						)}
					</div>
				</div>
			) : (
				<div
					onDragOver={(event) => {
						if (locked || uploading) return;
						event.preventDefault();
						setIsDragging(true);
					}}
					onDragLeave={() => setIsDragging(false)}
					onDrop={(event) => {
						setIsDragging(false);
						if (locked || uploading) return;
						event.preventDefault();
						void processFile(event.dataTransfer.files?.[0]);
					}}
					className={cn(
						'flex min-h-[7.5rem] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-muted/20 px-4 py-5 text-center transition-colors dark:bg-input/20',
						!locked && !uploading && 'hover:border-foreground/35 hover:bg-muted/35',
						isDragging && 'border-foreground bg-muted/50',
						(invalid || uploadError) && 'border-destructive/80',
						locked && 'cursor-not-allowed',
					)}
				>
					<span className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground dark:bg-card/60">
						{uploading ? (
							<Upload aria-hidden="true" className="size-4 animate-pulse" />
						) : (
							<Film aria-hidden="true" className="size-4" />
						)}
					</span>
					<span className="text-sm font-medium text-foreground">
						{uploading ? 'Uploading video…' : placeholder}
					</span>
					<span className="text-xs text-muted-foreground">
						MP4, WebM, or MOV
						{maxSizeBytes ? ` · up to ${formatBytes(maxSizeBytes)}` : ''}
					</span>

					{linkMode ? (
						<div className="mt-1 flex w-full max-w-md items-center gap-1.5">
							<input
								type="url"
								value={linkInput}
								disabled={locked}
								onChange={(event) => {
									setLinkInput(event.target.value);
									if (uploadError) setUploadError(null);
								}}
								onKeyDown={(event) => {
									if (event.key === 'Enter') {
										event.preventDefault();
										handleSubmitExternalLink();
									} else if (event.key === 'Escape') {
										setLinkMode(false);
										setLinkInput('');
										setUploadError(null);
									}
								}}
								placeholder="https://example.com/video.mp4"
								aria-label="External video URL"
								className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
							/>
							<button
								type="button"
								disabled={locked}
								onClick={handleSubmitExternalLink}
								className="inline-flex h-8 shrink-0 items-center rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
							>
								Add Link
							</button>
							<button
								type="button"
								onClick={() => {
									setLinkMode(false);
									setLinkInput('');
									setUploadError(null);
								}}
								className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground dark:bg-card/60"
							>
								Cancel
							</button>
						</div>
					) : (
						!locked &&
						!uploading && (
							<div className="mt-1 flex flex-wrap items-center justify-center gap-2">
								<button
									type="button"
									onClick={() => inputRef.current?.click()}
									className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
								>
									<Upload aria-hidden="true" className="size-3.5" />
									<span>Browse Computer</span>
								</button>
								{allowExternalLink && (
									<button
										type="button"
										onClick={() => {
											setUploadError(null);
											setLinkMode(true);
										}}
										className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
									>
										<Link2 aria-hidden="true" className="size-3.5" />
										<span>Use External Link</span>
									</button>
								)}
							</div>
						)
					)}
				</div>
			)}

			{uploadError && (
				<p role="alert" className="text-xs text-destructive">
					{uploadError}
				</p>
			)}
		</div>
	);
}
