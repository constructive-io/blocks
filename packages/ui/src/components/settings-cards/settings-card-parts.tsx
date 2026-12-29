'use client';

import { useId, useState, type ReactNode } from 'react';

import { Label } from '../label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

import type { SettingsActionResult, SettingsChoice } from './types';

export function SettingsField({
	label,
	children,
}: {
	label: string;
	children: (id: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className="grid min-w-0 gap-1.5">
			<Label htmlFor={id} className="text-xs font-medium leading-4 text-foreground/85">{label}</Label>
			{children(id)}
		</div>
	);
}

export function SettingsSelect({
	id,
	label,
	value,
	options,
	onChange,
	disabled,
}: {
	id?: string;
	label?: string;
	value: string;
	options: readonly SettingsChoice[];
	onChange?: (value: string) => void;
	disabled?: boolean;
}) {
	return (
		<Select value={value || null} onValueChange={onChange} disabled={disabled}>
			<SelectTrigger id={id} aria-label={label}>
				<SelectValue placeholder="Select an option" />
			</SelectTrigger>
			<SelectContent>
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

export function SettingsError({ message }: { message: string }) {
	return message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null;
}

export function useSettingsAction() {
	const [pending, setPending] = useState(false);
	const [error, setError] = useState('');
	const [saved, setSaved] = useState(false);

	async function run(action: () => SettingsActionResult, fallback: string) {
		setPending(true);
		setError('');
		setSaved(false);
		try {
			await action();
			setSaved(true);
			return true;
		} catch (cause) {
			setError(cause instanceof Error && cause.message ? cause.message : fallback);
			return false;
		} finally {
			setPending(false);
		}
	}

	return { pending, error, saved, run };
}
