'use client';

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import {
	CollectionAddButton,
	CompoundInputGroup,
	IconButton,
	RemoveButton,
} from '../field-primitives';

export interface EnvVarEntry {
	id: string;
	key: string;
	value: string;
	secret?: boolean;
}

export interface EnvVarsFieldProps {
	value?: EnvVarEntry[];
	defaultValue?: EnvVarEntry[];
	onChange?: (value: EnvVarEntry[]) => void;
	addLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_ENTRIES: EnvVarEntry[] = [];

const SECRET_KEY_PATTERN = /(?:KEY|SECRET|TOKEN|PASSWORD|PASS|PRIVATE|CREDENTIAL)/i;

function nextId(): string {
	return `env-${Math.random().toString(36).slice(2, 9)}`;
}

export function EnvVarsField({
	value,
	defaultValue = DEFAULT_ENTRIES,
	onChange,
	addLabel = 'Add variable',
	disabled = false,
	readOnly = false,
	invalid = false,
	id,
	className,
}: EnvVarsFieldProps) {
	const [entries, setEntries] = useControllableState<EnvVarEntry[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [revealed, setRevealed] = React.useState<Record<string, boolean>>({});

	const updateEntry = (entryId: string, patch: Partial<EnvVarEntry>) => {
		setEntries(
			entries.map((entry) => {
				if (entry.id !== entryId) return entry;
				const next = { ...entry, ...patch };
				if (patch.key !== undefined && entry.secret === undefined && SECRET_KEY_PATTERN.test(patch.key)) {
					next.secret = true;
				}
				return next;
			}),
		);
	};

	const removeEntry = (entryId: string) => {
		setEntries(entries.filter((entry) => entry.id !== entryId));
	};

	const addEntry = () => {
		setEntries([...entries, { id: nextId(), key: '', value: '', secret: false }]);
	};

	const toggleMask = (entry: EnvVarEntry) => {
		if (!entry.secret) {
			updateEntry(entry.id, { secret: true });
			setRevealed((prev) => ({ ...prev, [entry.id]: false }));
			return;
		}
		setRevealed((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }));
	};

	return (
		<div
			id={id}
			role="group"
			data-slot="env-vars-field"
			className={cn('grid gap-2.5', className)}
		>
			{entries.map((entry, index) => {
				const isMasked = Boolean(entry.secret) && !revealed[entry.id];
				return (
					<div
						key={entry.id}
						data-slot="env-var-row"
						className="group grid grid-cols-[minmax(6.75rem,8.5rem)_minmax(0,1fr)_2rem] items-center gap-2"
					>
						<input
							type="text"
							spellCheck={false}
							aria-label={`Variable ${index + 1} key`}
							aria-invalid={invalid || undefined}
							placeholder="KEY_NAME"
							value={entry.key}
							disabled={disabled}
							readOnly={readOnly}
							onChange={(event) => updateEntry(entry.id, { key: event.target.value })}
							className={cn(
								'h-11 w-full min-w-0 rounded-lg border border-input bg-muted/55 px-3 font-mono text-xs font-medium leading-none text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
								'placeholder:text-muted-foreground/70',
								'hover:not-disabled:not-focus-visible:not-aria-invalid:border-foreground/25',
								'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:shadow-none',
								'aria-invalid:border-destructive/60',
								'disabled:cursor-not-allowed disabled:opacity-64 disabled:shadow-none',
								'dark:bg-muted/35',
							)}
						/>

						<CompoundInputGroup
							size="md"
							disabled={disabled}
							invalid={invalid}
							className="items-center"
						>
							<input
								type={isMasked ? 'password' : 'text'}
								spellCheck={false}
								aria-label={`Variable ${index + 1} value`}
								aria-invalid={invalid || undefined}
								placeholder="value"
								value={entry.value}
								disabled={disabled}
								readOnly={readOnly}
								onChange={(event) => updateEntry(entry.id, { value: event.target.value })}
								className={cn(
									'h-full min-w-0 flex-1 bg-transparent pl-3 pr-2 text-sm text-foreground outline-none',
									isMasked
										? 'font-sans text-[14px] leading-none tracking-[0.08em]'
										: 'leading-none',
									'placeholder:tracking-normal placeholder:text-muted-foreground/70',
								)}
							/>

							<IconButton
								size="sm"
								variant="ghost"
								disabled={disabled}
								aria-label={isMasked ? `Reveal ${entry.key || 'variable'}` : `Hide ${entry.key || 'variable'}`}
								onClick={() => toggleMask(entry)}
								className={cn(
									'mr-1.5',
									!entry.secret && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
								)}
							>
								{isMasked ? (
									<Eye className="size-4" strokeWidth={1.75} />
								) : (
									<EyeOff className="size-4" strokeWidth={1.75} />
								)}
							</IconButton>
						</CompoundInputGroup>

						<RemoveButton
							variant="row"
							disabled={disabled || readOnly}
							aria-label={`Remove ${entry.key || `variable ${index + 1}`}`}
							onClick={() => removeEntry(entry.id)}
						/>
					</div>
				);
			})}

			{!readOnly && (
				<CollectionAddButton
					variant="primary"
					aria-label={addLabel}
					disabled={disabled}
					onClick={addEntry}
				>
					{addLabel}
				</CollectionAddButton>
			)}
		</div>
	);
}
