import React, { useCallback, useState } from 'react';

import { Button } from '@constructive-io/ui/button';
import { Input } from '@constructive-io/ui/input';
import { Label } from '@constructive-io/ui/label';

import { EditorFocusTrap } from './editor-focus-trap';
import { EditorFooter, EditorHeader, editorClear, modifierKeyLabel } from './editor-frame';
import { OVERLAY } from './overlay-presets';

interface IntervalValue {
	days?: number;
	hours?: number;
	minutes?: number;
	seconds?: number;
}

const UNITS = { years: 'y', months: 'mo', days: 'd', hours: 'h', minutes: 'm', seconds: 's' };
const PRESETS = [
	{ label: '15m', field: 'minutes', value: 15 },
	{ label: '1h', field: 'hours', value: 1 },
	{ label: '1d', field: 'days', value: 1 },
	{ label: '7d', field: 'days', value: 7 },
] as const;

export function IntervalPresets({ fields, onPick }: {
	fields?: readonly string[];
	onPick: (field: 'days' | 'hours' | 'minutes', value: number) => void;
}) {
	const presets = fields ? PRESETS.filter(({ field }) => fields.includes(field)) : PRESETS;
	if (!presets.length) return null;
	return (
		<div role='group' aria-label='Duration presets' className='flex flex-wrap items-center gap-1.5'>
			{presets.map(({ label, field, value }) => (
				<Button key={label} type='button' variant='outline' size='xs' onClick={() => onPick(field, value)}>{label}</Button>
			))}
		</div>
	);
}

interface IntervalEditorProps {
	value: unknown;
	onFinishedEditing: (next?: unknown) => void;
	/** The field's readable name, shown as the title. */
	title?: string;
	/** The column takes no value, so Clear is offered. */
	nullable?: boolean;
}

const INTERVAL_PATTERNS: { regex: RegExp; key: keyof IntervalValue }[] = [
	{ regex: /(\d+)\s*d(ays?)?/i, key: 'days' },
	{ regex: /(\d+)\s*h(ours?)?/i, key: 'hours' },
	{ regex: /(\d+)\s*m(in(utes?)?)?/i, key: 'minutes' },
	{ regex: /(\d+)\s*s(ec(onds?)?)?/i, key: 'seconds' },
];

function parseIntervalValue(data: string): IntervalValue {
	if (!data || typeof data !== 'string') {
		return { days: 0, hours: 0, minutes: 0, seconds: 0 };
	}

	try {
		const parsed = JSON.parse(data);
		if (typeof parsed === 'object' && parsed !== null) {
			return {
				days: parsed.days || 0,
				hours: parsed.hours || 0,
				minutes: parsed.minutes || 0,
				seconds: parsed.seconds || 0,
			};
		}
	} catch {
		// Try to parse text format like "1d 2h 30m 45s"
		const interval: IntervalValue = { days: 0, hours: 0, minutes: 0, seconds: 0 };

		INTERVAL_PATTERNS.forEach(({ regex, key }) => {
			const match = data.match(regex);
			if (match) {
				interval[key] = parseInt(match[1], 10);
			}
		});

		return interval;
	}

	return { days: 0, hours: 0, minutes: 0, seconds: 0 };
}

export function formatIntervalPreview(interval: Partial<Record<keyof typeof UNITS, string | number>>): string {
	const parts = [];
	for (const field of Object.keys(UNITS) as (keyof typeof UNITS)[]) {
		const value = Number(interval[field]);
		if (Number.isFinite(value) && value !== 0) parts.push(`${value}${UNITS[field]}`);
	}
	return parts.join(' ') || '0s';
}

export const IntervalEditor: React.FC<IntervalEditorProps> = ({ value, onFinishedEditing, title = 'Duration', nullable = false }) => {
	// Extract current interval data from the raw value
	const currentIntervalData = typeof value === 'string' ? value : '';

	const [editingValue, setEditingValue] = useState<IntervalValue>(() => parseIntervalValue(currentIntervalData));

	const handleSave = useCallback(() => {
		onFinishedEditing(JSON.stringify(editingValue));
	}, [editingValue, onFinishedEditing]);

	const handleCancel = useCallback(() => {
		onFinishedEditing();
	}, [onFinishedEditing]);

	const handleInputChange = useCallback((field: keyof IntervalValue, newValue: string) => {
		const numValue = parseInt(newValue) || 0;
		setEditingValue((prev) => ({
			...prev,
			[field]: Math.max(0, numValue), // Ensure non-negative values
		}));
	}, []);

	const handleEditorKeyDown = useCallback(
		(e: React.KeyboardEvent) => {
			if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement)) {
				e.preventDefault();
				handleSave();
			}
		},
		[handleSave],
	);

	return (
		<EditorFocusTrap onEscape={handleCancel} className={`bg-popover flex ${OVERLAY.sm} flex-col gap-3 rounded-lg border p-3 shadow-lg`}>
			<div onKeyDown={handleEditorKeyDown} className='flex flex-col gap-3'>
			<EditorHeader title={title} chip={formatIntervalPreview(editingValue)} />

			{/* Input Fields */}
			<div className='grid grid-cols-2 gap-3'>
				<div className='space-y-1'>
					<Label htmlFor='days' className='text-muted-foreground text-xs'>
						Days
					</Label>
					<Input
						id='days'
						autoFocus
						type='number'
						min='0'
						value={editingValue.days || ''}
						onChange={(e) => handleInputChange('days', e.target.value)}
						className='h-8 text-sm'
						placeholder='0'
					/>
				</div>
				<div className='space-y-1'>
					<Label htmlFor='hours' className='text-muted-foreground text-xs'>
						Hours
					</Label>
					<Input
						id='hours'
						type='number'
						min='0'
						max='23'
						value={editingValue.hours || ''}
						onChange={(e) => handleInputChange('hours', e.target.value)}
						className='h-8 text-sm'
						placeholder='0'
					/>
				</div>
				<div className='space-y-1'>
					<Label htmlFor='minutes' className='text-muted-foreground text-xs'>
						Minutes
					</Label>
					<Input
						id='minutes'
						type='number'
						min='0'
						max='59'
						value={editingValue.minutes || ''}
						onChange={(e) => handleInputChange('minutes', e.target.value)}
						className='h-8 text-sm'
						placeholder='0'
					/>
				</div>
				<div className='space-y-1'>
					<Label htmlFor='seconds' className='text-muted-foreground text-xs'>
						Seconds
					</Label>
					<Input
						id='seconds'
						type='number'
						min='0'
						max='59'
						value={editingValue.seconds || ''}
						onChange={(e) => handleInputChange('seconds', e.target.value)}
						className='h-8 text-sm'
						placeholder='0'
					/>
				</div>
			</div>

			<IntervalPresets onPick={(field, amount) => setEditingValue({ days: 0, hours: 0, minutes: 0, seconds: 0, [field]: amount })} />

			<EditorFooter
				onSave={handleSave}
				saveShortcut={`${modifierKeyLabel()} Enter`}
				clear={editorClear(nullable, () => onFinishedEditing(null))}
			/>
			</div>
		</EditorFocusTrap>
	);
};
