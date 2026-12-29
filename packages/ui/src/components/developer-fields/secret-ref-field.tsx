'use client';

import * as React from 'react';
import { Check, ChevronDown, ChevronRight, KeyRound, Link2 } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { CompoundInputGroup, IconButton, InputAddon } from '../field-primitives';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

export interface SecretRefValue {
	path: string[];
	version: string;
}

export interface SecretVaultOption {
	path: string[];
	versions?: string[];
}

export interface SecretRefFieldProps {
	value?: SecretRefValue;
	defaultValue?: SecretRefValue;
	onChange?: (value: SecretRefValue) => void;
	options?: readonly SecretVaultOption[];
	versions?: readonly string[];
	onLinkClick?: (value: SecretRefValue) => void;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_OPTIONS: SecretVaultOption[] = [];

const DEFAULT_VERSIONS = ['Latest'] as const;

const DEFAULT_VALUE: SecretRefValue = {
	path: [],
	version: 'Latest',
};

function pathKey(path: readonly string[]): string {
	return path.join(' / ');
}

export function SecretRefField({
	value,
	defaultValue = DEFAULT_VALUE,
	onChange,
	options = DEFAULT_OPTIONS,
	versions = DEFAULT_VERSIONS,
	onLinkClick,
	disabled = false,
	readOnly = false,
	invalid = false,
	id,
	className,
}: SecretRefFieldProps) {
	const [current, setCurrent] = useControllableState<SecretRefValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [open, setOpen] = React.useState(false);
	const [copied, setCopied] = React.useState(false);

	const activeKey = pathKey(current.path);
	const matchedOption = options.find((opt) => pathKey(opt.path) === activeKey);
	const availableVersions = React.useMemo(() => {
		const list = Array.from(matchedOption?.versions ?? versions);
		if (current.version && !list.includes(current.version)) {
			list.unshift(current.version);
		}
		return list;
	}, [matchedOption, versions, current.version]);

	const handleCopyOrLink = async () => {
		if (onLinkClick) {
			onLinkClick(current);
			return;
		}
		if (current.path.length === 0) return;
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
		const refUri = `secret://${current.path.map((p) => p.toLowerCase().replace(/\s+/g, '-')).join('/')}@${current.version}`;
		try {
			await navigator.clipboard.writeText(refUri);
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch {
			// Clipboard write rejected or unavailable; leave copied false.
		}
	};

	return (
		<div
			data-slot="secret-ref-field"
			className={cn('grid gap-2.5', className)}
		>
			<Popover open={open} onOpenChange={(next) => !readOnly && setOpen(next)}>
				<CompoundInputGroup size="md" disabled={disabled} invalid={invalid}>
					<PopoverTrigger
						id={id}
						disabled={disabled || readOnly}
						aria-label="Select secret reference"
						className={cn(
							'flex h-full min-w-0 flex-1 cursor-pointer items-stretch bg-transparent text-left text-sm outline-none',
							'disabled:cursor-not-allowed',
						)}
					>
						<InputAddon tone="info" divider="end" className="w-11" aria-hidden="true">
							<KeyRound className="size-4" strokeWidth={1.75} />
						</InputAddon>

						<span className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3">
							<span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
								{current.path.length === 0 ? (
									<span className="truncate leading-none text-muted-foreground">Select secret…</span>
								) : (
									current.path.map((segment, index) => (
										<React.Fragment key={`${segment}-${index}`}>
											{index > 0 && (
												<ChevronRight
													className="size-3.5 shrink-0 text-muted-foreground"
													strokeWidth={1.75}
													aria-hidden="true"
												/>
											)}
											<span
												className={cn(
													'truncate leading-none',
													index === current.path.length - 1
														? 'font-medium text-foreground'
														: 'text-foreground/85',
												)}
											>
												{segment}
											</span>
										</React.Fragment>
									))
								)}
							</span>

							<ChevronDown
								className="size-4 shrink-0 text-muted-foreground opacity-75"
								strokeWidth={1.75}
								aria-hidden="true"
							/>
						</span>
					</PopoverTrigger>
				</CompoundInputGroup>

				<PopoverContent align="start" className="w-[var(--anchor-width,18rem)] p-1.5">
					<div className="grid gap-0.5" role="listbox" aria-label="Vault secrets">
						{options.length === 0 ? (
							<div className="px-2.5 py-2 text-xs text-muted-foreground">No secrets available</div>
						) : (
							options.map((option) => {
								const key = pathKey(option.path);
								const isSelected = key === activeKey;
								return (
									<button
										key={key}
										type="button"
										role="option"
										aria-selected={isSelected}
										onClick={() => {
											const nextVersions = option.versions ?? versions;
											const nextVersion = nextVersions.includes(current.version)
												? current.version
												: nextVersions[0] ?? 'Latest';
											setCurrent({ path: [...option.path], version: nextVersion });
											setOpen(false);
										}}
										className={cn(
											'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs outline-none transition-colors',
											'hover:bg-accent focus-visible:bg-accent',
											isSelected && 'bg-accent/70 font-medium',
										)}
									>
										<span className="flex min-w-0 items-center gap-1 truncate">
											{option.path.map((seg, idx) => (
												<React.Fragment key={`${seg}-${idx}`}>
													{idx > 0 && (
														<ChevronRight
															className="size-3 shrink-0 text-muted-foreground"
															strokeWidth={1.75}
														/>
													)}
													<span className="truncate leading-none">{seg}</span>
												</React.Fragment>
											))}
										</span>
										{isSelected && (
											<Check className="size-3.5 shrink-0 text-info-foreground" strokeWidth={2} />
										)}
									</button>
								);
							})
						)}
					</div>
				</PopoverContent>
			</Popover>

			<CompoundInputGroup
				data-slot="secret-ref-version-group"
				size="md"
				disabled={disabled}
				invalid={invalid}
			>
				<IconButton
					variant="embedded"
					size="lg"
					disabled={disabled}
					aria-label={copied ? 'Secret reference copied' : 'Copy secret reference link'}
					title={copied ? 'Copied reference URI' : 'Copy secret reference URI'}
					onClick={handleCopyOrLink}
					className="h-full w-11 border-r border-input"
				>
					{copied ? (
						<Check className="size-4 text-success-foreground" strokeWidth={1.75} />
					) : (
						<Link2 className="size-4" strokeWidth={1.75} />
					)}
				</IconButton>

				<InputAddon tone="muted" divider="end" className="px-3">
					Version
				</InputAddon>

				<Select
					value={current.version}
					onValueChange={(nextVersion) => setCurrent({ ...current, version: nextVersion })}
					disabled={disabled || readOnly}
				>
					<SelectTrigger
						aria-label="Secret version"
						className="h-full min-h-0 w-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-3 shadow-none focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{availableVersions.map((ver) => (
							<SelectItem key={ver} value={ver}>
								{ver}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</CompoundInputGroup>
		</div>
	);
}
