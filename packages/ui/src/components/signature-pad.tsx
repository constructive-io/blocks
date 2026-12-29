'use client';

import * as React from 'react';
import { ImageUp, Keyboard, PenLine, RotateCcw } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Checkbox } from './checkbox';

export type SignatureMode = 'draw' | 'type' | 'image';
export type SignatureFontStyle = 'classic' | 'modern' | 'casual' | 'formal';

export interface SignatureValue {
	mode: SignatureMode;
	printedName?: string;
	svgPath?: string;
	text?: string;
	fontStyle?: SignatureFontStyle;
	imageUrl?: string;
	saved?: boolean;
	signedAt?: string;
}

export interface SignaturePadProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	/** Structured JSONB signature value (`null` when empty). */
	value?: SignatureValue | null;
	defaultValue?: SignatureValue | null;
	onChange?: (value: SignatureValue | null) => void;
	/** Enabled capture modes. Defaults to `['draw', 'type', 'image']`. */
	modes?: readonly SignatureMode[];
	/** Optional host upload handler (e.g. Constructive `storage` API) for `image` mode. */
	onUpload?: (file: File) => Promise<string>;
	/** Show an optional Print Name input below the pad. */
	showPrintName?: boolean;
	/** Show an optional "Save signature" checkbox below the pad. */
	showSaveToggle?: boolean;
	placeholder?: string;
	height?: number;
	disabled?: boolean;
}

const VIEWBOX_WIDTH = 480;
const VIEWBOX_HEIGHT = 140;

const FONT_STYLES: ReadonlyArray<{ id: SignatureFontStyle; label: string; fontFamily: string; fontStyle: string }> = [
	{
		id: 'classic',
		label: 'Classic script',
		fontFamily: "'Snell Roundhand', 'Brush Script MT', 'Segoe Script', cursive",
		fontStyle: 'normal',
	},
	{
		id: 'modern',
		label: 'Modern cursive',
		fontFamily: "'Segoe Script', 'Apple Chancery', 'Lucida Handwriting', cursive",
		fontStyle: 'normal',
	},
	{
		id: 'casual',
		label: 'Casual pen',
		fontFamily: "'Bradley Hand', 'Marker Felt', 'Comic Sans MS', cursive",
		fontStyle: 'normal',
	},
	{
		id: 'formal',
		label: 'Formal italic',
		fontFamily: "Georgia, 'Times New Roman', serif",
		fontStyle: 'italic',
	},
];

const MODE_META: Record<SignatureMode, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
	draw: { label: 'Draw', icon: PenLine },
	type: { label: 'Type', icon: Keyboard },
	image: { label: 'Image', icon: ImageUp },
};

function getFontConfig(style: SignatureFontStyle) {
	return FONT_STYLES.find((s) => s.id === style) ?? FONT_STYLES[0];
}

function roundCoord(n: number): number {
	return Math.round(n * 10) / 10;
}

function hasSignatureContent(val: SignatureValue | null | undefined): boolean {
	if (!val) return false;
	if (val.mode === 'draw') return Boolean(val.svgPath?.trim());
	if (val.mode === 'type') return Boolean(val.text?.trim());
	if (val.mode === 'image') return Boolean(val.imageUrl?.trim());
	return false;
}

