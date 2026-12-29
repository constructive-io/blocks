'use client';

import * as React from 'react';
import {
	Check,
	ChevronDown,
	Database,
	ExternalLink,
	Image as ImageIcon,
	Link2,
	Loader2,
	Plus,
	Search,
	X,
} from 'lucide-react';

import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

// ---------------------------------------------------------------------------
// Shared types & helpers
// ---------------------------------------------------------------------------

export interface PickerOption {
	value: string;
	label: string;
	subtitle?: string;
	badge?: string;
	avatarUrl?: string;
	imageUrl?: string;
	initials?: string;
	href?: string;
	table?: string;
	disabled?: boolean;
	raw?: Record<string, unknown>;
}

export interface PickerFieldMapping {
	valueField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	imageField?: string;
}

export interface PolymorphicRefValue {
	table: string;
	id: string;
}

export interface RelationQueryParams {
	/** Specific fields to request in the relation query (e.g. `['id', 'name', 'avatarUrl']`). */
	selectFields?: readonly string[];
	/** Maximum number of nodes to fetch per page (cursor pagination page size). */
	first?: number;
	/** Maximum number of nested/subselected child items to fetch or preview. */
	subselectionCount?: number;
	/** Sort order passed to the relation query. */
	orderBy?: string | readonly string[];
	/** Additional filter predicate merged into the relation query. */
	filter?: Record<string, unknown>;
}

export interface PickerPageInfo {
	hasNextPage: boolean;
	endCursor?: string | null;
	hasPreviousPage?: boolean;
	startCursor?: string | null;
	totalCount?: number;
}

export interface PickerPageResult {
	items: readonly PickerOption[];
	pageInfo?: PickerPageInfo;
}

export interface PickerFetchParams {
	query: string;
	first: number;
	after?: string | null;
	selectFields?: readonly string[];
	subselectionCount?: number;
	orderBy?: string | readonly string[];
	filter?: Record<string, unknown>;
}

export type PickerFetchPageHandler = (
	params: PickerFetchParams,
) => Promise<PickerPageResult> | PickerPageResult;

export interface PolymorphicTarget {
	table: string;
	label?: string;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	valueField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	imageField?: string;
	queryParams?: RelationQueryParams;
	onSearch?: (query: string) => Promise<readonly PickerOption[]> | readonly PickerOption[];
	onFetchPage?: PickerFetchPageHandler;
}

export type PickerSearchHandler = (query: string) => Promise<readonly PickerOption[]> | readonly PickerOption[];

function readRecordString(record: Record<string, unknown>, key?: string): string | undefined {
	if (!key) return undefined;
	const value = record[key];
	if (value === undefined || value === null) return undefined;
	const text = String(value).trim();
	return text.length > 0 ? text : undefined;
}

/** Normalize raw database rows (`_meta` / `@constructive-io/data` records) into `PickerOption[]`. */
export function normalizePickerRecords(
	records: readonly Record<string, unknown>[] | undefined,
	mapping: PickerFieldMapping = {},
	table?: string,
): PickerOption[] {
	if (!records || records.length === 0) return [];
	const valueKey = mapping.valueField ?? 'id';
	const labelKey = mapping.labelField ?? 'label';
	const result: PickerOption[] = [];
	for (const record of records) {
		const value = readRecordString(record, valueKey);
		if (!value) continue;
		const label =
			readRecordString(record, labelKey) ??
			readRecordString(record, 'name') ??
			readRecordString(record, 'title') ??
			value;
		const subtitle = readRecordString(record, mapping.subtitleField);
		const avatarUrl = readRecordString(record, mapping.avatarField);
		const imageUrl = readRecordString(record, mapping.imageField);
		result.push({
			value,
			label,
			...(subtitle ? { subtitle } : {}),
			...(avatarUrl ? { avatarUrl } : {}),
			...(imageUrl ? { imageUrl } : {}),
			...(table ? { table } : {}),
			raw: record,
		});
	}
	return result;
}

export function mergePickerOptions(
	options: readonly PickerOption[] | undefined,
	records: readonly Record<string, unknown>[] | undefined,
	mapping: PickerFieldMapping,
	table?: string,
): PickerOption[] {
	const mapped = normalizePickerRecords(records, mapping, table);
	if (!options || options.length === 0) return mapped;
	if (mapped.length === 0) {
		return table ? options.map((o) => (o.table ? o : { ...o, table })) : [...options];
	}
	const seen = new Set(options.map((o) => o.value));
	const merged: PickerOption[] = table ? options.map((o) => (o.table ? o : { ...o, table })) : [...options];
	for (const item of mapped) {
		if (!seen.has(item.value)) {
			seen.add(item.value);
			merged.push(item);
		}
	}
	return merged;
}

function deriveInitials(label: string, explicit?: string): string {
	if (explicit && explicit.trim()) return explicit.trim().slice(0, 2).toUpperCase();
	const parts = label.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return '?';
	if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
	return `${parts[0]!.charAt(0)}${parts[parts.length - 1]!.charAt(0)}`.toUpperCase();
}

export function formatTableLabel(table: string, explicitLabel?: string): string {
	if (explicitLabel && explicitLabel.trim()) return explicitLabel.trim();
	return table
		.replace(/[_-]+/g, ' ')
		.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function pickerBoxClass({
	invalid,
	readOnly,
	disabled,
	multiline,
	className,
}: {
	invalid?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	multiline?: boolean;
	className?: string;
}) {
	return cn(
		'relative inline-flex w-full min-w-0 items-center rounded-lg border border-input bg-background bg-clip-padding text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32 dark:bg-clip-border',
		multiline ? 'min-h-10 py-1' : 'h-10',
		!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
		!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
		invalid &&
			'border-destructive/80 shadow-none focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20 dark:border-destructive/80 dark:focus-within:ring-destructive/24',
		readOnly && !disabled && 'bg-muted/55 text-foreground/90 shadow-none dark:bg-muted/30',
		disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25',
		className,
	);
}

/** Highlights matching substring in monochrome theme-aware style. */
export function HighlightedText({ text, query }: { text: string; query: string }) {
	const needle = query.trim();
	if (!needle) return <>{text}</>;
	const lowerText = text.toLowerCase();
	const lowerNeedle = needle.toLowerCase();
	const index = lowerText.indexOf(lowerNeedle);
	if (index < 0) return <>{text}</>;
	const before = text.slice(0, index);
	const match = text.slice(index, index + needle.length);
	const after = text.slice(index + needle.length);
	return (
		<>
			{before}
			<mark className="rounded-xs bg-foreground/12 px-0.5 font-medium text-foreground dark:bg-foreground/20">{match}</mark>
			{after}
		</>
	);
}

export function localFilterOptions(options: readonly PickerOption[], query: string): PickerOption[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...options];
	return options.filter((option) => {
		if (option.label.toLowerCase().includes(needle)) return true;
		if (option.value.toLowerCase().includes(needle)) return true;
		if (option.subtitle?.toLowerCase().includes(needle)) return true;
		if (option.badge?.toLowerCase().includes(needle)) return true;
		if (option.table?.toLowerCase().includes(needle)) return true;
		return false;
	});
}

