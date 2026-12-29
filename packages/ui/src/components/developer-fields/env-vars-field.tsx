'use client';

import * as React from 'react';
import {
	ClipboardPaste,
	Copy,
	Eye,
	EyeOff,
	Lock,
	MoreHorizontal,
	Plus,
	Trash2,
	Unlock,
} from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '../dropdown-menu';
import { IconButton } from '../field-primitives';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';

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

export function parseDotEnv(raw: string): EnvVarEntry[] {
	const parsed: EnvVarEntry[] = [];
	const len = raw.length;
	let i = 0;

	while (i < len) {
		// Skip leading whitespace and blank lines
		while (i < len && (raw[i] === ' ' || raw[i] === '\t' || raw[i] === '\r' || raw[i] === '\n')) {
			i += 1;
		}
		if (i >= len) break;

		// Skip comment lines
		if (raw[i] === '#') {
			while (i < len && raw[i] !== '\n') i += 1;
			continue;
		}

		// Read up to '=' or end of line
		const lineStart = i;
		let eqIndex = -1;
		while (i < len && raw[i] !== '\n' && raw[i] !== '\r') {
			if (raw[i] === '=' && eqIndex === -1) {
				eqIndex = i;
				break;
			}
			i += 1;
		}
		if (eqIndex === -1) {
			while (i < len && raw[i] !== '\n') i += 1;
			continue;
		}

		let key = raw.slice(lineStart, eqIndex).trim();
		if (key.startsWith('export ')) {
			key = key.slice(7).trim();
		}
		i = eqIndex + 1;

		// Skip horizontal whitespace after '='
		while (i < len && (raw[i] === ' ' || raw[i] === '\t')) i += 1;

		let val = '';
		const quote = raw[i];
		if (quote === '"' || quote === "'") {
			const openQuoteIdx = i;
			i += 1;
			let buf = '';
			let closed = false;
			while (i < len) {
				const ch = raw[i]!;
				if (quote === '"' && ch === '\\' && i + 1 < len) {
					const next = raw[i + 1]!;
					if (next === 'n') buf += '\n';
					else if (next === 'r') buf += '\r';
					else if (next === 't') buf += '\t';
					else if (next === '"' || next === '\\') buf += next;
					else buf += ch + next;
					i += 2;
					continue;
				}
				if (ch === quote) {
					i += 1;
					closed = true;
					break;
				}
				buf += ch;
				i += 1;
			}
			if (closed) {
				val = buf;
				// Consume rest of line (e.g. trailing comment)
				while (i < len && raw[i] !== '\n') i += 1;
			} else {
				// Unclosed quote: fall back to single-line value so later assignments are not swallowed
				i = openQuoteIdx;
				while (i < len && raw[i] !== '\n' && raw[i] !== '\r') i += 1;
				val = raw.slice(openQuoteIdx, i).trim();
				while (i < len && raw[i] !== '\n') i += 1;
			}
		} else {
			const valStart = i;
			while (i < len && raw[i] !== '\n' && raw[i] !== '\r') {
				// Strip unquoted inline comment preceded by whitespace
				if (raw[i] === '#' && i > valStart && (raw[i - 1] === ' ' || raw[i - 1] === '\t')) {
					break;
				}
				i += 1;
			}
			val = raw.slice(valStart, i).trim();
			while (i < len && raw[i] !== '\n') i += 1;
		}

		if (key) {
			parsed.push({
				id: nextId(),
				key,
				value: val,
				secret: SECRET_KEY_PATTERN.test(key),
			});
		}
	}

	return parsed;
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
	const [pasteOpen, setPasteOpen] = React.useState(false);
	const [pasteText, setPasteText] = React.useState('');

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

	const duplicateEntry = (entry: EnvVarEntry) => {
		const idx = entries.findIndex((item) => item.id === entry.id);
		const copy: EnvVarEntry = {
			...entry,
			id: nextId(),
			key: entry.key ? `${entry.key}_COPY` : '',
		};
		const next = [...entries];
		next.splice(idx + 1, 0, copy);
		setEntries(next);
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

	const toggleSecretFlag = (entry: EnvVarEntry) => {
		const nextSecret = !entry.secret;
		updateEntry(entry.id, { secret: nextSecret });
		if (nextSecret) {
			setRevealed((prev) => ({ ...prev, [entry.id]: false }));
		}
	};

	const applyPaste = () => {
		const imported = parseDotEnv(pasteText);
		if (imported.length === 0) {
			setPasteOpen(false);
			return;
		}
		const merged = [...entries];
		for (const item of imported) {
			const existingIdx = merged.findIndex((existing) => existing.key === item.key);
			if (existingIdx >= 0) {
				merged[existingIdx] = {
					...merged[existingIdx]!,
					value: item.value,
					secret: merged[existingIdx]!.secret || item.secret,
				};
			} else {
				merged.push(item);
			}
		}
		setEntries(merged);
		setPasteText('');
		setPasteOpen(false);
	};

	return (
		<div
			id={id}
			role="group"
			data-slot="env-vars-field"
			aria-invalid={invalid || undefined}
			className={cn(
				'grid gap-0 text-sm',
				disabled && 'opacity-64',
				className,
			)}
		>
			<div
				data-slot="env-vars-header"
				className="grid grid-cols-[minmax(6.75rem,38%)_minmax(0,1fr)_auto] items-center gap-3 border-b border-border/75 pb-2 text-xs font-medium text-muted-foreground"
			>
				<div className="px-1">Key</div>
				<div className="px-2">Value</div>
				<div className="flex items-center justify-end">
					{!readOnly && (
						<Popover open={pasteOpen} onOpenChange={setPasteOpen}>
							<PopoverTrigger
								disabled={disabled}
								aria-label="Paste .env"
								className={cn(
									'inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-2xs outline-none transition-colors',
									'hover:not-disabled:border-foreground/25 hover:not-disabled:bg-accent/50',
									'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
									'disabled:cursor-not-allowed disabled:opacity-50',
									'dark:bg-input/32',
								)}
							>
								<ClipboardPaste className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
								<span>Paste .env</span>
							</PopoverTrigger>
							<PopoverContent align="end" className="w-80 p-3">
								<div className="grid gap-2.5">
									<div className="text-xs font-medium text-foreground">Paste .env entries</div>
									<textarea
										aria-label=".env content"
										rows={4}
										spellCheck={false}
										placeholder={'NODE_ENV=production\nPORT=3000\nAPI_KEY=sk_live_...'}
										value={pasteText}
										onChange={(event) => setPasteText(event.target.value)}
										className="w-full resize-none rounded-lg border border-input bg-background p-2.5 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
									/>
									<div className="flex items-center justify-end gap-2">
										<button
											type="button"
											onClick={() => setPasteOpen(false)}
											className="inline-flex h-8 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
										>
											Cancel
										</button>
										<button
											type="button"
											onClick={applyPaste}
											className="inline-flex h-8 cursor-pointer items-center rounded-md bg-info px-3 text-xs font-medium text-info-foreground hover:opacity-90"
										>
											Import
										</button>
									</div>
								</div>
							</PopoverContent>
						</Popover>
					)}
				</div>
			</div>

			<div data-slot="env-vars-rows" className="divide-y divide-border/70">
				{entries.length === 0 ? (
					<div className="flex h-11 items-center px-1 text-xs text-muted-foreground">
						No environment variables
					</div>
				) : (
					entries.map((entry, index) => {
						const isMasked = Boolean(entry.secret) && !revealed[entry.id];
						return (
							<div
								key={entry.id}
								data-slot="env-var-row"
								className="group grid min-h-11 grid-cols-[minmax(6.75rem,38%)_minmax(0,1fr)_auto] items-center gap-3 py-1"
							>
								<div className="flex min-w-0 items-center gap-1.5">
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
											'h-9 max-w-full min-w-[2.5rem] [field-sizing:content] rounded-lg border border-transparent bg-transparent px-1 font-mono text-[13px] font-medium leading-none text-foreground outline-none transition-[border-color,box-shadow]',
											'placeholder:text-muted-foreground/60',
											'focus-visible:w-full focus-visible:border-info focus-visible:bg-background focus-visible:px-2 focus-visible:ring-2 focus-visible:ring-info/20',
											'disabled:cursor-not-allowed',
										)}
									/>
									{entry.secret && (
										<Lock
											data-slot="env-var-secret-lock"
											className="size-3.5 shrink-0 text-muted-foreground"
											strokeWidth={1.75}
											aria-hidden="true"
										/>
									)}
								</div>

								<div className="flex min-w-0 items-center">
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
											'h-9 w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 text-foreground outline-none transition-[border-color,box-shadow]',
											'placeholder:tracking-normal placeholder:text-muted-foreground/60',
											'focus-visible:border-info focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-info/20',
											'disabled:cursor-not-allowed',
											isMasked
												? 'font-sans text-[15px] leading-none tracking-[0.14em]'
												: 'font-mono text-[13px] leading-none',
										)}
									/>
								</div>

								<div className="flex shrink-0 items-center gap-0.5">
									<IconButton
										size="sm"
										variant="ghost"
										disabled={disabled}
										aria-label={
											isMasked
												? `Reveal ${entry.key || 'variable'}`
												: `Hide ${entry.key || 'variable'}`
										}
										onClick={() => toggleMask(entry)}
										className={cn(
											!entry.secret &&
												'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
										)}
									>
										{isMasked ? (
											<Eye className="size-4" strokeWidth={1.75} />
										) : (
											<EyeOff className="size-4" strokeWidth={1.75} />
										)}
									</IconButton>

									{!readOnly && (
										<DropdownMenu>
											<DropdownMenuTrigger asChild>
												<IconButton
													size="sm"
													variant="ghost"
													disabled={disabled}
													aria-label={`Actions for ${entry.key || `variable ${index + 1}`}`}
												>
													<MoreHorizontal className="size-4" strokeWidth={1.75} />
												</IconButton>
											</DropdownMenuTrigger>
											<DropdownMenuContent align="end">
												<DropdownMenuItem onClick={() => toggleSecretFlag(entry)}>
													{entry.secret ? (
														<Unlock className="size-4" strokeWidth={1.75} />
													) : (
														<Lock className="size-4" strokeWidth={1.75} />
													)}
													<span>{entry.secret ? 'Unmark secret' : 'Mark as secret'}</span>
												</DropdownMenuItem>
												<DropdownMenuItem onClick={() => duplicateEntry(entry)}>
													<Copy className="size-4" strokeWidth={1.75} />
													<span>Duplicate</span>
												</DropdownMenuItem>
												<DropdownMenuSeparator />
												<DropdownMenuItem
													variant="destructive"
													onClick={() => removeEntry(entry.id)}
												>
													<Trash2 className="size-4" strokeWidth={1.75} />
													<span>Remove</span>
												</DropdownMenuItem>
											</DropdownMenuContent>
										</DropdownMenu>
									)}
								</div>
							</div>
						);
					})
				)}
			</div>

			{!readOnly && (
				<div className="border-t border-border/75 pt-2">
					<button
						type="button"
						aria-label={addLabel}
						disabled={disabled}
						onClick={addEntry}
						className={cn(
							'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-1 text-sm font-medium text-info outline-none transition-colors',
							'hover:not-disabled:bg-info/10 hover:not-disabled:px-2',
							'focus-visible:ring-2 focus-visible:ring-ring/35',
							'disabled:cursor-not-allowed disabled:opacity-50',
						)}
					>
						<Plus className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
						<span>{addLabel}</span>
					</button>
				</div>
			)}
		</div>
	);
}
