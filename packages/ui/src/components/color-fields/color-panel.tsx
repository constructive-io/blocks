'use client';

import * as React from 'react';
import { Check, Copy, Pipette } from 'lucide-react';

import { cn } from '../../lib/utils';
import {
	CHECKERBOARD,
	ColorChip,
	DEFAULT_COLOR_SWATCHES,
	DraftInput,
	readHexDraft,
	SwatchRadios,
} from './color-parts';
import {
	clamp,
	COLOR_FORMATS,
	formatColor,
	hslToHsv,
	hsvToHsl,
	hsvToRgb,
	parseHsva,
	rgbToHsv,
	toHex,
	type ColorFormat,
	type HsvaColor,
} from './color-utils';

/** Where the controls rest while no color is chosen, so the first drag lands on a visible color. */
const RESTING_COLOR: HsvaColor = { h: 217, s: 0.76, v: 0.96, a: 1 };

const HUE_TRACK = 'linear-gradient(to right, #f00, #ff0 16.67%, #0f0 33.33%, #0ff 50%, #00f 66.67%, #f0f 83.33%, #f00)';

const THUMB_CLASS =
	'pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_1px_3px_rgb(0_0_0/0.35)]';

const ICON_BUTTON_CLASS =
	'inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-input bg-background text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/32';

/** Reports the pointer as 0-1 fractions of the element for the length of a press. */
function usePointerFraction(onMove: (x: number, y: number) => void, disabled?: boolean) {
	const activePointer = React.useRef<number | null>(null);

	const report = (event: React.PointerEvent<HTMLElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return;
		onMove(clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height));
	};
	const release = (event: React.PointerEvent<HTMLElement>) => {
		if (activePointer.current === event.pointerId) activePointer.current = null;
	};

	return {
		onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
			if (disabled || event.button !== 0 || activePointer.current !== null) return;
			event.preventDefault();
			activePointer.current = event.pointerId;
			event.currentTarget.setPointerCapture?.(event.pointerId);
			event.currentTarget.focus({ preventScroll: true });
			report(event);
		},
		onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
			if (!disabled && activePointer.current === event.pointerId) report(event);
		},
		onPointerUp: release,
		onPointerCancel: release,
		onLostPointerCapture: release,
	};
}