const DEFAULT_PAGE_SIZE = 20;

export function useCursorPaginatedPicker({
	open,
	query,
	staticOptions,
	onSearch,
	onFetchPage,
	queryParams,
	debounceMs = 150,
}: {
	open: boolean;
	query: string;
	staticOptions: readonly PickerOption[];
	onSearch?: PickerSearchHandler;
	onFetchPage?: PickerFetchPageHandler;
	queryParams?: RelationQueryParams;
	debounceMs?: number;
}) {
	const pageSize = queryParams?.first && queryParams.first > 0 ? queryParams.first : DEFAULT_PAGE_SIZE;
	const paramsKey = React.useMemo(
		() =>
			JSON.stringify({
				selectFields: queryParams?.selectFields,
				first: pageSize,
				subselectionCount: queryParams?.subselectionCount,
				orderBy: queryParams?.orderBy,
				filter: queryParams?.filter,
			}),
		[
			queryParams?.selectFields,
			pageSize,
			queryParams?.subselectionCount,
			queryParams?.orderBy,
			queryParams?.filter,
		],
	);

	const [remoteItems, setRemoteItems] = React.useState<PickerOption[] | null>(null);
	const [pageInfo, setPageInfo] = React.useState<PickerPageInfo>({ hasNextPage: false, endCursor: null });
	const [localLimit, setLocalLimit] = React.useState(pageSize);
	const [loading, setLoading] = React.useState(false);
	const [loadingMore, setLoadingMore] = React.useState(false);
	const requestIdRef = React.useRef(0);

	// Reset local page limit whenever query or page size changes.
	React.useEffect(() => {
		setLocalLimit(pageSize);
	}, [query, pageSize, open]);

	// Fetch first page (cursor = null) when open / query / queryParams change.
	React.useEffect(() => {
		if (!onFetchPage && !onSearch) {
			setRemoteItems(null);
			setPageInfo({ hasNextPage: false, endCursor: null });
			setLoading(false);
			return;
		}
		if (!open) return;

		const currentId = ++requestIdRef.current;
		let cancelled = false;
		setLoading(true);
		setLoadingMore(false);

		const timer = setTimeout(() => {
			if (onFetchPage) {
				Promise.resolve(
					onFetchPage({
						query,
						first: pageSize,
						after: null,
						selectFields: queryParams?.selectFields,
						subselectionCount: queryParams?.subselectionCount,
						orderBy: queryParams?.orderBy,
						filter: queryParams?.filter,
					}),
				)
					.then((res) => {
						if (cancelled || currentId !== requestIdRef.current) return;
						setRemoteItems([...res.items]);
						setPageInfo(res.pageInfo ?? { hasNextPage: false, endCursor: null });
						setLoading(false);
					})
					.catch(() => {
						if (cancelled || currentId !== requestIdRef.current) return;
						setRemoteItems([]);
						setPageInfo({ hasNextPage: false, endCursor: null });
						setLoading(false);
					});
			} else if (onSearch) {
				Promise.resolve(onSearch(query))
					.then((items) => {
						if (cancelled || currentId !== requestIdRef.current) return;
						setRemoteItems([...items]);
						setPageInfo({ hasNextPage: false, endCursor: null, totalCount: items.length });
						setLoading(false);
					})
					.catch(() => {
						if (cancelled || currentId !== requestIdRef.current) return;
						setRemoteItems([]);
						setPageInfo({ hasNextPage: false, endCursor: null });
						setLoading(false);
					});
			}
		}, query.trim() ? debounceMs : 0);

		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [open, query, onFetchPage, onSearch, pageSize, paramsKey, debounceMs, queryParams]);

	const filteredStatic = React.useMemo(
		() => localFilterOptions(staticOptions, query),
		[staticOptions, query],
	);

	const hasExplicitLocalLimit = queryParams?.first != null && queryParams.first > 0;

	const results = React.useMemo(() => {
		const staticSlice = hasExplicitLocalLimit ? filteredStatic.slice(0, localLimit) : filteredStatic;
		if (onFetchPage || onSearch) {
			return remoteItems ?? staticSlice;
		}
		return staticSlice;
	}, [onFetchPage, onSearch, remoteItems, filteredStatic, localLimit, hasExplicitLocalLimit]);

	const hasNextPage = onFetchPage
		? Boolean(pageInfo.hasNextPage)
		: !onSearch && hasExplicitLocalLimit && filteredStatic.length > localLimit;

	const totalCount = onFetchPage
		? pageInfo.totalCount
		: onSearch
			? remoteItems?.length
			: filteredStatic.length;

	const loadMore = React.useCallback(() => {
		if (loading || loadingMore || !hasNextPage) return;
		if (!onFetchPage) {
			setLocalLimit((prev) => prev + pageSize);
			return;
		}
		const currentId = requestIdRef.current;
		setLoadingMore(true);
		Promise.resolve(
			onFetchPage({
				query,
				first: pageSize,
				after: pageInfo.endCursor ?? null,
				selectFields: queryParams?.selectFields,
				subselectionCount: queryParams?.subselectionCount,
				orderBy: queryParams?.orderBy,
				filter: queryParams?.filter,
			}),
		)
			.then((res) => {
				if (currentId !== requestIdRef.current) return;
				setRemoteItems((prev) => {
					const base = prev ?? [];
					const seen = new Set(base.map((item) => item.value));
					const merged = [...base];
					for (const item of res.items) {
						if (!seen.has(item.value)) {
							seen.add(item.value);
							merged.push(item);
						}
					}
					return merged;
				});
				setPageInfo(res.pageInfo ?? { hasNextPage: false, endCursor: null });
				setLoadingMore(false);
			})
			.catch(() => {
				if (currentId !== requestIdRef.current) return;
				setLoadingMore(false);
			});
	}, [loading, loadingMore, hasNextPage, onFetchPage, query, pageSize, pageInfo.endCursor, queryParams]);

	return {
		results,
		loading,
		loadingMore,
		hasNextPage,
		endCursor: pageInfo.endCursor ?? null,
		totalCount,
		loadMore,
	};
}

function usePickerSearch({
	open,
	query,
	staticOptions,
	onSearch,
	debounceMs = 150,
}: {
	open: boolean;
	query: string;
	staticOptions: readonly PickerOption[];
	onSearch?: PickerSearchHandler;
	debounceMs?: number;
}) {
	const { results, loading } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions,
		onSearch,
		debounceMs,
	});
	return { results, loading };
}

