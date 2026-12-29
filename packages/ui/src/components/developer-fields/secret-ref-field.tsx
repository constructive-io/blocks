'use client';

import * as React from 'react';
import { Check, ChevronDown, ChevronRight, KeyRound, Link2 } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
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
			className={cn('grid gap-3', className)}
		>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger
					id={id}
					disabled={disabled}
					aria-label="Select secret reference"
					className={cn(
						'flex h-10 w-full items-center overflow-hidden rounded-lg border border-input bg-background text-left text-sm shadow-2xs outline-none transition-[border-color,box-shadow]',
						'hover:not-disabled:border-foreground/25',
						'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
						'disabled:cursor-not-allowed disabled:opacity-64',
						'dark:bg-input/32',
					)}
				>
					<span
						aria-hidden="true"
						className="flex h-full w-10 shrink-0 items-center justify-center border-r border-input bg-info/14 text-info-foreground dark:bg-info/18"
					>
						<KeyRound className="size-4" />
					</span>

					<span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden px-3">
						{current.path.length === 0 ? (
							<span className="truncate text-muted-foreground">Select secret…</span>
						) : (
							current.path.map((segment, index) => (
								<React.Fragment key={`${segment}-${index}`}>
									{index > 0 && (
										<ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
									)}
									<span className="truncate font-medium text-foreground">{segment}</span>
								</React.Fragment>
							))
						)}
					</span>

					<span className="flex shrink-0 items-center pr-2.5 text-muted-foreground">
						<ChevronDown className="size-4" aria-hidden="true" />
					</span>
				</PopoverTrigger>

				<PopoverContent align="start" className="w-[var(--anchor-width,18rem)] p-1.5">
					<div className="grid gap-0.5" role="listbox" aria-label="Vault secrets">
						{options.length === 0 ? (
							<div className="px-2.5 py-2 text-xs text-muted-foreground">No secrets available</div>
						) : options.map((option) => {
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
										'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs outline-none transition-colors',
										'hover:bg-accent focus-visible:bg-accent',
										isSelected && 'bg-accent/70 font-medium',
									)}
								>
									<span className="flex min-w-0 items-center gap-1 truncate">
										{option.path.map((seg, idx) => (
											<React.Fragment key={`${seg}-${idx}`}>
												{idx > 0 && <ChevronRight className="size-3 shrink-0 text-muted-foreground" />}
												<span className="truncate">{seg}</span>
											</React.Fragment>
										))}
									</span>
									{isSelected && <Check className="size-3.5 shrink-0 text-info-foreground" />}
								</button>
							);
						})}
					</div>
				</PopoverContent>
			</Popover>

			<div className="flex items-center gap-2">
				<button
					type="button"
					disabled={disabled}
					aria-label={copied ? 'Secret reference copied' : 'Copy secret reference link'}
					title={copied ? 'Copied reference URI' : 'Copy secret reference URI'}
					onClick={handleCopyOrLink}
					className={cn(
						'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground shadow-2xs outline-none transition-colors',
						'hover:not-disabled:border-foreground/25 hover:not-disabled:text-foreground',
						'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
						'disabled:cursor-not-allowed disabled:opacity-64',
						'dark:bg-input/32',
					)}
				>
					{copied ? <Check className="size-4 text-success-foreground" /> : <Link2 className="size-4" />}
				</button>

				<div
					className={cn(
						'flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-input bg-background pl-3 pr-1 shadow-2xs',
						'dark:bg-input/32',
					)}
				>
					<span className="shrink-0 text-xs font-medium text-muted-foreground">Version</span>
					<Select
						value={current.version}
						onValueChange={(nextVersion) => setCurrent({ ...current, version: nextVersion })}
						disabled={disabled}
					>
						<SelectTrigger
							aria-label="Secret version"
							className="h-8 min-w-0 flex-1 rounded-md border-border/70 shadow-none"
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
				</div>
			</div>
		</div>
	);
}