const TRACK_FOCUS_CLASS =
	'touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function ColorArea({
	color,
	empty,
	onChange,
	disabled,
}: {
	color: HsvaColor;
	empty: boolean;
	onChange: (next: Pick<HsvaColor, 's' | 'v'>) => void;
	disabled?: boolean;
}) {
	const pointer = usePointerFraction((x, y) => onChange({ s: x, v: 1 - y }), disabled);

	return (
		<div
			dir="ltr"
			role="slider"
			tabIndex={disabled ? -1 : 0}
			aria-label="Saturation and brightness"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(color.s * 100)}
			aria-valuetext={
				empty ? 'No color' : `Saturation ${Math.round(color.s * 100)}%, brightness ${Math.round(color.v * 100)}%`
			}
			aria-disabled={disabled || undefined}
			data-slot="color-area"
			{...pointer}
			onKeyDown={(event) => {
				if (disabled) return;
				const step = event.shiftKey ? 0.1 : 0.01;
				const moves: Record<string, [number, number]> = {
					ArrowLeft: [-step, 0],
					ArrowRight: [step, 0],
					ArrowUp: [0, step],
					ArrowDown: [0, -step],
				};
				const move = moves[event.key];
				if (!move) return;
				event.preventDefault();
				onChange({ s: clamp(color.s + move[0]), v: clamp(color.v + move[1]) });
			}}
			className={cn('relative h-36 w-full rounded-md', TRACK_FOCUS_CLASS, disabled ? 'cursor-not-allowed' : 'cursor-crosshair')}
			style={{
				background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${color.h} 100% 50%)`,
			}}
		>
			<span
				aria-hidden="true"
				className={cn(THUMB_CLASS, empty && 'opacity-0')}
				style={{ left: `${color.s * 100}%`, top: `${(1 - color.v) * 100}%`, backgroundColor: toHex({ ...color, a: 1 }) }}
			/>
		</div>
	);
}

function ColorTrack({
	label,
	value,
	max,
	unit,
	background,
	thumbColor,
	onChange,
	disabled,
}: {
	label: string;
	value: number;
	max: number;
	unit: string;
	background: string;
	thumbColor: string;
	onChange: (next: number) => void;
	disabled?: boolean;
}) {
	const pointer = usePointerFraction((x) => onChange(x * max), disabled);

	return (
		<div
			dir="ltr"
			role="slider"
			tabIndex={disabled ? -1 : 0}
			aria-label={label}
			aria-valuemin={0}
			aria-valuemax={max}
			aria-valuenow={Math.round(value)}
			aria-valuetext={`${Math.round(value)}${unit}`}
			aria-disabled={disabled || undefined}
			{...pointer}
			onKeyDown={(event) => {
				if (disabled) return;
				const step = event.shiftKey ? 10 : 1;
				const next = {
					ArrowLeft: value - step,
					ArrowDown: value - step,
					ArrowRight: value + step,
					ArrowUp: value + step,
					PageDown: value - 10,
					PageUp: value + 10,
					Home: 0,
					End: max,
				}[event.key];
				if (next === undefined) return;
				event.preventDefault();
				onChange(clamp(next, 0, max));
			}}
			className={cn(
				'relative h-3 w-full rounded-full border border-black/10 dark:border-white/15',
				TRACK_FOCUS_CLASS,
				disabled ? 'cursor-not-allowed' : 'cursor-pointer',
			)}
			style={{ background }}
		>
			<span
				aria-hidden="true"
				className={cn(THUMB_CLASS, 'top-1/2')}
				style={{ left: `${(value / max) * 100}%`, backgroundColor: thumbColor }}
			/>
		</div>
	);
}

interface EyeDropperWindow {
	EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
}

const subscribeNever = () => () => {};

function useEyeDropper() {
	const supported = React.useSyncExternalStore(
		subscribeNever,
		() => typeof (window as EyeDropperWindow).EyeDropper === 'function',
		() => false,
	);
	if (!supported) return null;
	return async () => {
		const Dropper = (window as EyeDropperWindow).EyeDropper;
		if (!Dropper) return null;
		try {
			return (await new Dropper().open()).sRGBHex;
		} catch {
			// Pressing Escape rejects.
			return null;
		}
	};
}

function CopyColorButton({ text, disabled }: { text: string; disabled?: boolean }) {
	const [copied, setCopied] = React.useState(false);

	React.useEffect(() => {
		if (!copied) return;
		const timer = setTimeout(() => setCopied(false), 1500);
		return () => clearTimeout(timer);
	}, [copied]);

	return (
		<button
			type="button"
			aria-label={copied ? 'Copied' : 'Copy color'}
			disabled={disabled}
			className={ICON_BUTTON_CLASS}
			onClick={() => {
				navigator.clipboard?.writeText(text).then(
					() => setCopied(true),
					() => {},
				);
			}}
		>
			{copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
		</button>
	);
}

interface Channel {
	label: string;
	value: number;
	max: number;
	apply: (next: number) => HsvaColor;
}

function readChannels(color: HsvaColor, format: ColorFormat, alpha: boolean): Channel[] {
	const channels: Channel[] = [];
	if (format === 'rgb') {
		const rgb = hsvToRgb(color);
		(['Red', 'Green', 'Blue'] as const).forEach((label, index) => {
			channels.push({
				label,
				value: rgb[index]!,
				max: 255,
				apply: (next) => {
					const [r, g, b] = rgb.map((channel, i) => (i === index ? next : channel)) as [number, number, number];
					return { ...rgbToHsv(r, g, b, color.h), a: color.a };
				},
			});
		});
	} else if (format === 'hsl') {
		const [h, s, l] = hsvToHsl(color);
		channels.push(
			{ label: 'Hue', value: Math.round(h), max: 360, apply: (next) => ({ ...color, h: next }) },
			{ label: 'Saturation', value: Math.round(s * 100), max: 100, apply: (next) => ({ ...hslToHsv(h, next / 100, l), a: color.a }) },
			{
				label: 'Lightness',
				value: Math.round(l * 100),
				max: 100,
				// Pure black and white carry no saturation, so stopping just short lets the color come back.
				apply: (next) => ({ ...hslToHsv(h, s, clamp(next / 100, 0.0001, 0.9999)), a: color.a }),
			},
		);
	}
	if (alpha) {
		channels.push({ label: 'Opacity', value: Math.round(color.a * 100), max: 100, apply: (next) => ({ ...color, a: next / 100 }) });
	}
	return channels;
}

const CHANNEL_INPUT_CLASS =
	'h-8 w-full min-w-0 rounded-md border border-input bg-background px-1.5 text-center font-mono text-xs text-foreground tabular-nums outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed dark:bg-input/32';

export interface ColorPanelProps {
	/** Any hex, `rgb()`, or `hsl()` color; `''` means no color. */
	value: string;
	/** Receives `#RRGGBB`, `#RRGGBBAA` when translucent, or `''` when the code is emptied. */
	onChange: (value: string) => void;
	alpha?: boolean;
	defaultFormat?: ColorFormat;
	swatches?: readonly string[];
	disabled?: boolean;
	/** Id for the first text box, so an outer label can point at it. */
	inputId?: string;
	invalid?: boolean;
	className?: string;
}

/** The picker surface shared by the popover and inline fields. */
export function ColorPanel({
	value,
	onChange,
	alpha = false,
	defaultFormat = 'hex',
	swatches = DEFAULT_COLOR_SWATCHES,
	disabled,
	inputId,
	invalid,
	className,
}: ColorPanelProps) {
	const [format, setFormat] = React.useState<ColorFormat>(defaultFormat);
	// Hex rounds away hue on greys and sub-step drag positions, so the last edit is kept while it still matches `value`.
	const [edit, setEdit] = React.useState<{ hex: string; color: HsvaColor } | null>(null);
	const pickFromScreen = useEyeDropper();

	const parsed = parseHsva(value);
	const valueColor = parsed && !alpha ? { ...parsed, a: 1 } : parsed;
	const valueHex = valueColor ? toHex(valueColor) : '';
	const color = edit && edit.hex === valueHex ? edit.color : (valueColor ?? RESTING_COLOR);
	const empty = !valueColor;

	const emit = (next: string) => {
		if (next !== value) onChange(next);
	};
	const update = (next: HsvaColor) => {
		const hex = toHex(next);
		setEdit({ hex, color: next });
		emit(hex);
	};
	const emitHex = (hex: string) => {
		setEdit(null);
		emit(hex);
	};

	const opaque = toHex({ ...color, a: 1 });
	const channels = readChannels(color, format, alpha);

	return (
		<div
			data-slot="color-panel"
			className={cn('flex w-full min-w-0 flex-col gap-3', className)}
			onKeyDown={(event) => {
				// Enter in a channel box finishes that edit rather than submitting the surrounding form.
				if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
			}}
		>
			<ColorArea color={color} empty={empty} disabled={disabled} onChange={(next) => update({ ...color, ...next })} />

			<div className="flex items-center gap-3">
				<ColorChip color={valueHex} className="size-8" />
				<div className="flex min-w-0 flex-1 flex-col gap-2.5">
					<ColorTrack
						label="Hue"
						value={color.h}
						max={360}
						unit="°"
						background={HUE_TRACK}
						thumbColor={`hsl(${color.h} 100% 50%)`}
						disabled={disabled}
						onChange={(h) => update({ ...color, h })}
					/>
					{alpha && (
						<ColorTrack
							label="Opacity"
							value={color.a * 100}
							max={100}
							unit="%"
							background={`linear-gradient(to right, transparent, ${opaque}), ${CHECKERBOARD}`}
							thumbColor={opaque}
							disabled={disabled}
							onChange={(next) => update({ ...color, a: next / 100 })}
						/>
					)}
				</div>
				{pickFromScreen && (
					<button
						type="button"
						aria-label="Pick a color from the screen"
						disabled={disabled}
						className={ICON_BUTTON_CLASS}
						onClick={async () => {
							const picked = parseHsva(await pickFromScreen());
							if (picked) emitHex(toHex(picked));
						}}
					>
						<Pipette aria-hidden="true" className="size-3.5" />
					</button>
				)}
			</div>

			<div className="flex items-center gap-2">
				<div role="group" aria-label="Color format" className="flex h-8 min-w-0 flex-1 gap-0.5 rounded-md bg-muted p-0.5">
					{COLOR_FORMATS.map((option) => (
						<button
							key={option}
							type="button"
							aria-pressed={format === option}
							onClick={() => setFormat(option)}
							className={cn(
								'flex-1 rounded-sm px-2 text-xs font-medium uppercase text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40',
								format === option && 'bg-background text-foreground shadow-2xs dark:bg-foreground/15',
							)}
						>
							{option}
						</button>
					))}
				</div>
				<CopyColorButton text={valueColor ? formatColor(valueColor, format) : ''} disabled={empty} />
			</div>

			<div className="flex gap-1.5">
				{format === 'hex' && (
					<DraftInput
						id={inputId}
						aria-label="Hex color"
						aria-invalid={invalid || undefined}
						placeholder="#RRGGBB"
						value={valueHex}
						disabled={disabled}
						onCommit={(text, final) => {
							const next = readHexDraft(text, final, alpha);
							if (next !== null) emitHex(next);
						}}
						className={cn(CHANNEL_INPUT_CLASS, 'flex-[3] uppercase')}
					/>
				)}
				{channels.map((channel, index) => (
					<label key={`${format}-${channel.label}`} className="flex min-w-0 flex-1 flex-col gap-1">
						<DraftInput
							id={index === 0 && format !== 'hex' ? inputId : undefined}
							aria-label={channel.label}
							aria-invalid={(index === 0 && format !== 'hex' && invalid) || undefined}
							inputMode="numeric"
							placeholder="–"
							value={empty ? '' : String(channel.value)}
							disabled={disabled}
							onCommit={(text) => {
								if (/^\d+$/.test(text.trim())) update(channel.apply(clamp(Number(text), 0, channel.max)));
							}}
							className={CHANNEL_INPUT_CLASS}
						/>
						{format !== 'hex' && (
							<span aria-hidden="true" className="text-center text-[0.625rem] leading-none text-muted-foreground">
								{channel.label === 'Opacity' ? 'A' : channel.label.charAt(0)}
							</span>
						)}
					</label>
				))}
			</div>

			{swatches.length > 0 && (
				<SwatchRadios label="Preset colors" value={valueHex} swatches={swatches} disabled={disabled} onSelect={emitHex} />
			)}
		</div>
	);
}
