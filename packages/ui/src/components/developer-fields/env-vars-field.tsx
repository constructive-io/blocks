'use client';

import * as React from 'react';
import { Eye, EyeOff, Plus, X } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';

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
	id?: string;
	className?: string;
}

const DEFAULT_ENTRIES: EnvVarEntry[] = [
	{ id: 'env-1', key: 'NODE_ENV', value: 'production', secret: false },
	{ id: 'env-2', key: 'API_KEY', value: 'sk_live_98f2a1c4d7e0', secret: true },
];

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
			data-slot="env-vars-field"
			className={cn('grid gap-2.5', className)}
		>
			{entries.map((entry, index) => {
				const isMasked = Boolean(entry.secret) && !revealed[entry.id];
				return (
					<div
						key={entry.id}
						data-slot="env-var-row"
						className="group flex items-center gap-2"
					>
						<input
							type="text"
							spellCheck={false}
							aria-label={`Variable ${index + 1} key`}
							placeholder="KEY_NAME"
							value={entry.key}
							disabled={disabled}
							onChange={(event) => updateEntry(entry.id, { key: event.target.value })}
							className={cn(
								'h-10 w-[8.75rem] shrink-0 rounded-lg border border-input bg-muted/65 px-3 font-mono text-xs font-medium text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
								'placeholder:text-muted-foreground/70',
								'hover:not-disabled:not-focus-visible:border-foreground/25',
								'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
								'disabled:cursor-not-allowed disabled:opacity-64',
								'dark:bg-muted/45',
							)}
						/>

						<div
							className={cn(
								'relative flex h-10 min-w-0 flex-1 items-center rounded-lg border border-input bg-background shadow-2xs transition-[border-color,box-shadow]',
								'hover:not-has-disabled:not-has-focus-visible:border-foreground/25',
								'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
								'has-disabled:opacity-64',
								'dark:bg-input/32',
							)}
						>
							<input
								type={isMasked ? 'password' : 'text'}
								spellCheck={false}
								aria-label={`Variable ${index + 1} value`}
								placeholder="value"
								value={entry.value}
								disabled={disabled}
								onChange={(event) => updateEntry(entry.id, { value: event.target.value })}
								className={cn(
									'h-full w-full min-w-0 rounded-[inherit] bg-transparent pl-3 pr-9 text-sm text-foreground outline-none',
									isMasked && 'font-mono tracking-[0.18em]',
									'placeholder:text-muted-foreground/70',
								)}
							/>

							<button
								type="button"
								disabled={disabled}
								aria-label={isMasked ? `Reveal ${entry.key || 'variable'}` : `Hide ${entry.key || 'variable'}`}
								onClick={() => toggleMask(entry)}
								className={cn(
									'absolute right-1.5 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors',
									'hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
									'disabled:pointer-events-none disabled:opacity-50',
									!entry.secret && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
								)}
							>
								{isMasked ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
							</button>
						</div>

						<button
							type="button"
							disabled={disabled}
							aria-label={`Remove ${entry.key || `variable ${index + 1}`}`}
							onClick={() => removeEntry(entry.id)}
							className={cn(
								'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors',
								'hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50',
								'disabled:pointer-events-none disabled:opacity-50',
							)}
						>
							<X className="size-3.5" />
						</button>
					</div>
				);
			})}

			<button
				type="button"
				disabled={disabled}
				onClick={addEntry}
				className={cn(
					'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-info/25 bg-info/10 px-3 text-sm font-medium text-info-foreground outline-none transition-colors',
					'hover:not-disabled:bg-info/16 focus-visible:ring-2 focus-visible:ring-info/40',
					'disabled:cursor-not-allowed disabled:opacity-64',
					'dark:border-info/30 dark:bg-info/14 dark:hover:not-disabled:bg-info/20',
				)}
			>
				<Plus className="size-4" aria-hidden="true" />
				<span>{addLabel}</span>
			</button>
		</div>
	);
}