export function PickerAvatar({
	option,
	size = 'sm',
	className,
}: {
	option: PickerOption;
	size?: 'xs' | 'sm' | 'md';
	className?: string;
}) {
	const sizeClass =
		size === 'xs'
			? 'size-5 text-[10px]'
			: size === 'md'
				? 'size-8 text-xs'
				: 'size-6 text-[11px]';

	if (option.avatarUrl) {
		return (
			<img
				src={option.avatarUrl}
				alt={option.label}
				className={cn(
					'shrink-0 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15',
					sizeClass,
					className,
				)}
			/>
		);
	}

	return (
		<span
			aria-hidden="true"
			className={cn(
				'inline-flex shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-foreground/85 ring-1 ring-border/80',
				sizeClass,
				className,
			)}
		>
			{deriveInitials(option.label, option.initials)}
		</span>
	);
}

export function PickerThumbnail({
	option,
	size = 'sm',
	className,
}: {
	option: PickerOption;
	size?: 'sm' | 'md';
	className?: string;
}) {
	const src = option.imageUrl ?? option.avatarUrl;
	const sizeClass = size === 'sm' ? 'size-6 rounded-md' : 'size-9 rounded-md';

	if (src) {
		return (
			<img
				src={src}
				alt={option.label}
				className={cn(
					'shrink-0 object-cover ring-1 ring-black/10 dark:ring-white/15',
					sizeClass,
					className,
				)}
			/>
		);
	}

	return (
		<span
			aria-hidden="true"
			className={cn(
				'inline-flex shrink-0 items-center justify-center bg-muted text-muted-foreground ring-1 ring-border/80',
				sizeClass,
				className,
			)}
		>
			<ImageIcon className={size === 'sm' ? 'size-3.5' : 'size-4'} />
		</span>
	);
}

export function useListKeyboardNav({
	open,
	itemCount,
	onSelectIndex,
	onClose,
}: {
	open: boolean;
	itemCount: number;
	onSelectIndex: (index: number) => void;
	onClose: () => void;
}) {
	const [activeIndex, setActiveIndex] = React.useState(0);

	React.useEffect(() => {
		if (!open) {
			setActiveIndex(0);
		} else if (activeIndex >= itemCount) {
			setActiveIndex(Math.max(0, itemCount - 1));
		}
	}, [open, itemCount, activeIndex]);

	const onKeyDown = React.useCallback(
		(event: React.KeyboardEvent) => {
			if (!open) return;
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				if (itemCount > 0) setActiveIndex((prev) => (prev + 1) % itemCount);
			} else if (event.key === 'ArrowUp') {
				event.preventDefault();
				if (itemCount > 0) setActiveIndex((prev) => (prev - 1 + itemCount) % itemCount);
			} else if (event.key === 'Home') {
				event.preventDefault();
				setActiveIndex(0);
			} else if (event.key === 'End') {
				event.preventDefault();
				if (itemCount > 0) setActiveIndex(itemCount - 1);
			} else if (event.key === 'Enter') {
				if (event.target instanceof HTMLElement && event.target.closest('button:not([role="option"])')) return;
				if (itemCount > 0 && activeIndex >= 0 && activeIndex < itemCount) {
					event.preventDefault();
					onSelectIndex(activeIndex);
				}
			} else if (event.key === 'Escape') {
				event.preventDefault();
				onClose();
			}
		},
		[open, itemCount, activeIndex, onSelectIndex, onClose],
	);

	return { activeIndex, setActiveIndex, onKeyDown };
}

// ---------------------------------------------------------------------------
// 1. RelationPickerField (single FK ID & multiple M:N / FK-array record links)
// ---------------------------------------------------------------------------