export function SignaturePad({
	value,
	defaultValue = null,
	onChange,
	modes = ['draw', 'type', 'image'],
	onUpload,
	showPrintName = false,
	showSaveToggle = false,
	placeholder = 'Sign here',
	height = 140,
	disabled = false,
	className,
	...props
}: SignaturePadProps) {
	const [signature, setSignature] = useControllableState<SignatureValue | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const availableModes: readonly SignatureMode[] = modes.length > 0 ? modes : ['draw'];
	const [activeMode, setActiveMode] = React.useState<SignatureMode>(() =>
		signature?.mode && availableModes.includes(signature.mode) ? signature.mode : availableModes[0],
	);
	const [fontStyle, setFontStyle] = React.useState<SignatureFontStyle>(signature?.fontStyle ?? 'classic');
	const [printedName, setPrintedName] = React.useState<string>(signature?.printedName ?? '');
	const [saveChecked, setSaveChecked] = React.useState<boolean>(Boolean(signature?.saved));
	const [liveStroke, setLiveStroke] = React.useState<string>('');
	const [uploading, setUploading] = React.useState(false);
	const [uploadError, setUploadError] = React.useState<string | null>(null);

	const svgRef = React.useRef<SVGSVGElement | null>(null);
	const fileInputRef = React.useRef<HTMLInputElement | null>(null);
	const drawingRef = React.useRef(false);
	const hasDrawnRef = React.useRef(false);
	const liveStrokeRef = React.useRef('');

	React.useEffect(() => {
		if (signature?.mode && availableModes.includes(signature.mode)) {
			setActiveMode(signature.mode);
		}
		if (signature?.fontStyle) {
			setFontStyle(signature.fontStyle);
		}
		if (signature?.printedName !== undefined) {
			setPrintedName(signature.printedName);
		}
		if (signature?.saved !== undefined) {
			setSaveChecked(signature.saved);
		}
	}, [signature?.mode, signature?.fontStyle, signature?.printedName, signature?.saved]);

	const buildMetadata = (overrides?: Partial<SignatureValue>): Partial<SignatureValue> => {
		const meta: Partial<SignatureValue> = {
			signedAt: overrides?.signedAt ?? new Date().toISOString(),
		};
		const name = overrides?.printedName !== undefined ? overrides.printedName : printedName;
		if (showPrintName && name.trim()) {
			meta.printedName = name.trim();
		}
		const saved = overrides?.saved !== undefined ? overrides.saved : saveChecked;
		if (showSaveToggle) {
			meta.saved = saved;
		}
		return meta;
	};

	const getSvgPoint = (event: React.PointerEvent<SVGSVGElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();
		const width = rect.width || VIEWBOX_WIDTH;
		const rectHeight = rect.height || VIEWBOX_HEIGHT;
		const x = roundCoord(Math.max(0, Math.min(VIEWBOX_WIDTH, ((event.clientX - rect.left) / width) * VIEWBOX_WIDTH)));
		const y = roundCoord(
			Math.max(0, Math.min(VIEWBOX_HEIGHT, ((event.clientY - rect.top) / rectHeight) * VIEWBOX_HEIGHT)),
		);
		return { x, y };
	};

	const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
		if (disabled) return;
		event.currentTarget.setPointerCapture?.(event.pointerId);
		const pt = getSvgPoint(event);
		drawingRef.current = true;
		hasDrawnRef.current = false;
		const start = `M ${pt.x} ${pt.y}`;
		liveStrokeRef.current = start;
		setLiveStroke(start);
	};

	const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
		if (!drawingRef.current || disabled) return;
		const pt = getSvgPoint(event);
		hasDrawnRef.current = true;
		const next = `${liveStrokeRef.current} L ${pt.x} ${pt.y}`;
		liveStrokeRef.current = next;
		setLiveStroke(next);
	};

	const cancelStroke = () => {
		drawingRef.current = false;
		hasDrawnRef.current = false;
		liveStrokeRef.current = '';
		setLiveStroke('');
	};

	const finishStroke = () => {
		if (!drawingRef.current) return;
		drawingRef.current = false;
		const stroke = liveStrokeRef.current;
		const drew = hasDrawnRef.current;
		hasDrawnRef.current = false;
		liveStrokeRef.current = '';
		setLiveStroke('');
		if (!drew || !stroke) return;

		const existingPath = signature?.mode === 'draw' && signature.svgPath ? signature.svgPath : '';
		const combinedPath = existingPath ? `${existingPath} ${stroke}` : stroke;
		setSignature({
			mode: 'draw',
			svgPath: combinedPath,
			...buildMetadata(),
		});
	};

	const handleTypeChange = (nextText: string) => {
		if (disabled) return;
		if (!nextText.trim()) {
			if (signature?.mode === 'type') setSignature(null);
			return;
		}
		setSignature({
			mode: 'type',
			text: nextText,
			fontStyle,
			...buildMetadata(),
		});
	};

	const handleFontStyleChange = (nextStyle: SignatureFontStyle) => {
		setFontStyle(nextStyle);
		if (signature?.mode === 'type' && signature.text?.trim()) {
			setSignature({
				...signature,
				fontStyle: nextStyle,
				...buildMetadata({ signedAt: signature.signedAt }),
			});
		}
	};

	const handleImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file || disabled) return;
		setUploadError(null);
		setUploading(true);
		try {
			let imageUrl: string;
			if (onUpload) {
				imageUrl = await onUpload(file);
			} else {
				imageUrl = await new Promise<string>((resolve, reject) => {
					const reader = new FileReader();
					reader.onload = () => resolve(String(reader.result ?? ''));
					reader.onerror = () => reject(new Error('Could not read image file'));
					reader.readAsDataURL(file);
				});
			}
			setSignature({
				mode: 'image',
				imageUrl,
				...buildMetadata(),
			});
		} catch (err) {
			setUploadError(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			setUploading(false);
		}
	};

	const handlePrintedNameChange = (nextName: string) => {
		setPrintedName(nextName);
		if (hasSignatureContent(signature) && signature) {
			const { printedName: _removed, ...rest } = signature;
			setSignature({
				...rest,
				...buildMetadata({ printedName: nextName, signedAt: signature.signedAt }),
			});
		}
	};

	const handleSaveToggle = (checked: boolean) => {
		setSaveChecked(checked);
		if (hasSignatureContent(signature) && signature) {
			setSignature({
				...signature,
				...buildMetadata({ saved: checked, signedAt: signature.signedAt }),
			});
		}
	};

	const handleClear = () => {
		if (disabled) return;
		cancelStroke();
		setUploadError(null);
		setSignature(null);
	};

	const currentSvgPath = [signature?.mode === 'draw' ? signature.svgPath : '', liveStroke].filter(Boolean).join(' ');
	const currentTypedText = signature?.mode === 'type' ? (signature.text ?? '') : '';
	const currentImageUrl = signature?.mode === 'image' ? (signature.imageUrl ?? '') : '';
	const hasContent = hasSignatureContent(signature) || Boolean(liveStroke);
	const activeFont = getFontConfig(fontStyle);

	return (
		<div
			data-slot="signature-pad"
			data-mode={activeMode}
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			{availableModes.length > 1 && (
				<div className="flex items-center justify-between gap-2">
					<div
						role="tablist"
						aria-label="Signature mode"
						className="inline-flex h-9 items-center gap-0.5 rounded-lg border border-input bg-muted/40 p-0.5"
					>
						{availableModes.map((mode) => {
							const Icon = MODE_META[mode].icon;
							const selected = activeMode === mode;
							return (
								<button
									key={mode}
									type="button"
									role="tab"
									aria-selected={selected}
									disabled={disabled}
									onClick={() => setActiveMode(mode)}
									className={cn(
										'inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors outline-none',
										'focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
										selected
											? 'bg-background text-foreground shadow-2xs'
											: 'text-muted-foreground hover:text-foreground',
									)}
								>
									<Icon className="size-3.5" aria-hidden="true" />
									<span>{MODE_META[mode].label}</span>
								</button>
							);
						})}
					</div>

					{activeMode === 'type' && (
						<select
							aria-label="Signature style"
							disabled={disabled}
							value={fontStyle}
							onChange={(event) => handleFontStyleChange(event.target.value as SignatureFontStyle)}
							className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:bg-input/32"
						>
							{FONT_STYLES.map((style) => (
								<option key={style.id} value={style.id}>
									{style.label}
								</option>
							))}
						</select>
					)}
				</div>
			)}

			<div
				className="relative overflow-hidden rounded-lg border border-input bg-background shadow-2xs dark:bg-input/32"
				style={{ height }}
			>
				{activeMode === 'draw' && (
					<svg
						ref={svgRef}
						role="img"
						aria-label="Signature canvas"
						viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
						preserveAspectRatio="none"
						onPointerDown={handlePointerDown}
						onPointerMove={handlePointerMove}
						onPointerUp={finishStroke}
						onPointerCancel={cancelStroke}
						className="block size-full touch-none text-foreground cursor-crosshair select-none"
					>
						{currentSvgPath && (
							<path
								d={currentSvgPath}
								fill="none"
								stroke="currentColor"
								strokeWidth={2.5}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						)}
					</svg>
				)}

				{activeMode === 'type' && (
					<div className="flex size-full items-center px-4">
						<input
							type="text"
							aria-label="Typed signature"
							disabled={disabled}
							value={currentTypedText}
							placeholder="Type your signature"
							onChange={(event) => handleTypeChange(event.target.value)}
							style={{ fontFamily: activeFont.fontFamily, fontStyle: activeFont.fontStyle }}
							className="w-full bg-transparent text-3xl text-foreground outline-none placeholder:font-sans placeholder:text-sm placeholder:not-italic placeholder:text-subtle-foreground disabled:pointer-events-none"
						/>
					</div>
				)}

				{activeMode === 'image' && (
					<div className="flex size-full items-center justify-center p-3">
						<input
							ref={fileInputRef}
							type="file"
							aria-label="Upload signature image"
							accept="image/png,image/jpeg,image/webp,image/svg+xml"
							disabled={disabled || uploading}
							onChange={handleImageFile}
							className="sr-only"
						/>
						{currentImageUrl ? (
							<img
								src={currentImageUrl}
								alt="Uploaded signature"
								className="max-h-full max-w-full object-contain"
							/>
						) : (
							<button
								type="button"
								disabled={disabled || uploading}
								onClick={() => fileInputRef.current?.click()}
								className="inline-flex h-10 items-center gap-2 rounded-lg border border-dashed border-input px-4 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:pointer-events-none"
							>
								<ImageUp className="size-4" aria-hidden="true" />
								<span>{uploading ? 'Uploading…' : 'Upload signature image'}</span>
							</button>
						)}
					</div>
				)}

				{activeMode === 'draw' && !currentSvgPath && (
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
						<PenLine className="size-4 opacity-70" aria-hidden="true" />
						<span className="text-xs font-medium">{placeholder}</span>
					</div>
				)}

				{activeMode !== 'image' && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute right-4 bottom-5 left-4 border-b border-dashed border-border"
					/>
				)}
			</div>

			{uploadError && <p className="text-xs text-destructive">{uploadError}</p>}

			{(showPrintName || showSaveToggle) && (
				<div className="flex flex-wrap items-center justify-between gap-2.5">
					{showPrintName && (
						<label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
							<span className="shrink-0 font-medium">Print name</span>
							<input
								type="text"
								aria-label="Print name"
								disabled={disabled}
								value={printedName}
								placeholder="Full name"
								onChange={(event) => handlePrintedNameChange(event.target.value)}
								className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:bg-input/32"
							/>
						</label>
					)}
					{showSaveToggle && (
						<label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground select-none">
							<Checkbox
								aria-label="Save signature"
								checked={saveChecked}
								disabled={disabled}
								onCheckedChange={(checked) => handleSaveToggle(checked === true)}
							/>
							<span>Save signature</span>
						</label>
					)}
				</div>
			)}

			<div className="flex items-center justify-between text-xs text-muted-foreground">
				<span>
					{hasContent
						? activeMode === 'draw'
							? 'SVG signature captured'
							: activeMode === 'type'
								? 'Typed signature captured'
								: 'Image signature captured'
						: activeMode === 'draw'
							? 'Draw with mouse or touch'
							: activeMode === 'type'
								? 'Type your name and pick a style'
								: 'PNG, JPG, WebP, or SVG'}
				</span>
				<button
					type="button"
					disabled={disabled || !hasContent}
					onClick={handleClear}
					className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
				>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					<span>Clear</span>
				</button>
			</div>
		</div>
	);
}
