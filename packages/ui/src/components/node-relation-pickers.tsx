'use client';

import * as React from 'react';
import {
	Check,
	ChevronDown,
	ChevronRight,
	Compass,
	ExternalLink,
	GitBranch,
	Link2,
	Layers,
	Loader2,
	MapPin,
	Plus,
	Search,
	SlidersHorizontal,
	Unlink,
	X,
} from 'lucide-react';

import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import {
	HighlightedText,
	PickerAvatar,
	PickerThumbnail,
	formatTableLabel,
	mergePickerOptions,
	pickerBoxClass,
	useCursorPaginatedPicker,
	useListKeyboardNav,
	type PickerFetchPageHandler,
	type PickerFieldMapping,
	type PickerOption,
	type PickerSearchHandler,
	type RelationQueryParams,
} from './relation-pickers';

// ---------------------------------------------------------------------------
// Shared pagination footer helper
// ---------------------------------------------------------------------------

function LoadMoreFooter({
	hasNextPage,
	loadingMore,
	loadedCount,
	totalCount,
	onLoadMore,
}: {
	hasNextPage: boolean;
	loadingMore: boolean;
	loadedCount: number;
	totalCount?: number;
	onLoadMore: () => void;
}) {
	if (!hasNextPage) return null;
	return (
		<div className="border-t border-border/80 p-1">
			<button
				type="button"
				disabled={loadingMore}
				onClick={onLoadMore}
				className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
			>
				{loadingMore && <Loader2 aria-hidden="true" className="size-3 animate-spin" />}
				<span>
					{loadingMore
						? 'Loading more…'
						: totalCount != null
							? `Load more (${loadedCount} of ${totalCount})`
							: 'Load more'}
				</span>
			</button>
		</div>
	);
}

// ---------------------------------------------------------------------------
// 1. HasOnePickerField (RelationHasOne — 1:1 unique linked record with preview)
// ---------------------------------------------------------------------------

