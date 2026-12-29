'use client';

import * as React from 'react';
import { Calendar, Check } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface AvailabilitySlot {
	id: string;
	label: string;
	available?: boolean;
}

export interface AvailabilitySlotsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	slots?: AvailabilitySlot[];
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
	/** Allow selecting more than one slot (default: false). */
	multiple?: boolean;
	disabled?: boolean;
}

const DEFAULT_SLOTS: AvailabilitySlot[] = [];

export function AvailabilitySlots({
	slots = DEFAULT_SLOTS,
	value,
	defaultValue = [],
	onChange,
	multiple = false,
	disabled = false,
	className,
	...props
}: AvailabilitySlotsProps) {
	const [selected, setSelected] = useControllableState<string[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const selectedSet = React.useMemo(() => new Set(selected), [selected]);

	const handleToggle = (slot: AvailabilitySlot) => {
		if (disabled || slot.available === false) return;
		if (multiple) {
			const next = new Set(selectedSet);
			if (next.has(slot.id)) {
				next.delete(slot.id);
			} else {
				next.add(slot.id);
			}
			setSelected(slots.map((s) => s.id).filter((id) => next.has(id)));
		} else {
			setSelected(selectedSet.has(slot.id) ? [] : [slot.id]);
		}
	};

	return (
		<div
			role="group"
			aria-label="Available time slots"
			data-slot="availability-slots"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex flex-wrap gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			{slots.map((slot) => {
				const isUnavailable = slot.available === false;
				const isSelected = selectedSet.has(slot.id) && !isUnavailable;
				return (
					<button
						key={slot.id}
						type="button"
						aria-pressed={isSelected}
						disabled={disabled || isUnavailable}
						onClick={() => handleToggle(slot)}
						className={cn(
							'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors outline-none',
							'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
							isUnavailable &&
								'cursor-not-allowed border-border bg-muted/60 text-muted-foreground/60',
							!isUnavailable &&
								isSelected &&
								'border-primary bg-primary/10 text-foreground ring-1 ring-primary/25 shadow-2xs',
							!isUnavailable &&
								!isSelected &&
								'border-input bg-background text-foreground shadow-2xs hover:border-foreground/25 hover:bg-accent/50 dark:bg-input/32',
						)}
					>
						<Calendar
							aria-hidden="true"
							className={cn(
								'size-4 shrink-0',
								isUnavailable ? 'text-muted-foreground/50' : 'text-muted-foreground',
							)}
						/>
						<span className="tabular-nums">{slot.label}</span>
						{isSelected && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
					</button>
				);
			})}
		</div>
	);
}
