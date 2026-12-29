'use client';

import * as React from 'react';
import { AudioLines, Link2, Mic, RefreshCw, Square, Upload, X } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface AudioUploadValue {
	name: string;
	url: string;
	size?: number;
	type?: string;
	duration?: number;
	source?: 'upload' | 'recording' | 'external';
}

export interface AudioUploadFieldProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	id?: string;
	name?: string;
	value?: AudioUploadValue | null;
	defaultValue?: AudioUploadValue | null;
	onChange?: (value: AudioUploadValue | null) => void;
	/** Optional host upload hook (e.g. Constructive `storage` API). */
	onUpload?: (file: File) => Promise<string | AudioUploadValue>;
	/** Enable optional in-browser MediaRecorder microphone recording. Defaults to `true`. */
	allowRecord?: boolean;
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
			if (mime) {
				if (mime.startsWith(prefix)) return true;
				if (prefix === 'audio/' && (mime === 'video/webm' || mime === 'application/ogg')) {
					return true;
				}
				return false;
			}
			if (prefix === 'audio/') return /\.(mp3|wav|m4a|ogg|oga|webm|flac|aac)$/.test(name);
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

export function AudioUploadField({
	id,
	name,
	value,
	defaultValue = null,
	onChange,
	onUpload,
	allowRecord = true,
	allowExternalLink = true,
	accept = 'audio/*',
	maxSizeBytes,
	placeholder = 'Drag and drop your audio',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: AudioUploadFieldProps) {
	const [current, setCurrent] = useControllableState<AudioUploadValue | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [isDragging, setIsDragging] = React.useState(false);
	const [uploading, setUploading] = React.useState(false);
	const [recording, setRecording] = React.useState(false);
	const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
	const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
	const [linkMode, setLinkMode] = React.useState(false);
	const [linkInput, setLinkInput] = React.useState('');

	const fallbackId = React.useId();
	const inputId = id ?? fallbackId;
	const inputRef = React.useRef<HTMLInputElement | null>(null);
	const objectUrlRef = React.useRef<string | null>(null);
	const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
	const mediaStreamRef = React.useRef<MediaStream | null>(null);
	const chunksRef = React.useRef<Blob[]>([]);
	const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
	const recordStartRef = React.useRef<number>(0);
	const mountedRef = React.useRef(true);

	const locked = disabled || readOnly;

	const revokeOwnedUrl = React.useCallback(() => {
		if (objectUrlRef.current && typeof URL !== 'undefined' && URL.revokeObjectURL) {
			URL.revokeObjectURL(objectUrlRef.current);
			objectUrlRef.current = null;
		}
	}, []);

	const stopStreamAndTimer = React.useCallback(() => {
		if (timerRef.current) {
			clearInterval(timerRef.current);
			timerRef.current = null;
		}
		if (mediaStreamRef.current) {
			for (const track of mediaStreamRef.current.getTracks()) {
				track.stop();
			}
			mediaStreamRef.current = null;
		}
		mediaRecorderRef.current = null;
	}, []);

	React.useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			stopStreamAndTimer();
			revokeOwnedUrl();
		};
	}, [stopStreamAndTimer, revokeOwnedUrl]);

	const processFile = React.useCallback(
		async (file: File | undefined, source: 'upload' | 'recording', knownDuration?: number) => {
			if (!file || locked) return;
			setErrorMessage(null);

			if (source === 'upload' && !matchesAccept(file, accept)) {
				setErrorMessage('Please select a valid audio file.');
				return;
			}

			if (maxSizeBytes && file.size > maxSizeBytes) {
				setErrorMessage(`Audio exceeds maximum size of ${formatBytes(maxSizeBytes)}.`);
				return;
			}

			if (onUpload) {
				setUploading(true);
				try {
					const result = await onUpload(file);
					revokeOwnedUrl();
					const nextValue: AudioUploadValue =
						typeof result === 'string'
							? {
									name: file.name,
									url: result,
									size: file.size,
									type: file.type || undefined,
									duration: knownDuration,
									source,
								}
							: {
									name: result.name || file.name,
									url: result.url,
									size: result.size ?? file.size,
									type: result.type ?? (file.type || undefined),
									duration: result.duration ?? knownDuration,
									source: result.source ?? source,
								};
					setCurrent(nextValue);
				} catch (err) {
					setErrorMessage(err instanceof Error ? err.message : 'Audio upload failed.');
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
				duration: knownDuration,
				source,
			});
		},
		[accept, locked, maxSizeBytes, onUpload, revokeOwnedUrl, setCurrent],
	);

	const startRecording = async () => {
		if (locked || uploading || recording) return;
		setErrorMessage(null);

		if (
			typeof navigator === 'undefined' ||
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === 'undefined'
		) {
			setErrorMessage('Microphone recording is not supported in this browser.');
			return;
		}

		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			if (!mountedRef.current) {
				for (const track of stream.getTracks()) {
					track.stop();
				}
				return;
			}
			mediaStreamRef.current = stream;
			chunksRef.current = [];
			const recorder = new MediaRecorder(stream);
			mediaRecorderRef.current = recorder;

			recorder.ondataavailable = (event) => {
				if (event.data && event.data.size > 0) {
					chunksRef.current.push(event.data);
				}
			};

			recorder.onstop = () => {
				const durationSecs = Math.max(
					0.1,
					Math.round(((Date.now() - recordStartRef.current) / 1000) * 10) / 10,
				);
				const mimeType = recorder.mimeType || 'audio/webm';
				const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
				const blob = new Blob(chunksRef.current, { type: mimeType });
				const file = new File([blob], `recording-${Date.now()}.${ext}`, { type: mimeType });
				stopStreamAndTimer();
				setRecording(false);
				setElapsedSeconds(0);
				void processFile(file, 'recording', durationSecs);
			};

			recordStartRef.current = Date.now();
			setElapsedSeconds(0);
			setRecording(true);
			recorder.start();

			timerRef.current = setInterval(() => {
				setElapsedSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
			}, 250);
		} catch (err) {
			stopStreamAndTimer();
			setRecording(false);
			setErrorMessage(
				err instanceof Error ? err.message : 'Unable to access microphone.',
			);
		}
	};

	const stopRecording = () => {
		const recorder = mediaRecorderRef.current;
		if (recorder && recorder.state !== 'inactive') {
			recorder.stop();
		} else {
			stopStreamAndTimer();
			setRecording(false);
			setElapsedSeconds(0);
		}
	};

	const handleClear = () => {
		if (locked) return;
		revokeOwnedUrl();
		setErrorMessage(null);
		setLinkMode(false);
		setLinkInput('');
		setCurrent(null);
	};

	const handleSubmitExternalLink = () => {
		if (locked) return;
		const parsed = parseExternalUrl(linkInput);
		if (!parsed) {
			setErrorMessage('Enter a valid http:// or https:// URL.');
			return;
		}
		revokeOwnedUrl();
		setErrorMessage(null);
		setLinkMode(false);
		setLinkInput('');
		setCurrent({ name: parsed.name, url: parsed.url, source: 'external' });
	};

	const sizeLabel = formatBytes(current?.size);
	const durationLabel = formatDuration(current?.duration);

	return (
		<div
			data-slot="audio-upload-field"
			data-recording={recording ? '' : undefined}
			data-disabled={disabled ? '' : undefined}
			aria-invalid={invalid || Boolean(errorMessage) || undefined}
			className={cn('w-full space-y-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<input
				ref={inputRef}
				id={inputId}
				name={name}
				type="file"
				accept={accept}
				disabled={locked || uploading || recording}
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = '';
					void processFile(file, 'upload');
				}}
				className="sr-only"
			/>

			{recording ? (
				<div className="flex items-center justify-between gap-3 rounded-lg border border-foreground/40 bg-muted/35 px-3.5 py-3 dark:bg-card/60">
					<div className="flex items-center gap-2.5">
						<span className="relative flex size-2.5">
							<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
							<span className="relative inline-flex size-2.5 rounded-full bg-red-600" />
						</span>
						<span className="text-sm font-medium text-foreground">Recording audio</span>
						<span className="font-mono text-xs tabular-nums text-muted-foreground">
							{formatDuration(elapsedSeconds) ?? '0:00'}
						</span>
					</div>
					<button
						type="button"
						onClick={stopRecording}
						className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90"
					>
						<Square aria-hidden="true" className="size-3 fill-current" />
						<span>Stop</span>
					</button>
				</div>
			) : current ? (
				<div
					className={cn(
						'space-y-2.5 rounded-lg border border-border bg-background p-3 dark:bg-card/40',
						(invalid || errorMessage) && 'border-destructive/80',
					)}
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2">
							<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground">
								<AudioLines aria-hidden="true" className="size-4" />
							</span>
							<div className="min-w-0">
								<p className="truncate text-sm font-medium text-foreground">{current.name}</p>
								<p className="text-xs text-muted-foreground">
									{[
										current.source === 'recording'
											? 'Recorded'
											: current.source === 'external'
												? 'External link'
												: null,
										sizeLabel,
										durationLabel,
									]
										.filter(Boolean)
										.join(' · ') || 'Audio file'}
								</p>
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

					{current.url && (
						<audio
							src={current.url}
							controls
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
							className="h-9 w-full"
						/>
					)}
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
						void processFile(event.dataTransfer.files?.[0], 'upload');
					}}
					className={cn(
						'flex min-h-[7.5rem] w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-input bg-muted/20 px-4 py-5 text-center transition-colors dark:bg-input/20',
						!locked && !uploading && 'hover:border-foreground/35 hover:bg-muted/35',
						isDragging && 'border-foreground bg-muted/50',
						(invalid || errorMessage) && 'border-destructive/80',
						locked && 'cursor-not-allowed',
					)}
				>
					<span className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground dark:bg-card/60">
						{uploading ? (
							<Upload aria-hidden="true" className="size-4 animate-pulse" />
						) : (
							<AudioLines aria-hidden="true" className="size-4" />
						)}
					</span>
					<span className="text-sm font-medium text-foreground">
						{uploading ? 'Uploading audio…' : placeholder}
					</span>
					<span className="text-xs text-muted-foreground">
						MP3, WAV, OGG, or M4A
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
									if (errorMessage) setErrorMessage(null);
								}}
								onKeyDown={(event) => {
									if (event.key === 'Enter') {
										event.preventDefault();
										handleSubmitExternalLink();
									} else if (event.key === 'Escape') {
										setLinkMode(false);
										setLinkInput('');
										setErrorMessage(null);
									}
								}}
								placeholder="https://example.com/audio.mp3"
								aria-label="External audio URL"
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
									setErrorMessage(null);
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
											setErrorMessage(null);
											setLinkMode(true);
										}}
										className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
									>
										<Link2 aria-hidden="true" className="size-3.5" />
										<span>Use External Link</span>
									</button>
								)}
								{allowRecord && (
									<button
										type="button"
										onClick={() => void startRecording()}
										className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
									>
										<Mic aria-hidden="true" className="size-3.5" />
										<span>Record Audio</span>
									</button>
								)}
							</div>
						)
					)}
				</div>
			)}

			{errorMessage && (
				<p role="alert" className="text-xs text-destructive">
					{errorMessage}
				</p>
			)}
		</div>
	);
}
