import { useCallback, useEffect, useRef, useState, type ComponentProps, type MouseEvent } from 'react';
import { RiLoader4Line } from '@remixicon/react';
import { useReducedMotion } from 'motion/react';

import { cn } from '../lib/utils';

const ASSISTIVE_CONFIRM_WINDOW_MS = 6000;

export interface HoldToDeleteButtonProps
	extends Pick<ComponentProps<'button'>, 'id' | 'className' | 'aria-describedby'> {
	onComplete: () => void;
	disabled?: boolean;
	/** Keeps the button filled and busy while the host performs the deletion. */
	deleting?: boolean;
	label?: string;
	deletingLabel?: string;
	/** Shown after a first assistive-technology click, which cannot hold. */
	confirmLabel?: string;
	/** Announced to screen readers when the confirmation is armed. */
	confirmAnnouncement?: string;
	/** Milliseconds the button must be held. */
	holdDuration?: number;
	'data-testid'?: string;
}

export function HoldToDeleteButton({
	onComplete,
	disabled = false,
	deleting = false,
	label = 'Hold to delete',
	deletingLabel = 'Deleting…',
	confirmLabel = 'Confirm permanent deletion',
	confirmAnnouncement = 'Press again within 6 seconds to permanently delete.',
	holdDuration = 1600,
	className,
	...props
}: HoldToDeleteButtonProps) {
	const reducedMotion = useReducedMotion();
	const [holding, setHolding] = useState(false);
	const [remainingText, setRemainingText] = useState<string | null>(null);
	const [assistiveArmed, setAssistiveArmed] = useState(false);

	const fillRef = useRef<HTMLSpanElement | null>(null);
	const rafRef = useRef<number | null>(null);
	const startRef = useRef(0);
	const deletingRef = useRef(deleting);
	const heldGestureRef = useRef(false);
	const assistiveTimerRef = useRef<number | null>(null);

	const setFill = useCallback((pct: number) => {
		if (fillRef.current) {
			fillRef.current.style.clipPath = `inset(0 ${((1 - pct) * 100).toFixed(2)}% 0 0)`;
		}
	}, []);

	const clearAssistiveArm = useCallback(() => {
		if (assistiveTimerRef.current !== null) {
			window.clearTimeout(assistiveTimerRef.current);
			assistiveTimerRef.current = null;
		}
		setAssistiveArmed(false);
	}, []);

	const stop = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
		setHolding(false);
		setRemainingText(null);
		if (!deletingRef.current) {
			setFill(0);
		}
	}, [setFill]);

	const start = useCallback(() => {
		if (disabled || deleting || holding) return;
		clearAssistiveArm();
		heldGestureRef.current = true;
		setHolding(true);
		setRemainingText((holdDuration / 1000).toFixed(1));
		startRef.current = performance.now();

		const tick = (now: number) => {
			const pct = Math.min(1, (now - startRef.current) / holdDuration);
			setFill(reducedMotion ? (pct >= 0.5 ? 1 : 0.25) : pct);
			const nextText = Math.max(0.1, ((1 - pct) * holdDuration) / 1000).toFixed(1);
			setRemainingText((prev) => (prev === nextText ? prev : nextText));
			if (pct >= 1) {
				rafRef.current = null;
				setHolding(false);
				setRemainingText(null);
				onComplete();
				return;
			}
			rafRef.current = requestAnimationFrame(tick);
		};
		rafRef.current = requestAnimationFrame(tick);
	}, [clearAssistiveArm, deleting, disabled, holdDuration, holding, onComplete, reducedMotion, setFill]);

	// Also empties the bar when a failed deletion returns `deleting` to false.
	useEffect(() => {
		deletingRef.current = deleting;
		if (!deleting) heldGestureRef.current = false;
		setFill(deleting ? 1 : 0);
	}, [deleting, setFill]);

	useEffect(() => {
		return () => {
			stop();
			clearAssistiveArm();
		};
	}, [clearAssistiveArm, stop]);

	useEffect(() => {
		if (disabled) {
			stop();
			clearAssistiveArm();
		}
	}, [clearAssistiveArm, disabled, stop]);

	// Abort an active hold immediately if the user switches windows or tabs away.
	useEffect(() => {
		if (!holding) return;
		const onVisibilityChange = () => {
			if (document.visibilityState !== 'visible') stop();
		};
		window.addEventListener('blur', stop);
		document.addEventListener('visibilitychange', onVisibilityChange);
		return () => {
			window.removeEventListener('blur', stop);
			document.removeEventListener('visibilitychange', onVisibilityChange);
		};
	}, [holding, stop]);

	const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
		// Pointer and keyboard hold gestures already handled completion/cancellation.
		if (heldGestureRef.current) {
			heldGestureRef.current = false;
			return;
		}
		// Assistive tech (VoiceOver VO+Space, Switch Control, Voice Control) dispatches
		// discrete clicks (`detail === 0`) without a sustained hold, so it confirms in two steps.
		if (disabled || deleting || event.detail !== 0) return;
		if (!assistiveArmed) {
			setAssistiveArmed(true);
			assistiveTimerRef.current = window.setTimeout(() => {
				assistiveTimerRef.current = null;
				setAssistiveArmed(false);
			}, ASSISTIVE_CONFIRM_WINDOW_MS);
			return;
		}
		clearAssistiveArm();
		setFill(1);
		onComplete();
	};

	// A gesture that ends without a click must not swallow the next assistive one.
	const abandon = () => {
		heldGestureRef.current = false;
		stop();
	};

	const content = deleting ? (
		<>
			<RiLoader4Line aria-hidden='true' className={cn('size-3.5', !reducedMotion && 'animate-spin')} />
			{deletingLabel}
		</>
	) : holding && remainingText ? (
		`Keep holding · ${remainingText}s`
	) : assistiveArmed ? (
		confirmLabel
	) : (
		label
	);

	return (
		<div className={cn('inline-flex items-center', className)}>
			{/* Stationary button hit box so inner press scale never causes edge `pointerleave` jitter. */}
			<button
				{...props}
				type='button'
				aria-busy={deleting || undefined}
				aria-label={deleting ? deletingLabel : assistiveArmed ? confirmLabel : label}
				disabled={disabled || deleting}
				onPointerDown={(event) => {
					if (event.button !== 0) return;
					start();
				}}
				// Touch captures the pointer, so `pointerleave` does not fire while a finger slides off.
				onPointerMove={(event) => {
					if (rafRef.current === null) return;
					const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
					const { clientX, clientY } = event;
					if (clientX < left || clientX > right || clientY < top || clientY > bottom) abandon();
				}}
				onPointerUp={stop}
				onPointerCancel={abandon}
				onPointerLeave={abandon}
				onContextMenu={(event) => event.preventDefault()}
				onBlur={stop}
				onKeyDown={(event) => {
					if (event.key === ' ' || event.key === 'Enter') {
						event.preventDefault();
						if (!event.repeat) start();
					}
				}}
				onKeyUp={(event) => {
					if (event.key === ' ' || event.key === 'Enter') {
						event.preventDefault();
						abandon();
					}
				}}
				onClick={handleClick}
				className='group inline-flex h-9 w-full min-w-[208px] cursor-pointer touch-none items-center justify-center rounded-md select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive disabled:cursor-not-allowed disabled:opacity-45'
			>
				<span
					className={cn(
						'relative inline-flex h-full w-full items-center justify-center overflow-hidden rounded-md border px-3.5 text-sm font-medium',
						!reducedMotion && 'transition-transform duration-100',
						holding && !reducedMotion ? 'scale-[0.985]' : 'scale-100',
						assistiveArmed
							? 'border-destructive bg-destructive text-destructive-foreground'
							: 'border-destructive/45 bg-destructive/10 text-red-700 group-hover:bg-destructive/15 dark:border-destructive/50 dark:bg-destructive/15 dark:text-red-300 dark:group-hover:bg-destructive/22',
					)}
				>
					<span className='relative inline-flex items-center gap-2 tabular-nums'>{content}</span>
					{/* Clipped solid-destructive overlay keeps white-on-red inside the fill and dark-red-on-tint outside at every frame. */}
					<span
						ref={fillRef}
						aria-hidden='true'
						style={{ clipPath: deleting ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)' }}
						className='pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-2 bg-destructive px-3.5 text-destructive-foreground tabular-nums will-change-[clip-path]'
					>
						{content}
					</span>
				</span>
			</button>
			<span className='sr-only' role='status' aria-live='polite'>
				{deleting ? deletingLabel : assistiveArmed ? confirmAnnouncement : ''}
			</span>
		</div>
	);
}
