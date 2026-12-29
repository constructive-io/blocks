'use client';

import * as React from 'react';
import { GripVertical, Plus, X } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface KeyValuePair {
	id: string;
	key: string;
	value: string;
}

export interface KeyValuePairsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: KeyValuePair[];
	defaultValue?: KeyValuePair[];
	onChange?: (value: KeyValuePair[]) => void;
	keyPlaceholder?: string;
	valuePlaceholder?: string;
	addLabel?: string;
	disabled?: boolean;
}

const DEFAULT_PAIRS: KeyValuePair[] = [];

export function KeyValuePairs({
	value,
	defaultValue = DEFAULT_PAIRS,
	onChange,
	keyPlaceholder = 'Key',
	valuePlaceholder = 'Value',
	addLabel = 'Add pair',
	disabled = false,
	className,
	...props
}: KeyValuePairsProps) {
	const [pairs, setPairs] = useControllableState<KeyValuePair[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [dragIndex, setDragIndex] = React.useState<number | null>(null);
	const nextIdRef = React.useRef(pairs.length + 1);

	const updatePair = (id: string, patch: Partial<KeyValuePair>) => {
		setPairs(pairs.map((pair) => (pair.id === id ? { ...pair, ...patch } : pair)));
	};

	const removePair = (id: string) => {
		if (disabled) return;
		setPairs(pairs.filter((pair) => pair.id !== id));
	};

	const addPair = () => {
		if (disabled) return;
		setPairs([...pairs, { id: `kv-${nextIdRef.current++}`, key: '', value: '' }]);
	};

	const movePair = (from: number, to: number) => {
		if (disabled || from === to || to < 0 || to >= pairs.length) return;
		const next = [...pairs];
		const [item] = next.splice(from, 1);
		next.splice(to, 0, item);
		setPairs(next);
	};

	return (
		<div
			data-slot="key-value-pairs"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2.5', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="flex flex-col gap-2">
				{pairs.map((pair, index) => (
					<div
						key={pair.id}
						draggable={!disabled}
						onDragStart={() => setDragIndex(index)}
						onDragOver={(event) => {
							if (disabled || dragIndex === null) return;
							event.preventDefault();
						}}
						onDrop={() => {
							if (dragIndex !== null && dragIndex !== index) {
								movePair(dragIndex, index);
							}
							setDragIndex(null);
						}}
						onDragEnd={() => setDragIndex(null)}
						className={cn(
							'flex items-center gap-2 rounded-lg transition-opacity',
							dragIndex === index && 'opacity-50',
						)}
					>
						<button
							type="button"
							aria-label={`Reorder row ${index + 1}`}
							disabled={disabled}
							onKeyDown={(event) => {
								if (event.key === 'ArrowUp') {
									event.preventDefault();
									movePair(index, index - 1);
								} else if (event.key === 'ArrowDown') {
									event.preventDefault();
									movePair(index, index + 1);
								}
							}}
							className="inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 outline-none active:cursor-grabbing disabled:pointer-events-none"
						>
							<GripVertical className="size-4" />
						</button>

						<input
							type="text"
							aria-label={`Row ${index + 1} key`}
							disabled={disabled}
							value={pair.key}
							placeholder={keyPlaceholder}
							onChange={(event) => updatePair(pair.id, { key: event.target.value })}
							className={cn(
								'h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
								'placeholder:text-subtle-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
							)}
						/>

						<input
							type="text"
							aria-label={`Row ${index + 1} value`}
							disabled={disabled}
							value={pair.value}
							placeholder={valuePlaceholder}
							onChange={(event) => updatePair(pair.id, { value: event.target.value })}
							className={cn(
								'h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
								'placeholder:text-subtle-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
							)}
						/>

						<button
							type="button"
							aria-label={`Remove row ${index + 1}`}
							disabled={disabled}
							onClick={() => removePair(pair.id)}
							className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 outline-none disabled:pointer-events-none"
						>
							<X className="size-4" />
						</button>
					</div>
				))}
			</div>

			<button
				type="button"
				aria-label={addLabel}
				disabled={disabled}
				onClick={addPair}
				className={cn(
					'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary/12 text-sm font-medium text-primary transition-colors outline-none',
					'hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
				)}
			>
				<Plus className="size-4" />
			</button>
		</div>
	);
}