export interface HasOnePickerFieldProps extends PickerFieldMapping {
	id?: string;
	value?: string | null;
	onChange?: (value: string) => void;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	onOpenRecord?: (option: PickerOption) => void;
	allowCreate?: boolean;
	createLabel?: string;
	onCreateNew?: (query: string) => void;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function HasOnePickerField({
	id,
	value,
	onChange,
	options,
	records,
	targetTable,
	queryParams,
	valueField,
	labelField,
	subtitleField,
	avatarField,
	imageField,
	onSearch,
	onFetchPage,
	placeholder,
	searchPlaceholder,
	emptyMessage = 'No matching records.',
	onOpenRecord,
	allowCreate = false,
	createLabel,
	onCreateNew,
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: HasOnePickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const mapping = React.useMemo(
		() => ({ valueField, labelField, subtitleField, avatarField, imageField }),
		[valueField, labelField, subtitleField, avatarField, imageField],
	);

	const staticOptions = React.useMemo(
		() => mergePickerOptions(options, records, mapping, targetTable),
		[options, records, mapping, targetTable],
	);

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of staticOptions) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, staticOptions, results]);

	const selectedId = typeof value === 'string' && value.length > 0 ? value : '';
	const selectedOption = selectedId
		? (optionLookup.get(selectedId) ?? { value: selectedId, label: selectedId, table: targetTable })
		: undefined;

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			onChange?.(option.value);
			setOpen(false);
		},
		[onChange],
	);

	const nav = useListKeyboardNav({
		open,
		itemCount: results.length,
		onSelectIndex: (index) => {
			const item = results[index];
			if (item) selectOption(item);
		},
		onClose: () => setOpen(false),
	});

	const tableLabel = targetTable ? formatTableLabel(targetTable) : undefined;
	const resolvedPlaceholder = placeholder ?? (tableLabel ? `Link ${tableLabel.toLowerCase()} (1:1)…` : 'Link record (1:1)…');
	const resolvedSearchPlaceholder =
		searchPlaceholder ?? (tableLabel ? `Search ${tableLabel.toLowerCase()}…` : 'Search records…');
	const showCreate = Boolean(allowCreate && onCreateNew) && !disabled && !readOnly;
	const resolvedCreateLabel =
		createLabel ?? (query.trim() ? `Create "${query.trim()}"` : tableLabel ? `Create linked ${tableLabel.toLowerCase()}` : 'Create linked record');

	return (
		<div
			data-slot="has-one-picker-field"
			data-relation-type="hasOne"
			data-target-table={targetTable}
			className={cn(
				'w-full rounded-lg border border-input bg-background text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
				invalid && 'border-destructive/80 shadow-none',
				disabled && 'cursor-not-allowed bg-muted/45 opacity-64',
				className,
			)}
		>
			{selectedOption ? (
				<div className="flex items-center justify-between gap-2.5 px-3 py-2.5">
					<div className="flex min-w-0 items-center gap-2.5">
						{selectedOption.avatarUrl ? (
							<PickerAvatar option={selectedOption} size="md" />
						) : selectedOption.imageUrl ? (
							<PickerThumbnail option={selectedOption} size="md" />
						) : (
							<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground ring-1 ring-border/80">
								<Link2 aria-hidden="true" className="size-4" />
							</span>
						)}
						<div className="flex min-w-0 flex-col">
							<div className="flex items-center gap-1.5">
								<span className="truncate font-medium text-foreground">{selectedOption.label}</span>
								<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
									1:1
								</span>
								{selectedOption.badge && (
									<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
										{selectedOption.badge}
									</span>
								)}
							</div>
							{selectedOption.subtitle && (
								<span className="truncate text-xs text-muted-foreground">{selectedOption.subtitle}</span>
							)}
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-1">
						{(onOpenRecord || selectedOption.href) && (
							<button
								type="button"
								disabled={disabled}
								aria-label={`Open ${selectedOption.label}`}
								onClick={() => {
									if (onOpenRecord) onOpenRecord(selectedOption);
									else if (selectedOption.href) window.open(selectedOption.href, '_blank', 'noopener,noreferrer');
								}}
								className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								<ExternalLink className="size-3.5" />
							</button>
						)}
						{!disabled && !readOnly && (
							<Popover open={open} onOpenChange={setOpen}>
								<PopoverTrigger asChild>
									<button
										id={id}
										type="button"
										role="combobox"
										aria-expanded={open}
										aria-controls={listboxId}
										className="inline-flex h-7 items-center gap-1 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
									>
										<span>Change</span>
										<ChevronDown className="size-3 text-muted-foreground" />
									</button>
								</PopoverTrigger>
								<PopoverContent align="end" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
									<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
										<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
										<input
											type="text"
											value={query}
											onChange={(e) => setQuery(e.target.value)}
											placeholder={resolvedSearchPlaceholder}
											aria-label={resolvedSearchPlaceholder}
											autoFocus
											className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
										/>
										{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
									</div>
									<div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto p-1">
										{results.length === 0 ? (
											<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
												{loading ? 'Searching…' : emptyMessage}
											</div>
										) : (
											results.map((option, index) => {
												const isSelected = option.value === selectedId;
												const isActive = index === nav.activeIndex;
												return (
													<button
														key={option.value}
														type="button"
														role="option"
														aria-selected={isSelected}
														disabled={option.disabled}
														onMouseEnter={() => nav.setActiveIndex(index)}
														onClick={() => selectOption(option)}
														className={cn(
															'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
															isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
															isSelected && 'font-medium',
														)}
													>
														<span className="flex min-w-0 items-center gap-2">
															{option.avatarUrl ? (
																<PickerAvatar option={option} size="sm" />
															) : option.imageUrl ? (
																<PickerThumbnail option={option} size="sm" />
															) : (
																<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
															)}
															<span className="flex min-w-0 flex-col">
																<span className="truncate">
																	<HighlightedText text={option.label} query={query} />
																</span>
																{option.subtitle && (
																	<span className="truncate text-xs font-normal text-muted-foreground">
																		<HighlightedText text={option.subtitle} query={query} />
																	</span>
																)}
															</span>
														</span>
														{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
													</button>
												);
											})
										)}
									</div>
									<LoadMoreFooter
										hasNextPage={hasNextPage}
										loadingMore={loadingMore}
										loadedCount={results.length}
										totalCount={totalCount}
										onLoadMore={loadMore}
									/>
									{showCreate && (
										<div className="border-t border-border/80 p-1">
											<button
												type="button"
												onClick={() => {
													onCreateNew?.(query.trim());
													setOpen(false);
												}}
												className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-accent"
											>
												<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
												<span className="truncate">{resolvedCreateLabel}</span>
											</button>
										</div>
									)}
								</PopoverContent>
							</Popover>
						)}
						{clearable && !disabled && !readOnly && (
							<button
								type="button"
								aria-label="Unlink record"
								onClick={() => onChange?.('')}
								className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								<Unlink className="size-3.5" />
							</button>
						)}
					</div>
				</div>
			) : (
				<div className="flex items-center justify-between gap-2 px-2.5 py-2">
					<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
						<PopoverTrigger asChild>
							<button
								id={id}
								type="button"
								role="combobox"
								aria-expanded={open}
								aria-controls={listboxId}
								disabled={disabled}
								className="flex min-h-6 min-w-0 flex-1 items-center gap-2 text-start text-muted-foreground outline-none hover:text-foreground"
							>
								<Link2 aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{resolvedPlaceholder}</span>
							</button>
						</PopoverTrigger>
						<PopoverContent align="start" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
							<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
								<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
								<input
									type="text"
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									placeholder={resolvedSearchPlaceholder}
									aria-label={resolvedSearchPlaceholder}
									autoFocus
									className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
								/>
								{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
								{targetTable && (
									<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
										{targetTable}
									</span>
								)}
							</div>
							<div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto p-1">
								{results.length === 0 ? (
									<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
										{loading ? 'Searching…' : emptyMessage}
									</div>
								) : (
									results.map((option, index) => {
										const isActive = index === nav.activeIndex;
										return (
											<button
												key={option.value}
												type="button"
												role="option"
												aria-selected={false}
												disabled={option.disabled}
												onMouseEnter={() => nav.setActiveIndex(index)}
												onClick={() => selectOption(option)}
												className={cn(
													'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
													isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
												)}
											>
												<span className="flex min-w-0 items-center gap-2">
													{option.avatarUrl ? (
														<PickerAvatar option={option} size="sm" />
													) : option.imageUrl ? (
														<PickerThumbnail option={option} size="sm" />
													) : (
														<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
													)}
													<span className="flex min-w-0 flex-col">
														<span className="truncate">
															<HighlightedText text={option.label} query={query} />
														</span>
														{option.subtitle && (
															<span className="truncate text-xs font-normal text-muted-foreground">
																<HighlightedText text={option.subtitle} query={query} />
															</span>
														)}
													</span>
												</span>
											</button>
										);
									})
								)}
							</div>
							<LoadMoreFooter
								hasNextPage={hasNextPage}
								loadingMore={loadingMore}
								loadedCount={results.length}
								totalCount={totalCount}
								onLoadMore={loadMore}
							/>
							{showCreate && (
								<div className="border-t border-border/80 p-1">
									<button
										type="button"
										onClick={() => {
											onCreateNew?.(query.trim());
											setOpen(false);
										}}
										className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-accent"
									>
										<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
										<span className="truncate">{resolvedCreateLabel}</span>
									</button>
								</div>
							)}
						</PopoverContent>
					</Popover>
					{showCreate && (
						<button
							type="button"
							onClick={() => onCreateNew?.('')}
							className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
						>
							<Plus className="size-3" />
							<span>New</span>
						</button>
					)}
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// 2. HasManyPickerField (RelationHasMany — 1:N inline sub-records / list-link)
// ---------------------------------------------------------------------------

export interface HasManyPickerFieldProps extends PickerFieldMapping {
	id?: string;
	value?: readonly string[] | null;
	onChange?: (value: string[]) => void;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	foreignKeyField?: string;
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	onOpenRecord?: (option: PickerOption) => void;
	allowCreate?: boolean;
	createLabel?: string;
	onCreateNew?: (query: string) => void;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function HasManyPickerField({
	id,
	value,
	onChange,
	options,
	records,
	targetTable,
	foreignKeyField,
	queryParams,
	valueField,
	labelField,
	subtitleField,
	avatarField,
	imageField,
	onSearch,
	onFetchPage,
	placeholder,
	searchPlaceholder,
	emptyMessage = 'No matching child records.',
	onOpenRecord,
	allowCreate = false,
	createLabel,
	onCreateNew,
	disabled,
	readOnly,
	invalid,
	className,
}: HasManyPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [expanded, setExpanded] = React.useState(false);
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const mapping = React.useMemo(
		() => ({ valueField, labelField, subtitleField, avatarField, imageField }),
		[valueField, labelField, subtitleField, avatarField, imageField],
	);

	const staticOptions = React.useMemo(
		() => mergePickerOptions(options, records, mapping, targetTable),
		[options, records, mapping, targetTable],
	);

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of staticOptions) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, staticOptions, results]);

	const selectedValues = React.useMemo<string[]>(
		() => (Array.isArray(value) ? value.map(String).filter(Boolean) : []),
		[value],
	);

	const selectedOptions = React.useMemo(
		() => selectedValues.map((val) => optionLookup.get(val) ?? { value: val, label: val, table: targetTable }),
		[selectedValues, optionLookup, targetTable],
	);

	const previewLimit = queryParams?.subselectionCount && queryParams.subselectionCount > 0 ? queryParams.subselectionCount : 5;
	const visibleRows = expanded ? selectedOptions : selectedOptions.slice(0, previewLimit);
	const hiddenRowCount = Math.max(0, selectedOptions.length - visibleRows.length);

	const toggleOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled || disabled || readOnly) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			const exists = selectedValues.includes(option.value);
			const next = exists
				? selectedValues.filter((v) => v !== option.value)
				: [...selectedValues, option.value];
			onChange?.(next);
		},
		[disabled, readOnly, selectedValues, onChange],
	);

	const nav = useListKeyboardNav({
		open,
		itemCount: results.length,
		onSelectIndex: (index) => {
			const item = results[index];
			if (item) toggleOption(item);
		},
		onClose: () => setOpen(false),
	});

	const tableLabel = targetTable ? formatTableLabel(targetTable) : 'Records';
	const resolvedSearchPlaceholder =
		searchPlaceholder ?? `Search ${tableLabel.toLowerCase()} to link…`;
	const showCreate = Boolean(allowCreate && onCreateNew) && !disabled && !readOnly;
	const resolvedCreateLabel =
		createLabel ?? (query.trim() ? `Create "${query.trim()}"` : `New ${tableLabel.toLowerCase()}`);

	return (
		<div
			data-slot="has-many-picker-field"
			data-relation-type="hasMany"
			data-target-table={targetTable}
			className={cn(
				'w-full overflow-hidden rounded-lg border border-input bg-background text-sm text-foreground shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 shadow-none',
				disabled && 'cursor-not-allowed bg-muted/45 opacity-64',
				className,
			)}
		>
			<div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3 py-2">
				<div className="flex min-w-0 items-center gap-2">
					<Layers aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					<span className="truncate text-xs font-medium text-foreground">{tableLabel}</span>
					<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
						{selectedOptions.length} linked
					</span>
					{foreignKeyField && (
						<span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground sm:inline">
							via {foreignKeyField}
						</span>
					)}
				</div>
				{!disabled && !readOnly && (
					<div className="flex shrink-0 items-center gap-1">
						<Popover open={open} onOpenChange={setOpen}>
							<PopoverTrigger asChild>
								<button
									id={id}
									type="button"
									role="combobox"
									aria-expanded={open}
									aria-controls={listboxId}
									className="inline-flex h-7 items-center gap-1 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
								>
									<Plus className="size-3" />
									<span>Link</span>
								</button>
							</PopoverTrigger>
							<PopoverContent align="end" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
								<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
									<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
									<input
										type="text"
										value={query}
										onChange={(e) => setQuery(e.target.value)}
										placeholder={resolvedSearchPlaceholder}
										aria-label={resolvedSearchPlaceholder}
										autoFocus
										className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
									/>
									{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
								</div>
								<div id={listboxId} role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto p-1">
									{results.length === 0 ? (
										<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
											{loading ? 'Searching…' : emptyMessage}
										</div>
									) : (
										results.map((option, index) => {
											const isSelected = selectedValues.includes(option.value);
											const isActive = index === nav.activeIndex;
											return (
												<button
													key={option.value}
													type="button"
													role="option"
													aria-selected={isSelected}
													disabled={option.disabled}
													onMouseEnter={() => nav.setActiveIndex(index)}
													onClick={() => toggleOption(option)}
													className={cn(
														'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
														isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
														isSelected && 'font-medium',
													)}
												>
													<span className="flex min-w-0 items-center gap-2">
														{option.avatarUrl ? (
															<PickerAvatar option={option} size="sm" />
														) : option.imageUrl ? (
															<PickerThumbnail option={option} size="sm" />
														) : (
															<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
														)}
														<span className="flex min-w-0 flex-col">
															<span className="truncate">
																<HighlightedText text={option.label} query={query} />
															</span>
															{option.subtitle && (
																<span className="truncate text-xs font-normal text-muted-foreground">
																	<HighlightedText text={option.subtitle} query={query} />
																</span>
															)}
														</span>
													</span>
													{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
												</button>
											);
										})
									)}
								</div>
								<LoadMoreFooter
									hasNextPage={hasNextPage}
									loadingMore={loadingMore}
									loadedCount={results.length}
									totalCount={totalCount}
									onLoadMore={loadMore}
								/>
								{showCreate && (
									<div className="border-t border-border/80 p-1">
										<button
											type="button"
											onClick={() => {
												onCreateNew?.(query.trim());
												setOpen(false);
											}}
											className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-accent"
										>
											<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
											<span className="truncate">{resolvedCreateLabel}</span>
										</button>
									</div>
								)}
							</PopoverContent>
						</Popover>
						{showCreate && (
							<button
								type="button"
								onClick={() => onCreateNew?.('')}
								className="inline-flex h-7 items-center gap-1 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
							>
								<Plus className="size-3" />
								<span>Add</span>
							</button>
						)}
					</div>
				)}
			</div>

			{selectedOptions.length === 0 ? (
				<div className="px-3 py-4 text-center text-xs text-muted-foreground">
					{placeholder ?? `No ${tableLabel.toLowerCase()} linked yet.`}
				</div>
			) : (
				<ul className="divide-y divide-border/60">
					{visibleRows.map((item) => (
						<li key={item.value} className="flex items-center justify-between gap-2 px-3 py-2">
							<div className="flex min-w-0 items-center gap-2">
								{item.avatarUrl ? (
									<PickerAvatar option={item} size="sm" />
								) : item.imageUrl ? (
									<PickerThumbnail option={item} size="sm" />
								) : (
									<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
								)}
								<div className="flex min-w-0 flex-col">
									<span className="truncate text-sm font-medium text-foreground">{item.label}</span>
									{item.subtitle && <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>}
								</div>
							</div>
							<div className="flex shrink-0 items-center gap-1">
								{item.badge && (
									<span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{item.badge}</span>
								)}
								{(onOpenRecord || item.href) && (
									<button
										type="button"
										aria-label={`Open ${item.label}`}
										onClick={() => {
											if (onOpenRecord) onOpenRecord(item);
											else if (item.href) window.open(item.href, '_blank', 'noopener,noreferrer');
										}}
										className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
									>
										<ExternalLink className="size-3" />
									</button>
								)}
								{!disabled && !readOnly && (
									<button
										type="button"
										aria-label={`Unlink ${item.label}`}
										onClick={() => onChange?.(selectedValues.filter((v) => v !== item.value))}
										className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
									>
										<X className="size-3" />
									</button>
								)}
							</div>
						</li>
					))}
				</ul>
			)}

			{(hiddenRowCount > 0 || (expanded && selectedOptions.length > previewLimit)) && (
				<div className="border-t border-border/60 bg-muted/20 px-3 py-1.5">
					<button
						type="button"
						onClick={() => setExpanded((prev) => !prev)}
						className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
					>
						{expanded ? 'Show fewer' : `Show ${hiddenRowCount} more`}
					</button>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// 3. ManyToManyPickerField (RelationManyToMany — junction multi-select + metadata)
// ---------------------------------------------------------------------------

export interface JunctionFieldDef {
	name: string;
	label?: string;
	type?: 'text' | 'number' | 'select' | 'boolean';
	options?: readonly string[];
	placeholder?: string;
}

export interface ManyToManyLinkItem {
	id: string;
	meta?: Record<string, unknown>;
}

export interface ManyToManyPickerFieldProps extends PickerFieldMapping {
	id?: string;
	/** Accepts either plain target IDs (`string[]`) or junction link objects (`ManyToManyLinkItem[]`). */
	value?: readonly (string | ManyToManyLinkItem)[] | null;
	onChange?: (value: string[] | ManyToManyLinkItem[]) => void;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	junctionTable?: string;
	sourceField?: string;
	targetField?: string;
	/** Optional extra columns on the junction table (e.g. `role`, `sort_order`, `weight`). */
	junctionFields?: readonly JunctionFieldDef[];
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	allowCreate?: boolean;
	createLabel?: string;
	onCreateNew?: (query: string) => void;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

function normalizeManyToManyValue(
	value: readonly (string | ManyToManyLinkItem)[] | null | undefined,
): ManyToManyLinkItem[] {
	if (!Array.isArray(value)) return [];
	const items: ManyToManyLinkItem[] = [];
	for (const entry of value) {
		if (typeof entry === 'string' && entry.length > 0) {
			items.push({ id: entry });
		} else if (entry && typeof entry === 'object' && typeof entry.id === 'string' && entry.id.length > 0) {
			items.push({ id: entry.id, ...(entry.meta ? { meta: entry.meta } : {}) });
		}
	}
	return items;
}

export function ManyToManyPickerField({
	id,
	value,
	onChange,
	options,
	records,
	targetTable,
	junctionTable,
	junctionFields,
	queryParams,
	valueField,
	labelField,
	subtitleField,
	avatarField,
	imageField,
	onSearch,
	onFetchPage,
	placeholder,
	searchPlaceholder,
	emptyMessage = 'No matching records.',
	allowCreate = false,
	createLabel,
	onCreateNew,
	disabled,
	readOnly,
	invalid,
	className,
}: ManyToManyPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const hasJunctionMeta = Boolean(junctionFields && junctionFields.length > 0);
	const items = React.useMemo(() => normalizeManyToManyValue(value), [value]);
	const selectedIds = React.useMemo(() => items.map((i) => i.id), [items]);

	const mapping = React.useMemo(
		() => ({ valueField, labelField, subtitleField, avatarField, imageField }),
		[valueField, labelField, subtitleField, avatarField, imageField],
	);

	const staticOptions = React.useMemo(
		() => mergePickerOptions(options, records, mapping, targetTable),
		[options, records, mapping, targetTable],
	);

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of staticOptions) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, staticOptions, results]);

	const emitNext = React.useCallback(
		(nextItems: ManyToManyLinkItem[]) => {
			if (hasJunctionMeta) {
				onChange?.(nextItems);
			} else {
				onChange?.(nextItems.map((i) => i.id));
			}
		},
		[hasJunctionMeta, onChange],
	);

	const toggleOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled || disabled || readOnly) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			const exists = items.some((i) => i.id === option.value);
			const nextItems = exists
				? items.filter((i) => i.id !== option.value)
				: [...items, { id: option.value, ...(hasJunctionMeta ? { meta: {} } : {}) }];
			emitNext(nextItems);
		},
		[disabled, readOnly, items, hasJunctionMeta, emitNext],
	);

	const updateMeta = React.useCallback(
		(itemId: string, fieldName: string, fieldValue: unknown) => {
			if (disabled || readOnly) return;
			const nextItems = items.map((item) =>
				item.id === itemId ? { ...item, meta: { ...(item.meta ?? {}), [fieldName]: fieldValue } } : item,
			);
			emitNext(nextItems);
		},
		[disabled, readOnly, items, emitNext],
	);

	const nav = useListKeyboardNav({
		open,
		itemCount: results.length,
		onSelectIndex: (index) => {
			const item = results[index];
			if (item) toggleOption(item);
		},
		onClose: () => setOpen(false),
	});

	const tableLabel = targetTable ? formatTableLabel(targetTable) : 'Records';
	const resolvedSearchPlaceholder =
		searchPlaceholder ?? `Search ${tableLabel.toLowerCase()}…`;
	const showCreate = Boolean(allowCreate && onCreateNew) && !disabled && !readOnly;
	const resolvedCreateLabel =
		createLabel ?? (query.trim() ? `Create "${query.trim()}"` : `New ${tableLabel.toLowerCase()}`);

	return (
		<div
			data-slot="many-to-many-picker-field"
			data-relation-type="manyToMany"
			data-target-table={targetTable}
			data-junction-table={junctionTable}
			className={cn(
				'w-full overflow-hidden rounded-lg border border-input bg-background text-sm text-foreground shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 shadow-none',
				disabled && 'cursor-not-allowed bg-muted/45 opacity-64',
				className,
			)}
		>
			<div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3 py-2">
				<div className="flex min-w-0 items-center gap-2">
					<SlidersHorizontal aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					<span className="truncate text-xs font-medium text-foreground">{tableLabel}</span>
					{junctionTable && (
						<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
							{junctionTable}
						</span>
					)}
					<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
						M:N · {items.length}
					</span>
				</div>
				{!disabled && !readOnly && (
					<Popover open={open} onOpenChange={setOpen}>
						<PopoverTrigger asChild>
							<button
								id={id}
								type="button"
								role="combobox"
								aria-expanded={open}
								aria-controls={listboxId}
								className="inline-flex h-7 items-center gap-1 rounded-md border border-border/80 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
							>
								<Plus className="size-3" />
								<span>Add</span>
							</button>
						</PopoverTrigger>
						<PopoverContent align="end" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
							<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
								<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
								<input
									type="text"
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									placeholder={resolvedSearchPlaceholder}
									aria-label={resolvedSearchPlaceholder}
									autoFocus
									className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
								/>
								{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
							</div>
							<div id={listboxId} role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto p-1">
								{results.length === 0 ? (
									<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
										{loading ? 'Searching…' : emptyMessage}
									</div>
								) : (
									results.map((option, index) => {
										const isSelected = selectedIds.includes(option.value);
										const isActive = index === nav.activeIndex;
										return (
											<button
												key={option.value}
												type="button"
												role="option"
												aria-selected={isSelected}
												disabled={option.disabled}
												onMouseEnter={() => nav.setActiveIndex(index)}
												onClick={() => toggleOption(option)}
												className={cn(
													'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
													isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
													isSelected && 'font-medium',
												)}
											>
												<span className="flex min-w-0 items-center gap-2">
													{option.avatarUrl ? (
														<PickerAvatar option={option} size="sm" />
													) : option.imageUrl ? (
														<PickerThumbnail option={option} size="sm" />
													) : (
														<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
													)}
													<span className="flex min-w-0 flex-col">
														<span className="truncate">
															<HighlightedText text={option.label} query={query} />
														</span>
														{option.subtitle && (
															<span className="truncate text-xs font-normal text-muted-foreground">
																<HighlightedText text={option.subtitle} query={query} />
															</span>
														)}
													</span>
												</span>
												{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
											</button>
										);
									})
								)}
							</div>
							<LoadMoreFooter
								hasNextPage={hasNextPage}
								loadingMore={loadingMore}
								loadedCount={results.length}
								totalCount={totalCount}
								onLoadMore={loadMore}
							/>
							{showCreate && (
								<div className="border-t border-border/80 p-1">
									<button
										type="button"
										onClick={() => {
											onCreateNew?.(query.trim());
											setOpen(false);
										}}
										className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-accent"
									>
										<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
										<span className="truncate">{resolvedCreateLabel}</span>
									</button>
								</div>
							)}
						</PopoverContent>
					</Popover>
				)}
			</div>

			{items.length === 0 ? (
				<div className="px-3 py-4 text-center text-xs text-muted-foreground">
					{placeholder ?? `No ${tableLabel.toLowerCase()} selected.`}
				</div>
			) : hasJunctionMeta ? (
				<ul className="divide-y divide-border/60">
					{items.map((entry) => {
						const opt = optionLookup.get(entry.id) ?? { value: entry.id, label: entry.id, table: targetTable };
						return (
							<li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
								<div className="flex min-w-0 items-center gap-2">
									{opt.avatarUrl ? (
										<PickerAvatar option={opt} size="sm" />
									) : opt.imageUrl ? (
										<PickerThumbnail option={opt} size="sm" />
									) : (
										<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
									)}
									<span className="truncate text-sm font-medium text-foreground">{opt.label}</span>
								</div>
								<div className="flex flex-wrap items-center gap-1.5">
									{junctionFields!.map((jf) => {
										const rawVal = entry.meta?.[jf.name];
										if (jf.type === 'select' && jf.options?.length) {
											return (
												<select
													key={jf.name}
													aria-label={`${opt.label} ${jf.label ?? jf.name}`}
													disabled={disabled || readOnly}
													value={typeof rawVal === 'string' ? rawVal : ''}
													onChange={(e) => updateMeta(entry.id, jf.name, e.target.value)}
													className="h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-ring"
												>
													<option value="">{jf.placeholder ?? jf.label ?? jf.name}</option>
													{jf.options.map((choice) => (
														<option key={choice} value={choice}>
															{choice}
														</option>
													))}
												</select>
											);
										}
										if (jf.type === 'boolean') {
											return (
												<label key={jf.name} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
													<input
														type="checkbox"
														disabled={disabled || readOnly}
														checked={Boolean(rawVal)}
														onChange={(e) => updateMeta(entry.id, jf.name, e.target.checked)}
														className="size-3.5 rounded border-input"
													/>
													<span>{jf.label ?? jf.name}</span>
												</label>
											);
										}
										return (
											<input
												key={jf.name}
												type={jf.type === 'number' ? 'number' : 'text'}
												aria-label={`${opt.label} ${jf.label ?? jf.name}`}
												disabled={disabled || readOnly}
												placeholder={jf.placeholder ?? jf.label ?? jf.name}
												value={rawVal === undefined || rawVal === null ? '' : String(rawVal)}
												onChange={(e) =>
													updateMeta(
														entry.id,
														jf.name,
														jf.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value,
													)
												}
												className="h-7 w-24 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
											/>
										);
									})}
									{!disabled && !readOnly && (
										<button
											type="button"
											aria-label={`Remove ${opt.label}`}
											onClick={() => emitNext(items.filter((i) => i.id !== entry.id))}
											className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
										>
											<X className="size-3" />
										</button>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			) : (
				<div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5">
					{items.map((entry) => {
						const opt = optionLookup.get(entry.id) ?? { value: entry.id, label: entry.id, table: targetTable };
						return (
							<span
								key={entry.id}
								className="inline-flex max-w-52 items-center gap-1.5 rounded-md border border-border/80 bg-muted/70 px-2 py-0.5 text-xs font-medium text-foreground"
							>
								{opt.avatarUrl ? (
									<PickerAvatar option={opt} size="xs" className="size-4 text-[9px]" />
								) : (
									<Link2 aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
								)}
								<span className="truncate">{opt.label}</span>
								{!disabled && !readOnly && (
									<button
										type="button"
										aria-label={`Remove ${opt.label}`}
										onClick={() => emitNext(items.filter((i) => i.id !== entry.id))}
										className="inline-flex size-3.5 items-center justify-center rounded-xs text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
									>
										<X className="size-2.5" />
									</button>
								)}
							</span>
						);
					})}
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// 4. HierarchyPickerField (Self-referencing parent/tree picker with cycle prevention)
// ---------------------------------------------------------------------------

export interface HierarchyOption extends PickerOption {
	parentId?: string | null;
}

export interface HierarchyPickerFieldProps extends PickerFieldMapping {
	id?: string;
	value?: string | null;
	onChange?: (value: string) => void;
	options?: readonly HierarchyOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	/** Column name holding the parent FK on each record (default `'parent_id'`). */
	parentField?: string;
	/** ID of the record being edited; excluded along with all its descendants to prevent cycles (`CheckNotEqual`). */
	currentRecordId?: string | null;
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

/** Collects `currentRecordId` and all its descendants so selecting any of them is blocked. */
export function collectDescendantIds(
	options: readonly HierarchyOption[],
	currentRecordId?: string | null,
): Set<string> {
	const blocked = new Set<string>();
	if (!currentRecordId) return blocked;
	blocked.add(currentRecordId);

	const childrenByParent = new Map<string, string[]>();
	for (const item of options) {
		if (!item.parentId) continue;
		const list = childrenByParent.get(item.parentId) ?? [];
		list.push(item.value);
		childrenByParent.set(item.parentId, list);
	}

	const stack = [currentRecordId];
	while (stack.length > 0) {
		const id = stack.pop()!;
		for (const childId of childrenByParent.get(id) ?? []) {
			if (!blocked.has(childId)) {
				blocked.add(childId);
				stack.push(childId);
			}
		}
	}
	return blocked;
}

interface FlattenedTreeNode {
	option: HierarchyOption;
	depth: number;
	path: string[];
	cycleBlocked: boolean;
}

function buildFlattenedTree(
	options: readonly HierarchyOption[],
	blockedIds: ReadonlySet<string>,
): FlattenedTreeNode[] {
	const byId = new Map<string, HierarchyOption>();
	const childrenByParent = new Map<string | null, HierarchyOption[]>();
	for (const opt of options) {
		byId.set(opt.value, opt);
	}
	for (const opt of options) {
		const parentKey = opt.parentId && byId.has(opt.parentId) ? opt.parentId : null;
		const list = childrenByParent.get(parentKey) ?? [];
		list.push(opt);
		childrenByParent.set(parentKey, list);
	}

	const flat: FlattenedTreeNode[] = [];
	const visited = new Set<string>();

	const visit = (parentKey: string | null, depth: number, ancestorPath: string[]) => {
		for (const node of childrenByParent.get(parentKey) ?? []) {
			if (visited.has(node.value)) continue;
			visited.add(node.value);
			const path = [...ancestorPath, node.label];
			flat.push({
				option: node,
				depth,
				path,
				cycleBlocked: blockedIds.has(node.value),
			});
			visit(node.value, depth + 1, path);
		}
	};

	visit(null, 0, []);
	// Include any orphan/cycle nodes not reachable from roots
	for (const opt of options) {
		if (!visited.has(opt.value)) {
			flat.push({
				option: opt,
				depth: 0,
				path: [opt.label],
				cycleBlocked: blockedIds.has(opt.value),
			});
		}
	}
	return flat;
}

export function HierarchyPickerField({
	id,
	value,
	onChange,
	options,
	records,
	targetTable,
	parentField = 'parent_id',
	currentRecordId,
	queryParams,
	valueField,
	labelField,
	subtitleField,
	avatarField,
	imageField,
	onSearch,
	onFetchPage,
	placeholder = 'Select parent node…',
	searchPlaceholder = 'Search hierarchy…',
	emptyMessage = 'No matching nodes.',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: HierarchyPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const listboxId = React.useId();

	const mapping = React.useMemo(
		() => ({ valueField, labelField, subtitleField, avatarField, imageField }),
		[valueField, labelField, subtitleField, avatarField, imageField],
	);

	const staticOptions = React.useMemo<HierarchyOption[]>(() => {
		const merged = mergePickerOptions(options, records, mapping, targetTable);
		const explicitParentById = new Map<string, string | null | undefined>();
		for (const opt of options ?? []) {
			explicitParentById.set(opt.value, opt.parentId);
		}
		return merged.map((opt) => {
			const explicit = explicitParentById.get(opt.value);
			const fromRaw = opt.raw?.[parentField];
			const parentId =
				explicit !== undefined
					? explicit
					: typeof fromRaw === 'string' && fromRaw.length > 0
						? fromRaw
						: null;
			return { ...opt, parentId };
		});
	}, [options, records, mapping, targetTable, parentField]);

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const remoteHierarchy = React.useMemo<HierarchyOption[]>(() => {
		if (!onSearch && !onFetchPage) return [];
		return results.map((opt) => {
			const fromRaw = opt.raw?.[parentField];
			return {
				...opt,
				parentId:
					(opt as HierarchyOption).parentId ??
					(typeof fromRaw === 'string' && fromRaw.length > 0 ? fromRaw : null),
			};
		});
	}, [onSearch, onFetchPage, results, parentField]);

	const blockedIds = React.useMemo(() => {
		if (remoteHierarchy.length === 0) {
			return collectDescendantIds(staticOptions, currentRecordId);
		}
		const merged = new Map<string, HierarchyOption>();
		for (const opt of staticOptions) merged.set(opt.value, opt);
		for (const opt of remoteHierarchy) merged.set(opt.value, opt);
		return collectDescendantIds(Array.from(merged.values()), currentRecordId);
	}, [staticOptions, remoteHierarchy, currentRecordId]);

	const allTreeNodes = React.useMemo(
		() => buildFlattenedTree(staticOptions, blockedIds),
		[staticOptions, blockedIds],
	);

	const visibleTreeNodes = React.useMemo(() => {
		const needle = query.trim().toLowerCase();
		if (!needle && !onSearch && !onFetchPage) return allTreeNodes;
		if (onSearch || onFetchPage) {
			return buildFlattenedTree(remoteHierarchy, blockedIds);
		}
		return allTreeNodes.filter(
			(node) =>
				node.option.label.toLowerCase().includes(needle) ||
				node.path.join(' / ').toLowerCase().includes(needle) ||
				node.option.subtitle?.toLowerCase().includes(needle),
		);
	}, [allTreeNodes, query, onSearch, onFetchPage, results, parentField, blockedIds]);

	const selectedId = typeof value === 'string' && value.length > 0 ? value : '';
	const selectedNode = allTreeNodes.find((n) => n.option.value === selectedId);

	const selectNode = React.useCallback(
		(node: FlattenedTreeNode) => {
			if (node.cycleBlocked || node.option.disabled) return;
			onChange?.(node.option.value);
			setOpen(false);
		},
		[onChange],
	);

	const nav = useListKeyboardNav({
		open,
		itemCount: visibleTreeNodes.length,
		onSelectIndex: (index) => {
			const node = visibleTreeNodes[index];
			if (node) selectNode(node);
		},
		onClose: () => setOpen(false),
	});

	return (
		<div
			data-slot="hierarchy-picker-field"
			data-relation-type="selfReference"
			data-target-table={targetTable}
			className={pickerBoxClass({
				invalid,
				readOnly,
				disabled,
				className: cn('justify-between gap-1 px-2.5', className),
			})}
		>
			<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button
						id={id}
						type="button"
						role="combobox"
						aria-expanded={open}
						aria-controls={listboxId}
						aria-invalid={invalid || undefined}
						disabled={disabled}
						className="flex min-h-8 min-w-0 flex-1 items-center gap-2 text-start outline-none"
					>
						<GitBranch aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
						{selectedNode ? (
							<span className="flex min-w-0 items-center gap-1 truncate">
								{selectedNode.path.map((segment, idx) => (
									<React.Fragment key={`${selectedNode.option.value}-${idx}`}>
										{idx > 0 && <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />}
										<span
											className={cn(
												'truncate',
												idx === selectedNode.path.length - 1
													? 'font-medium text-foreground'
													: 'text-xs text-muted-foreground',
											)}
										>
											{segment}
										</span>
									</React.Fragment>
								))}
							</span>
						) : selectedId ? (
							<span className="truncate font-medium">{selectedId}</span>
						) : (
							<span className="truncate text-muted-foreground">{placeholder}</span>
						)}
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
					<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
						<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
						<input
							type="text"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder={searchPlaceholder}
							aria-label={searchPlaceholder}
							autoFocus
							className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
						/>
						{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
					</div>
					<div id={listboxId} role="listbox" className="max-h-64 overflow-y-auto p-1">
						{visibleTreeNodes.length === 0 ? (
							<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
								{loading ? 'Searching…' : emptyMessage}
							</div>
						) : (
							visibleTreeNodes.map((node, index) => {
								const isSelected = node.option.value === selectedId;
								const isDisabled = node.cycleBlocked || Boolean(node.option.disabled);
								const isActive = index === nav.activeIndex;
								return (
									<button
										key={node.option.value}
										type="button"
										role="option"
										aria-selected={isSelected}
										aria-disabled={isDisabled || undefined}
										disabled={isDisabled}
										onMouseEnter={() => nav.setActiveIndex(index)}
										onClick={() => selectNode(node)}
										style={{ paddingLeft: `${8 + node.depth * 14}px` }}
										className={cn(
											'flex w-full items-center justify-between gap-2 rounded-md py-1.5 pr-2 text-start text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45',
											isActive && !isDisabled ? 'bg-accent text-accent-foreground' : !isDisabled && 'hover:bg-accent/60',
											isSelected && 'font-medium',
										)}
									>
										<span className="flex min-w-0 items-center gap-1.5">
											<GitBranch aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
											<span className="truncate">
												<HighlightedText text={node.option.label} query={query} />
											</span>
										</span>
										<span className="flex shrink-0 items-center gap-1.5">
											{node.cycleBlocked && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
													{node.option.value === currentRecordId ? 'Current' : 'Descendant'}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})
						)}
					</div>
					<LoadMoreFooter
						hasNextPage={hasNextPage}
						loadingMore={loadingMore}
						loadedCount={results.length}
						totalCount={totalCount}
						onLoadMore={loadMore}
					/>
				</PopoverContent>
			</Popover>

			<div className="flex shrink-0 items-center gap-0.5">
				{clearable && !disabled && !readOnly && selectedId && (
					<button
						type="button"
						aria-label="Clear parent selection"
						onClick={() => onChange?.('')}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Toggle hierarchy picker"
					onClick={() => setOpen((prev) => !prev)}
					className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					<ChevronDown className="size-4" />
				</button>
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// 5. SpatialRelationPickerField (RelationSpatial — PostGIS predicate relation)
// ---------------------------------------------------------------------------

export const SPATIAL_OPERATORS = [
	'st_contains',
	'st_within',
	'st_intersects',
	'st_covers',
	'st_coveredby',
	'st_overlaps',
	'st_touches',
	'st_dwithin',
] as const;

export type SpatialOperator = (typeof SPATIAL_OPERATORS)[number];

const SPATIAL_OPERATOR_LABELS: Record<SpatialOperator, string> = {
	st_contains: 'Contains',
	st_within: 'Within',
	st_intersects: 'Intersects',
	st_covers: 'Covers',
	st_coveredby: 'Covered by',
	st_overlaps: 'Overlaps',
	st_touches: 'Touches',
	st_dwithin: 'Within distance',
};

export interface SpatialRelationValue {
	targetId: string;
	operator: SpatialOperator;
	distance?: number;
	unit?: 'm' | 'km' | 'mi';
}

export interface SpatialRelationPickerFieldProps extends PickerFieldMapping {
	id?: string;
	value?: SpatialRelationValue | null;
	onChange?: (value: SpatialRelationValue | null) => void;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	sourceGeometryField?: string;
	targetGeometryField?: string;
	/** Default or fixed PostGIS spatial operator. */
	defaultOperator?: SpatialOperator;
	/** Allowed operators (defaults to all 8 whitelisted PostGIS operators). */
	allowedOperators?: readonly SpatialOperator[];
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function SpatialRelationPickerField({
	id,
	value,
	onChange,
	options,
	records,
	targetTable,
	sourceGeometryField,
	targetGeometryField,
	defaultOperator = 'st_dwithin',
	allowedOperators = SPATIAL_OPERATORS,
	queryParams,
	valueField,
	labelField,
	subtitleField,
	avatarField,
	imageField,
	onSearch,
	onFetchPage,
	placeholder,
	searchPlaceholder,
	emptyMessage = 'No matching spatial targets.',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: SpatialRelationPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const activeOperator: SpatialOperator = value?.operator ?? defaultOperator;
	const activeDistance = value?.distance ?? 500;
	const activeUnit = value?.unit ?? 'm';
	const selectedId = value?.targetId ?? '';

	const mapping = React.useMemo(
		() => ({ valueField, labelField, subtitleField, avatarField, imageField }),
		[valueField, labelField, subtitleField, avatarField, imageField],
	);

	const staticOptions = React.useMemo(
		() => mergePickerOptions(options, records, mapping, targetTable),
		[options, records, mapping, targetTable],
	);

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of staticOptions) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, staticOptions, results]);

	const selectedOption = selectedId
		? (optionLookup.get(selectedId) ?? { value: selectedId, label: selectedId, table: targetTable })
		: undefined;

	const emitValue = React.useCallback(
		(patch: Partial<SpatialRelationValue>) => {
			const nextOperator = patch.operator ?? activeOperator;
			const nextTargetId = patch.targetId !== undefined ? patch.targetId : selectedId;
			if (!nextTargetId) {
				onChange?.(null);
				return;
			}
			const next: SpatialRelationValue = {
				targetId: nextTargetId,
				operator: nextOperator,
				...(nextOperator === 'st_dwithin'
					? { distance: patch.distance ?? activeDistance, unit: patch.unit ?? activeUnit }
					: {}),
			};
			onChange?.(next);
		},
		[activeOperator, selectedId, activeDistance, activeUnit, onChange],
	);

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			emitValue({ targetId: option.value });
			setOpen(false);
		},
		[emitValue],
	);

	const nav = useListKeyboardNav({
		open,
		itemCount: results.length,
		onSelectIndex: (index) => {
			const item = results[index];
			if (item) selectOption(item);
		},
		onClose: () => setOpen(false),
	});

	const tableLabel = targetTable ? formatTableLabel(targetTable) : 'Target';
	const resolvedPlaceholder = placeholder ?? `Select ${tableLabel.toLowerCase()} geometry…`;
	const resolvedSearchPlaceholder = searchPlaceholder ?? `Search ${tableLabel.toLowerCase()}…`;

	return (
		<div
			data-slot="spatial-relation-picker-field"
			data-relation-type="spatial"
			data-target-table={targetTable}
			data-operator={activeOperator}
			className={cn(
				'w-full overflow-hidden rounded-lg border border-input bg-background text-sm text-foreground shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 shadow-none',
				disabled && 'cursor-not-allowed bg-muted/45 opacity-64',
				className,
			)}
		>
			<div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 bg-muted/30 px-2.5 py-1.5">
				<Compass aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
				<select
					aria-label="Spatial predicate operator"
					disabled={disabled || readOnly}
					value={activeOperator}
					onChange={(e) => emitValue({ operator: e.target.value as SpatialOperator })}
					className="h-7 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground outline-none focus:border-ring"
				>
					{allowedOperators.map((op) => (
						<option key={op} value={op}>
							{SPATIAL_OPERATOR_LABELS[op]} ({op})
						</option>
					))}
				</select>
				{activeOperator === 'st_dwithin' && (
					<div className="flex items-center gap-1">
						<input
							type="number"
							min={0}
							aria-label="Distance threshold"
							disabled={disabled || readOnly}
							value={activeDistance}
							onChange={(e) => emitValue({ distance: Number(e.target.value) || 0 })}
							className="h-7 w-20 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-ring"
						/>
						<select
							aria-label="Distance unit"
							disabled={disabled || readOnly}
							value={activeUnit}
							onChange={(e) => emitValue({ unit: e.target.value as 'm' | 'km' | 'mi' })}
							className="h-7 rounded-md border border-input bg-background px-1.5 text-xs text-foreground outline-none focus:border-ring"
						>
							<option value="m">m</option>
							<option value="km">km</option>
							<option value="mi">mi</option>
						</select>
					</div>
				)}
				{(sourceGeometryField || targetGeometryField) && (
					<span className="ml-auto hidden font-mono text-[10px] text-muted-foreground sm:inline">
						{sourceGeometryField ?? 'geom'} → {targetTable ? `${targetTable}.` : ''}
						{targetGeometryField ?? 'geom'}
					</span>
				)}
			</div>

			<div className="flex items-center justify-between gap-1 px-2.5 py-1.5">
				<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
					<PopoverTrigger asChild>
						<button
							id={id}
							type="button"
							role="combobox"
							aria-expanded={open}
							aria-controls={listboxId}
							aria-invalid={invalid || undefined}
							disabled={disabled}
							className="flex min-h-7 min-w-0 flex-1 items-center gap-2 text-start outline-none"
						>
							<MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
							{selectedOption ? (
								<span className="flex min-w-0 items-center gap-2">
									<span className="truncate font-medium text-foreground">{selectedOption.label}</span>
									{selectedOption.subtitle && (
										<span className="hidden truncate text-xs text-muted-foreground sm:inline">
											{selectedOption.subtitle}
										</span>
									)}
								</span>
							) : (
								<span className="truncate text-muted-foreground">{resolvedPlaceholder}</span>
							)}
						</button>
					</PopoverTrigger>
					<PopoverContent align="start" className="w-80 p-0" onKeyDown={nav.onKeyDown}>
						<div className="flex items-center gap-2 border-b border-border/80 px-2.5 py-2">
							<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
							<input
								type="text"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder={resolvedSearchPlaceholder}
								aria-label={resolvedSearchPlaceholder}
								autoFocus
								className="h-6 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
							/>
							{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
						</div>
						<div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto p-1">
							{results.length === 0 ? (
								<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
									{loading ? 'Searching…' : emptyMessage}
								</div>
							) : (
								results.map((option, index) => {
									const isSelected = option.value === selectedId;
									const isActive = index === nav.activeIndex;
									return (
										<button
											key={option.value}
											type="button"
											role="option"
											aria-selected={isSelected}
											disabled={option.disabled}
											onMouseEnter={() => nav.setActiveIndex(index)}
											onClick={() => selectOption(option)}
											className={cn(
												'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
												isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
												isSelected && 'font-medium',
											)}
										>
											<span className="flex min-w-0 items-center gap-2">
												<MapPin aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
												<span className="flex min-w-0 flex-col">
													<span className="truncate">
														<HighlightedText text={option.label} query={query} />
													</span>
													{option.subtitle && (
														<span className="truncate text-xs font-normal text-muted-foreground">
															<HighlightedText text={option.subtitle} query={query} />
														</span>
													)}
												</span>
											</span>
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</button>
									);
								})
							)}
						</div>
						<LoadMoreFooter
							hasNextPage={hasNextPage}
							loadingMore={loadingMore}
							loadedCount={results.length}
							totalCount={totalCount}
							onLoadMore={loadMore}
						/>
					</PopoverContent>
				</Popover>
				<div className="flex shrink-0 items-center gap-0.5">
					{clearable && !disabled && !readOnly && selectedId && (
						<button
							type="button"
							aria-label="Clear spatial target"
							onClick={() => onChange?.(null)}
							className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							<X className="size-3.5" />
						</button>
					)}
					<button
						type="button"
						disabled={disabled || readOnly}
						aria-label="Toggle spatial target picker"
						onClick={() => setOpen((prev) => !prev)}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
					>
						<ChevronDown className="size-4" />
					</button>
				</div>
			</div>
		</div>
	);
}