export interface RelationPickerFieldProps extends PickerFieldMapping {
	id?: string;
	value?: string | string[] | null;
	onChange?: (value: string | string[]) => void;
	multiple?: boolean;
	options?: readonly PickerOption[];
	records?: readonly Record<string, unknown>[];
	targetTable?: string;
	/** Scope columns shared between source and target table (`RelationBelongsTo.scope_fields`). */
	scopeFields?: readonly string[];
	/** Query parameters (selectFields, first, subselectionCount, orderBy, filter) for automatic cursor pagination. */
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	/** Cursor-paginated page fetcher; automatically manages `after` / `endCursor` and `hasNextPage`. */
	onFetchPage?: PickerFetchPageHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	onOpenRecord?: (option: PickerOption) => void;
	allowCreate?: boolean;
	createLabel?: string;
	onCreateNew?: (query: string) => void;
	clearable?: boolean;
	maxVisible?: number;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function RelationPickerField({
	id,
	value,
	onChange,
	multiple = false,
	options,
	records,
	targetTable,
	scopeFields,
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
	maxVisible,
	disabled,
	readOnly,
	invalid,
	className,
}: RelationPickerFieldProps) {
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

	const selectedValues = React.useMemo<string[]>(() => {
		if (multiple) {
			return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
		}
		if (typeof value === 'string' && value.length > 0) return [value];
		return [];
	}, [value, multiple]);

	const selectedOptions = React.useMemo(
		() => selectedValues.map((val) => optionLookup.get(val) ?? { value: val, label: val, table: targetTable }),
		[selectedValues, optionLookup, targetTable],
	);

	const singleSelected = !multiple ? selectedOptions[0] : undefined;

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			if (multiple) {
				const exists = selectedValues.includes(option.value);
				const next = exists
					? selectedValues.filter((v) => v !== option.value)
					: [...selectedValues, option.value];
				onChange?.(next);
			} else {
				onChange?.(option.value);
				setOpen(false);
			}
		},
		[multiple, selectedValues, onChange],
	);

	const removeValue = React.useCallback(
		(val: string) => {
			if (disabled || readOnly) return;
			if (multiple) {
				onChange?.(selectedValues.filter((v) => v !== val));
			} else {
				onChange?.('');
			}
		},
		[disabled, readOnly, multiple, selectedValues, onChange],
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
	const resolvedPlaceholder = placeholder ?? (tableLabel ? `Select ${tableLabel.toLowerCase()}…` : 'Select record…');
	const resolvedSearchPlaceholder =
		searchPlaceholder ?? (tableLabel ? `Search ${tableLabel.toLowerCase()}…` : 'Search records…');
	const showCreate = Boolean(onCreateNew) && !disabled && !readOnly;
	const resolvedCreateLabel =
		createLabel ?? (query.trim() ? `Create "${query.trim()}"` : tableLabel ? `Create new ${tableLabel.toLowerCase()}` : 'Create new record');

	const visibleSelected = multiple && maxVisible != null ? selectedOptions.slice(0, maxVisible) : selectedOptions;
	const hiddenCount = multiple && maxVisible != null ? Math.max(0, selectedOptions.length - visibleSelected.length) : 0;

	return (
		<div
			data-slot="relation-picker-field"
			data-target-table={targetTable}
			className={pickerBoxClass({
				invalid,
				readOnly,
				disabled,
				multiline: multiple && selectedOptions.length > 0,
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
						{multiple ? (
							selectedOptions.length > 0 ? (
								<span className="flex flex-wrap items-center gap-1 py-0.5">
									{visibleSelected.map((item) => (
										<span
											key={item.value}
											className="inline-flex max-w-44 items-center gap-1 rounded-md border border-border/80 bg-muted/70 px-1.5 py-0.5 text-xs font-medium text-foreground"
										>
											{item.avatarUrl ? (
												<PickerAvatar option={item} size="xs" className="size-4 text-[9px]" />
											) : item.imageUrl ? (
												<PickerThumbnail option={item} size="sm" className="size-4 rounded-xs" />
											) : (
												<Link2 aria-hidden="true" className="size-3 shrink-0 text-muted-foreground" />
											)}
											<span className="truncate">{item.label}</span>
											{!disabled && !readOnly && (
												<span
													role="button"
													tabIndex={-1}
													aria-label={`Remove ${item.label}`}
													onClick={(e) => {
														e.preventDefault();
														e.stopPropagation();
														removeValue(item.value);
													}}
													className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
												>
													<X className="size-2.5" />
												</span>
											)}
										</span>
									))}
									{hiddenCount > 0 && (
										<span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
											+{hiddenCount}
										</span>
									)}
								</span>
							) : (
								<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
									<Link2 aria-hidden="true" className="size-4 shrink-0" />
									<span className="truncate">{resolvedPlaceholder}</span>
								</span>
							)
						) : singleSelected ? (
							<span className="flex min-w-0 items-center gap-2">
								{singleSelected.avatarUrl ? (
									<PickerAvatar option={singleSelected} size="sm" />
								) : singleSelected.imageUrl ? (
									<PickerThumbnail option={singleSelected} size="sm" />
								) : (
									<Link2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
								)}
								<span className="truncate font-medium">{singleSelected.label}</span>
								{singleSelected.subtitle && (
									<span className="hidden truncate text-xs text-muted-foreground sm:inline">
										{singleSelected.subtitle}
									</span>
								)}
							</span>
						) : (
							<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
								<Link2 aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{resolvedPlaceholder}</span>
							</span>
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
						{tableLabel && (
							<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
								{targetTable}
							</span>
						)}
					</div>
					<div id={listboxId} role="listbox" aria-multiselectable={multiple || undefined} className="max-h-60 overflow-y-auto p-1">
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
										<span className="flex shrink-0 items-center gap-1.5">
											{option.badge && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">
													{option.badge}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})
						)}
					</div>
					{hasNextPage && (
						<div className="border-t border-border/80 p-1">
							<button
								type="button"
								disabled={loadingMore}
								onClick={loadMore}
								className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
							>
								{loadingMore && <Loader2 aria-hidden="true" className="size-3 animate-spin" />}
								<span>
									{loadingMore
										? 'Loading more…'
										: totalCount != null
											? `Load more (${results.length} of ${totalCount})`
											: 'Load more'}
								</span>
							</button>
						</div>
					)}
					{scopeFields && scopeFields.length > 0 && (
						<div className="flex items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-2.5 py-1 text-[11px] text-muted-foreground">
							<span className="truncate">Scoped by {scopeFields.join(', ')}</span>
							{queryParams?.first ? <span className="shrink-0 font-mono">first: {queryParams.first}</span> : null}
						</div>
					)}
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

			<div className="flex shrink-0 items-center gap-0.5">
				{!multiple && singleSelected && (onOpenRecord || singleSelected.href) && (
					<button
						type="button"
						disabled={disabled}
						aria-label={`Open ${singleSelected.label}`}
						onClick={() => {
							if (onOpenRecord) {
								onOpenRecord(singleSelected);
							} else if (singleSelected.href) {
								window.open(singleSelected.href, '_blank', 'noopener,noreferrer');
							}
						}}
						className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<ExternalLink className="size-3.5" />
					</button>
				)}
				{clearable && !disabled && !readOnly && selectedValues.length > 0 && (
					<button
						type="button"
						aria-label="Clear selection"
						onClick={() => onChange?.(multiple ? [] : '')}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Toggle record picker"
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
// 2. PolymorphicRefField ({ table, id } across multiple target tables)
// ---------------------------------------------------------------------------

export interface PolymorphicRefFieldProps {
	id?: string;
	value?: PolymorphicRefValue | null;
	onChange?: (value: PolymorphicRefValue | null) => void;
	targets: readonly PolymorphicTarget[];
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	onOpenRecord?: (ref: PolymorphicRefValue, option?: PickerOption) => void;
	allowCreate?: boolean;
	onCreateNew?: (table: string, query: string) => void;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function PolymorphicRefField({
	id,
	value,
	onChange,
	targets,
	placeholder = 'Link a record…',
	searchPlaceholder = 'Search across tables…',
	emptyMessage = 'No matching records.',
	onOpenRecord,
	allowCreate = false,
	onCreateNew,
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: PolymorphicRefFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [activeTable, setActiveTable] = React.useState<string>('all');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const targetLabels = React.useMemo(() => {
		const map = new Map<string, string>();
		for (const target of targets) {
			map.set(target.table, formatTableLabel(target.table, target.label));
		}
		return map;
	}, [targets]);

	const allStaticOptions = React.useMemo(() => {
		const list: PickerOption[] = [];
		for (const target of targets) {
			const items = mergePickerOptions(
				target.options,
				target.records,
				{
					valueField: target.valueField,
					labelField: target.labelField,
					subtitleField: target.subtitleField,
					avatarField: target.avatarField,
					imageField: target.imageField,
				},
				target.table,
			);
			list.push(...items);
		}
		return list;
	}, [targets]);

	const activeTargetObj = React.useMemo(
		() => (activeTable === 'all' ? undefined : targets.find((t) => t.table === activeTable)),
		[activeTable, targets],
	);

	const scopedStaticOptions = React.useMemo(
		() => (activeTable === 'all' ? allStaticOptions : allStaticOptions.filter((o) => o.table === activeTable)),
		[activeTable, allStaticOptions],
	);

	const combinedAsyncSearch = React.useMemo<PickerSearchHandler | undefined>(() => {
		if (activeTargetObj?.onSearch) {
			const fn = activeTargetObj.onSearch;
			return async (q: string) => {
				const items = await fn(q);
				return items.map((o) => (o.table ? o : { ...o, table: activeTargetObj.table }));
			};
		}
		const asyncTargets = targets.filter((t) => Boolean(t.onSearch));
		if (activeTable === 'all' && asyncTargets.length > 0) {
			return async (q: string) => {
				const batches = await Promise.all(
					targets.map(async (target) => {
						if (target.onSearch) {
							const items = await target.onSearch(q);
							return items.map((o) => (o.table ? o : { ...o, table: target.table }));
						}
						const statics = allStaticOptions.filter((o) => o.table === target.table);
						return localFilterOptions(statics, q);
					}),
				);
				return batches.flat();
			};
		}
		return undefined;
	}, [activeTargetObj, activeTable, targets, allStaticOptions]);

	const { results, loading } = usePickerSearch({
		open,
		query,
		staticOptions: scopedStaticOptions,
		onSearch: combinedAsyncSearch,
	});

	const keyOf = (table: string, recordId: string) => `${table}::${recordId}`;

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of allStaticOptions) {
			if (item.table) map.set(keyOf(item.table, item.value), item);
		}
		for (const item of results) {
			if (item.table) map.set(keyOf(item.table, item.value), item);
		}
		return map;
	}, [knownMap, allStaticOptions, results]);

	const selectedOption = value ? optionLookup.get(keyOf(value.table, value.id)) : undefined;

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled || !option.table) return;
			const key = keyOf(option.table, option.value);
			setKnownMap((prev) => {
				if (prev.get(key) === option) return prev;
				const next = new Map(prev);
				next.set(key, option);
				return next;
			});
			onChange?.({ table: option.table, id: option.value });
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

	const createTable = activeTable !== 'all' ? activeTable : targets[0]?.table;
	const showCreate = Boolean(onCreateNew) && Boolean(createTable) && !disabled && !readOnly;

	return (
		<div
			data-slot="polymorphic-ref-field"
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
						className="flex h-full min-w-0 flex-1 items-center gap-2 text-start outline-none"
					>
						{value ? (
							<>
								<span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border/80 bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
									<Database aria-hidden="true" className="size-3 text-muted-foreground" />
									{targetLabels.get(value.table) ?? formatTableLabel(value.table)}
								</span>
								<span className="truncate font-medium">{selectedOption?.label ?? value.id}</span>
							</>
						) : (
							<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
								<Database aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{placeholder}</span>
							</span>
						)}
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-84 p-0" onKeyDown={nav.onKeyDown}>
					{targets.length > 1 && (
						<div className="flex items-center gap-1 overflow-x-auto border-b border-border/80 px-2 py-1.5">
							<button
								type="button"
								onClick={() => setActiveTable('all')}
								className={cn(
									'shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors',
									activeTable === 'all'
										? 'bg-foreground text-background'
										: 'text-muted-foreground hover:bg-accent hover:text-foreground',
								)}
							>
								All
							</button>
							{targets.map((target) => {
								const label = formatTableLabel(target.table, target.label);
								const selected = activeTable === target.table;
								return (
									<button
										key={target.table}
										type="button"
										onClick={() => setActiveTable(target.table)}
										className={cn(
											'shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors',
											selected
												? 'bg-foreground text-background'
												: 'text-muted-foreground hover:bg-accent hover:text-foreground',
										)}
									>
										{label}
									</button>
								);
							})}
						</div>
					)}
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
					<div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto p-1">
						{results.length === 0 ? (
							<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
								{loading ? 'Searching…' : emptyMessage}
							</div>
						) : (
							results.map((option, index) => {
								const isSelected = Boolean(value && option.table === value.table && option.value === value.id);
								const isActive = index === nav.activeIndex;
								return (
									<button
										key={`${option.table ?? ''}:${option.value}`}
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
											) : null}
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
										<span className="flex shrink-0 items-center gap-1.5">
											{option.table && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
													{targetLabels.get(option.table) ?? formatTableLabel(option.table)}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})
						)}
					</div>
					{showCreate && createTable && (
						<div className="border-t border-border/80 p-1">
							<button
								type="button"
								onClick={() => {
									onCreateNew?.(createTable, query.trim());
									setOpen(false);
								}}
								className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors hover:bg-accent"
							>
								<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
								<span className="truncate">
									{query.trim()
										? `Create "${query.trim()}" in ${targetLabels.get(createTable) ?? createTable}`
										: `Create new in ${targetLabels.get(createTable) ?? createTable}`}
								</span>
							</button>
						</div>
					)}
				</PopoverContent>
			</Popover>

			<div className="flex shrink-0 items-center gap-0.5">
				{value && (onOpenRecord || selectedOption?.href) && (
					<button
						type="button"
						disabled={disabled}
						aria-label={`Open ${selectedOption?.label ?? value.id}`}
						onClick={() => {
							if (onOpenRecord) {
								onOpenRecord(value, selectedOption);
							} else if (selectedOption?.href) {
								window.open(selectedOption.href, '_blank', 'noopener,noreferrer');
							}
						}}
						className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<ExternalLink className="size-3.5" />
					</button>
				)}
				{clearable && !disabled && !readOnly && value && (
					<button
						type="button"
						aria-label="Clear reference"
						onClick={() => onChange?.(null)}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Toggle polymorphic picker"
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
// 3. AvatarPickerField / PeoplePickerField (searchable single & multi-select)
// ---------------------------------------------------------------------------

const EMPTY_PICKER_OPTIONS: readonly PickerOption[] = [];

export interface AvatarPickerFieldProps {
	id?: string;
	value?: string | string[] | null;
	onChange?: (value: string | string[]) => void;
	multiple?: boolean;
	options?: readonly PickerOption[];
	queryParams?: RelationQueryParams;
	onSearch?: PickerSearchHandler;
	/** Cursor-paginated page fetcher; automatically manages `after` / `endCursor` and `hasNextPage`. */
	onFetchPage?: PickerFetchPageHandler;
	/** Optional source label badge shown in the search popover header (e.g. `users`, `org_members`). */
	sourceBadge?: string;
	maxVisible?: number;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function AvatarPickerField({
	id,
	value,
	onChange,
	multiple = false,
	options = EMPTY_PICKER_OPTIONS,
	queryParams,
	onSearch,
	onFetchPage,
	sourceBadge,
	maxVisible = 4,
	placeholder,
	searchPlaceholder = 'Search people…',
	emptyMessage = 'No matching people.',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: AvatarPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const { results, loading, loadingMore, hasNextPage, totalCount, loadMore } = useCursorPaginatedPicker({
		open,
		query,
		staticOptions: options,
		onSearch,
		onFetchPage,
		queryParams,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of options) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, options, results]);

	const selectedValues = React.useMemo<string[]>(() => {
		if (multiple) return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
		return typeof value === 'string' && value.length > 0 ? [value] : [];
	}, [value, multiple]);

	const selectedOptions = React.useMemo(
		() => selectedValues.map((val) => optionLookup.get(val) ?? { value: val, label: val }),
		[selectedValues, optionLookup],
	);

	const singleSelected = !multiple ? selectedOptions[0] : undefined;
	const visibleStack = selectedOptions.slice(0, maxVisible);
	const overflowCount = Math.max(0, selectedOptions.length - visibleStack.length);

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			if (multiple) {
				const exists = selectedValues.includes(option.value);
				const next = exists
					? selectedValues.filter((v) => v !== option.value)
					: [...selectedValues, option.value];
				onChange?.(next);
			} else {
				onChange?.(option.value);
				setOpen(false);
			}
		},
		[multiple, selectedValues, onChange],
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

	const resolvedPlaceholder = placeholder ?? (multiple ? 'Add people…' : 'Select person…');

	return (
		<div
			data-slot="avatar-picker-field"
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
						className="flex h-full min-w-0 flex-1 items-center gap-2 text-start outline-none"
					>
						{multiple ? (
							selectedOptions.length > 0 ? (
								<span className="flex min-w-0 items-center gap-2">
									<span className="flex -space-x-1">
										{visibleStack.map((person) => (
											<PickerAvatar
												key={person.value}
												option={person}
												size="sm"
												className="ring-2 ring-background"
											/>
										))}
										{overflowCount > 0 && (
											<span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground ring-2 ring-background">
												+{overflowCount}
											</span>
										)}
									</span>
									<span className="truncate text-xs text-muted-foreground">
										{selectedOptions.length === 1
											? selectedOptions[0]!.label
											: `${selectedOptions.length} selected`}
									</span>
								</span>
							) : (
								<span className="truncate text-muted-foreground">{resolvedPlaceholder}</span>
							)
						) : singleSelected ? (
							<span className="flex min-w-0 items-center gap-2">
								<PickerAvatar option={singleSelected} size="sm" />
								<span className="truncate font-medium">{singleSelected.label}</span>
								{singleSelected.subtitle && (
									<span className="hidden truncate text-xs text-muted-foreground sm:inline">
										{singleSelected.subtitle}
									</span>
								)}
							</span>
						) : (
							<span className="truncate text-muted-foreground">{resolvedPlaceholder}</span>
						)}
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-76 p-0" onKeyDown={nav.onKeyDown}>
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
						{sourceBadge && (
							<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
								{sourceBadge}
							</span>
						)}
					</div>
					<div id={listboxId} role="listbox" aria-multiselectable={multiple || undefined} className="max-h-60 overflow-y-auto p-1">
						{results.length === 0 ? (
							<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
								{loading ? 'Searching…' : emptyMessage}
							</div>
						) : (
							results.map((person, index) => {
								const isSelected = selectedValues.includes(person.value);
								const isActive = index === nav.activeIndex;
								return (
									<button
										key={person.value}
										type="button"
										role="option"
										aria-selected={isSelected}
										disabled={person.disabled}
										onMouseEnter={() => nav.setActiveIndex(index)}
										onClick={() => selectOption(person)}
										className={cn(
											'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
											isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
											isSelected && 'font-medium',
										)}
									>
										<span className="flex min-w-0 items-center gap-2.5">
											<PickerAvatar option={person} size="sm" />
											<span className="flex min-w-0 flex-col">
												<span className="truncate">
													<HighlightedText text={person.label} query={query} />
												</span>
												{person.subtitle && (
													<span className="truncate text-xs font-normal text-muted-foreground">
														<HighlightedText text={person.subtitle} query={query} />
													</span>
												)}
											</span>
										</span>
										<span className="flex shrink-0 items-center gap-1.5">
											{person.badge && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
													{person.badge}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})
						)}
					</div>
					{hasNextPage && (
						<div className="border-t border-border/80 p-1">
							<button
								type="button"
								disabled={loadingMore}
								onClick={loadMore}
								className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
							>
								{loadingMore && <Loader2 aria-hidden="true" className="size-3 animate-spin" />}
								<span>
									{loadingMore
										? 'Loading more…'
										: totalCount != null
											? `Load more (${results.length} of ${totalCount})`
											: 'Load more'}
								</span>
							</button>
						</div>
					)}
				</PopoverContent>
			</Popover>

			<div className="flex shrink-0 items-center gap-0.5">
				{clearable && !disabled && !readOnly && selectedValues.length > 0 && (
					<button
						type="button"
						aria-label="Clear people selection"
						onClick={() => onChange?.(multiple ? [] : '')}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Toggle people picker"
					onClick={() => setOpen((prev) => !prev)}
					className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					<ChevronDown className="size-4" />
				</button>
			</div>
		</div>
	);
}

export type PeoplePickerFieldProps = AvatarPickerFieldProps;
export const PeoplePickerField = AvatarPickerField;

// ---------------------------------------------------------------------------
// 4. MediaOptionPickerField (searchable image + text combobox)
// ---------------------------------------------------------------------------

export interface MediaOptionPickerFieldProps {
	id?: string;
	value?: string | string[] | null;
	onChange?: (value: string | string[]) => void;
	multiple?: boolean;
	options: readonly PickerOption[];
	onSearch?: PickerSearchHandler;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyMessage?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function MediaOptionPickerField({
	id,
	value,
	onChange,
	multiple = false,
	options,
	onSearch,
	placeholder = 'Select item…',
	searchPlaceholder = 'Search items…',
	emptyMessage = 'No matching items.',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: MediaOptionPickerFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const { results, loading } = usePickerSearch({
		open,
		query,
		staticOptions: options,
		onSearch,
	});

	React.useEffect(() => {
		if (!open) setQuery('');
	}, [open]);

	const optionLookup = React.useMemo(() => {
		const map = new Map<string, PickerOption>(knownMap);
		for (const item of options) map.set(item.value, item);
		for (const item of results) map.set(item.value, item);
		return map;
	}, [knownMap, options, results]);

	const selectedValues = React.useMemo<string[]>(() => {
		if (multiple) return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
		return typeof value === 'string' && value.length > 0 ? [value] : [];
	}, [value, multiple]);

	const selectedOptions = React.useMemo(
		() => selectedValues.map((val) => optionLookup.get(val) ?? { value: val, label: val }),
		[selectedValues, optionLookup],
	);

	const singleSelected = !multiple ? selectedOptions[0] : undefined;

	const selectOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			if (multiple) {
				const exists = selectedValues.includes(option.value);
				const next = exists
					? selectedValues.filter((v) => v !== option.value)
					: [...selectedValues, option.value];
				onChange?.(next);
			} else {
				onChange?.(option.value);
				setOpen(false);
			}
		},
		[multiple, selectedValues, onChange],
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

	return (
		<div
			data-slot="media-option-picker-field"
			className={pickerBoxClass({
				invalid,
				readOnly,
				disabled,
				multiline: multiple && selectedOptions.length > 0,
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
						{multiple ? (
							selectedOptions.length > 0 ? (
								<span className="flex flex-wrap items-center gap-1 py-0.5">
									{selectedOptions.map((item) => (
										<span
											key={item.value}
											className="inline-flex max-w-48 items-center gap-1.5 rounded-md border border-border/80 bg-muted/70 px-1.5 py-0.5 text-xs font-medium text-foreground"
										>
											<PickerThumbnail option={item} size="sm" className="size-4 rounded-xs" />
											<span className="truncate">{item.label}</span>
											{!disabled && !readOnly && (
												<span
													role="button"
													tabIndex={-1}
													aria-label={`Remove ${item.label}`}
													onClick={(e) => {
														e.preventDefault();
														e.stopPropagation();
														onChange?.(selectedValues.filter((v) => v !== item.value));
													}}
													className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
												>
													<X className="size-2.5" />
												</span>
											)}
										</span>
									))}
								</span>
							) : (
								<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
									<ImageIcon aria-hidden="true" className="size-4 shrink-0" />
									<span className="truncate">{placeholder}</span>
								</span>
							)
						) : singleSelected ? (
							<span className="flex min-w-0 items-center gap-2">
								<PickerThumbnail option={singleSelected} size="sm" />
								<span className="truncate font-medium">{singleSelected.label}</span>
								{singleSelected.badge && (
									<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">
										{singleSelected.badge}
									</span>
								)}
							</span>
						) : (
							<span className="flex min-w-0 items-center gap-2 text-muted-foreground">
								<ImageIcon aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{placeholder}</span>
							</span>
						)}
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-84 p-0" onKeyDown={nav.onKeyDown}>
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
					<div id={listboxId} role="listbox" aria-multiselectable={multiple || undefined} className="max-h-64 overflow-y-auto p-1">
						{results.length === 0 ? (
							<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
								{loading ? 'Searching…' : emptyMessage}
							</div>
						) : (
							results.map((item, index) => {
								const isSelected = selectedValues.includes(item.value);
								const isActive = index === nav.activeIndex;
								return (
									<button
										key={item.value}
										type="button"
										role="option"
										aria-selected={isSelected}
										disabled={item.disabled}
										onMouseEnter={() => nav.setActiveIndex(index)}
										onClick={() => selectOption(item)}
										className={cn(
											'flex w-full items-center justify-between gap-2.5 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
											isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
											isSelected && 'font-medium',
										)}
									>
										<span className="flex min-w-0 items-center gap-2.5">
											<PickerThumbnail option={item} size="md" />
											<span className="flex min-w-0 flex-col">
												<span className="truncate">
													<HighlightedText text={item.label} query={query} />
												</span>
												{item.subtitle && (
													<span className="truncate text-xs font-normal text-muted-foreground">
														<HighlightedText text={item.subtitle} query={query} />
													</span>
												)}
											</span>
										</span>
										<span className="flex shrink-0 items-center gap-1.5">
											{item.badge && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
													{item.badge}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})
						)}
					</div>
				</PopoverContent>
			</Popover>

			<div className="flex shrink-0 items-center gap-0.5">
				{clearable && !disabled && !readOnly && selectedValues.length > 0 && (
					<button
						type="button"
						aria-label="Clear selection"
						onClick={() => onChange?.(multiple ? [] : '')}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Toggle media option picker"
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
// 5. AutocompleteField (async/creatable searchable combobox with match highlight)
// ---------------------------------------------------------------------------

export interface AutocompleteFieldProps {
	id?: string;
	value?: string | null;
	onChange?: (value: string) => void;
	options?: readonly PickerOption[];
	onSearch?: PickerSearchHandler;
	creatable?: boolean;
	createLabel?: string;
	onCreateOption?: (query: string) => void;
	placeholder?: string;
	emptyMessage?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function AutocompleteField({
	id,
	value,
	onChange,
	options = [],
	onSearch,
	creatable = false,
	createLabel,
	onCreateOption,
	placeholder = 'Search or type…',
	emptyMessage = 'No matches found.',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: AutocompleteFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [knownMap, setKnownMap] = React.useState<Map<string, PickerOption>>(() => new Map());
	const listboxId = React.useId();

	const normalizedValue = typeof value === 'string' ? value : '';
	const selectedOption = React.useMemo(() => {
		if (!normalizedValue) return undefined;
		return options.find((o) => o.value === normalizedValue) ?? knownMap.get(normalizedValue);
	}, [normalizedValue, options, knownMap]);

	const [inputText, setInputText] = React.useState(() => selectedOption?.label ?? normalizedValue);
	const prevValueRef = React.useRef(normalizedValue);

	React.useEffect(() => {
		if (prevValueRef.current !== normalizedValue) {
			prevValueRef.current = normalizedValue;
			setInputText(selectedOption?.label ?? normalizedValue);
		}
	}, [normalizedValue, selectedOption]);

	const { results, loading } = usePickerSearch({
		open,
		query: inputText,
		staticOptions: options,
		onSearch,
	});

	const trimmed = inputText.trim();
	const hasExactMatch = results.some(
		(option) =>
			option.label.toLowerCase() === trimmed.toLowerCase() ||
			option.value.toLowerCase() === trimmed.toLowerCase(),
	);
	const canCreate = Boolean(creatable && trimmed.length > 0 && !hasExactMatch && !disabled && !readOnly);
	const totalItems = results.length + (canCreate ? 1 : 0);

	const commitOption = React.useCallback(
		(option: PickerOption) => {
			if (option.disabled) return;
			setKnownMap((prev) => {
				if (prev.get(option.value) === option) return prev;
				const next = new Map(prev);
				next.set(option.value, option);
				return next;
			});
			prevValueRef.current = option.value;
			setInputText(option.label);
			onChange?.(option.value);
			setOpen(false);
		},
		[onChange],
	);

	const commitCreate = React.useCallback(() => {
		if (!trimmed) return;
		const created: PickerOption = { value: trimmed, label: trimmed };
		setKnownMap((prev) => {
			const next = new Map(prev);
			next.set(trimmed, created);
			return next;
		});
		prevValueRef.current = trimmed;
		setInputText(trimmed);
		onCreateOption?.(trimmed);
		onChange?.(trimmed);
		setOpen(false);
	}, [trimmed, onCreateOption, onChange]);

	const nav = useListKeyboardNav({
		open,
		itemCount: totalItems,
		onSelectIndex: (index) => {
			if (index < results.length) {
				const item = results[index];
				if (item) commitOption(item);
			} else if (canCreate) {
				commitCreate();
			}
		},
		onClose: () => {
			setInputText(selectedOption?.label ?? normalizedValue);
			setOpen(false);
		},
	});

	const handleOpenChange = React.useCallback(
		(nextOpen: boolean) => {
			if (!nextOpen) {
				setInputText(selectedOption?.label ?? normalizedValue);
			}
			setOpen(nextOpen);
		},
		[selectedOption?.label, normalizedValue],
	);

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={handleOpenChange}>
			<PopoverTrigger asChild nativeButton={false}>
				<div
					data-slot="autocomplete-field"
					className={pickerBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('gap-1.5 px-2.5', className),
					})}
				>
					<Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
					<input
						id={id}
						type="text"
						role="combobox"
						aria-expanded={open}
						aria-controls={listboxId}
						aria-autocomplete="list"
						aria-invalid={invalid || undefined}
						disabled={disabled}
						readOnly={readOnly}
						value={inputText}
						placeholder={placeholder}
						onFocus={() => {
							if (!disabled && !readOnly) setOpen(true);
						}}
						onChange={(e) => {
							const next = e.target.value;
							setInputText(next);
							if (!open && !disabled && !readOnly) setOpen(true);
							if (next === '') {
								prevValueRef.current = '';
								onChange?.('');
							}
						}}
						onKeyDown={(e) => {
							if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
								e.preventDefault();
								setOpen(true);
								return;
							}
							nav.onKeyDown(e);
						}}
						className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
					/>
					{loading && <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
					{clearable && !disabled && !readOnly && (inputText.length > 0 || normalizedValue.length > 0) && (
						<button
							type="button"
							aria-label="Clear autocomplete"
							onClick={(e) => {
								e.preventDefault();
								e.stopPropagation();
								prevValueRef.current = '';
								setInputText('');
								onChange?.('');
							}}
							className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							<X className="size-3.5" />
						</button>
					)}
					<button
						type="button"
						tabIndex={-1}
						disabled={disabled || readOnly}
						aria-label="Toggle suggestions"
						onClick={(e) => {
							e.preventDefault();
							e.stopPropagation();
							setOpen((prev) => !prev);
						}}
						className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
					>
						<ChevronDown className="size-4" />
					</button>
				</div>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="w-80 p-1"
				initialFocus={false}
			>
				<div id={listboxId} role="listbox" className="max-h-60 overflow-y-auto">
					{results.length === 0 && !canCreate ? (
						<div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
							{loading ? 'Searching…' : emptyMessage}
						</div>
					) : (
						<>
							{results.map((option, index) => {
								const isSelected = option.value === normalizedValue;
								const isActive = index === nav.activeIndex;
								return (
									<button
										key={option.value}
										type="button"
										role="option"
										aria-selected={isSelected}
										disabled={option.disabled}
										onMouseEnter={() => nav.setActiveIndex(index)}
										onMouseDown={(e) => e.preventDefault()}
										onClick={() => commitOption(option)}
										className={cn(
											'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors disabled:opacity-50',
											isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
											isSelected && 'font-medium',
										)}
									>
										<span className="flex min-w-0 flex-col">
											<span className="truncate">
												<HighlightedText text={option.label} query={inputText} />
											</span>
											{option.subtitle && (
												<span className="truncate text-xs font-normal text-muted-foreground">
													<HighlightedText text={option.subtitle} query={inputText} />
												</span>
											)}
										</span>
										<span className="flex shrink-0 items-center gap-1.5">
											{option.badge && (
												<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
													{option.badge}
												</span>
											)}
											{isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
										</span>
									</button>
								);
							})}
							{canCreate && (
								<button
									type="button"
									role="option"
									aria-selected={false}
									onMouseEnter={() => nav.setActiveIndex(results.length)}
									onMouseDown={(e) => e.preventDefault()}
									onClick={commitCreate}
									className={cn(
										'mt-0.5 flex w-full items-center gap-2 rounded-md border-t border-border/60 px-2 py-1.5 text-start text-xs font-medium text-foreground transition-colors',
										nav.activeIndex === results.length ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
									)}
								>
									<Plus aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
									<span className="truncate">
										{createLabel ? `${createLabel} "${trimmed}"` : `Create "${trimmed}"`}
									</span>
								</button>
							)}
						</>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}
