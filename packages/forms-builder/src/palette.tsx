'use client';

import type { ReactFormFieldRegistry } from 'blocks-renderer';
import type { MetaField, MetaTable } from 'meta-to-blocks';
import { useMemo, useState } from 'react';

import { getCompatibleFieldVariants } from '@constructive-io/blocks-ui';
import { getStudioCatalog, type BuilderCatalogItem } from './catalog';
import { DatabaseIcon, LayoutIcon, PlusIcon, SearchIcon } from './icons';
import { formatPgType } from './operations';

export interface FormBuilderPaletteProps {
	pluginRegistry?: ReactFormFieldRegistry;
	boundTable?: MetaTable | null;
	placedColumns: ReadonlySet<string>;
	onAddCatalogItem: (type: string) => void;
	onAddMetaField?: (field: MetaField, preferredType: string) => void;
	onSelectColumn?: (columnName: string) => void;
}

const FIELD_GROUP_ORDER = [
	'Text & Contact',
	'Numbers & Dates',
	'Choices',
	'Content & Files',
	'Composite & Repeating',
	'Plugins',
] as const;

function matchesSearch(item: BuilderCatalogItem, query: string): boolean {
	if (!query) return true;
	const q = query.toLowerCase();
	if (item.label.toLowerCase().includes(q)) return true;
	if (item.type.toLowerCase().includes(q)) return true;
	if (item.description.toLowerCase().includes(q)) return true;
	if (item.pgType?.toLowerCase().includes(q)) return true;
	return Boolean(item.keywords?.some((kw) => kw.toLowerCase().includes(q)));
}

function defaultTypeForMetaField(field: MetaField, pluginRegistry?: ReactFormFieldRegistry): string {
	const variants = getCompatibleFieldVariants(
		{
			columnName: field.columnName ?? field.name,
			pgType: field.type?.pgType,
			udtName: field.type?.udtName,
			gqlType: field.type?.gqlType,
			subtype: field.type?.subtype,
			nodeType: field.type?.nodeType ?? field.type?.encoding?.kind,
			isArray: field.type?.isArray ?? undefined,
		},
		pluginRegistry,
	);
	if (field.enumValues?.values?.length && variants.some((v) => v.type === 'Select')) {
		return 'Select';
	}
	return variants[0]?.type ?? 'Input';
}

export function FormBuilderPalette({
	pluginRegistry,
	boundTable,
	placedColumns,
	onAddCatalogItem,
	onAddMetaField,
	onSelectColumn,
}: FormBuilderPaletteProps) {
	const [query, setQuery] = useState('');
	const [sectionTab, setSectionTab] = useState<'all' | 'fields' | 'layout'>('all');

	const catalog = useMemo(() => getStudioCatalog(pluginRegistry), [pluginRegistry]);
	const trimmedQuery = query.trim();

	const filteredFields = useMemo(
		() => catalog.fields.filter((item) => matchesSearch(item, trimmedQuery)),
		[catalog.fields, trimmedQuery],
	);
	const filteredLayout = useMemo(
		() => catalog.layout.filter((item) => matchesSearch(item, trimmedQuery)),
		[catalog.layout, trimmedQuery],
	);
	const filteredDecorative = useMemo(
		() => catalog.decorative.filter((item) => matchesSearch(item, trimmedQuery)),
		[catalog.decorative, trimmedQuery],
	);

	const groupedFields = useMemo(() => {
		const groups: Array<{ name: string; items: BuilderCatalogItem[] }> = [];
		for (const groupName of FIELD_GROUP_ORDER) {
			const items = filteredFields.filter((item) => item.group === groupName);
			if (items.length > 0) groups.push({ name: groupName, items });
		}
		return groups;
	}, [filteredFields]);

	const tableColumns = useMemo(() => {
		if (!boundTable?.fields) return [];
		return boundTable.fields.filter((f): f is MetaField => {
			if (!f || f.isPrimaryKey || f.isGenerated || f.isComputed) return false;
			if (!trimmedQuery) return true;
			const q = trimmedQuery.toLowerCase();
			return (
				f.name.toLowerCase().includes(q) ||
				(f.type?.pgType ?? '').toLowerCase().includes(q)
			);
		});
	}, [boundTable, trimmedQuery]);

	const showFields = sectionTab === 'all' || sectionTab === 'fields';
	const showLayoutAndDecorative = sectionTab === 'all' || sectionTab === 'layout';

	return (
		<aside
			aria-label="Form elements palette"
			className="flex max-h-72 min-h-0 w-full shrink-0 flex-col border-b border-border bg-card lg:h-full lg:max-h-none lg:w-[272px] lg:border-r lg:border-b-0"
		>
			<div className="space-y-2.5 border-b border-border p-3">
				<div className="relative">
					<SearchIcon
						className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
						size={14}
					/>
					<input
						aria-label="Search elements"
						className="h-8 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:ring-1 focus:ring-ring focus:outline-none"
						onChange={(event) => setQuery(event.currentTarget.value)}
						placeholder="Search fields or layout..."
						type="search"
						value={query}
					/>
				</div>

				<div
					aria-label="Palette sections"
					className="grid grid-cols-3 gap-1 rounded-md bg-muted/60 p-0.5"
					role="tablist"
				>
					{(
						[
							{ id: 'all', label: 'All' },
							{ id: 'fields', label: 'Table Fields' },
							{ id: 'layout', label: 'Layout' },
						] as const
					).map((tab) => (
						<button
							aria-selected={sectionTab === tab.id}
							className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors ${
								sectionTab === tab.id
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
							key={tab.id}
							onClick={() => setSectionTab(tab.id)}
							role="tab"
							type="button"
						>
							{tab.label}
						</button>
					))}
				</div>
			</div>

			<div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
				{showFields && (
					<section aria-label="Table Fields" className="space-y-3">
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-foreground uppercase">
								<DatabaseIcon size={13} />
								<span>Table Fields</span>
							</div>
							<span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
								column-bound
							</span>
						</div>

						{boundTable && tableColumns.length > 0 && (
							<div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-2">
								<div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
									<span className="truncate font-mono text-foreground">{boundTable.name}</span>
									<span>{tableColumns.length} cols</span>
								</div>
								<div className="space-y-1">
									{tableColumns.map((col) => {
										const isPlaced = placedColumns.has(col.name);
										const pgLabel = formatPgType({
											pgType: col.type?.pgType,
											gqlType: col.type?.gqlType,
											isArray: Boolean(col.type?.isArray),
										});
										return (
											<button
												className={`flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition-colors ${
													isPlaced
														? 'border-transparent bg-background/60 text-muted-foreground hover:border-border hover:text-foreground'
														: 'border-border bg-background text-foreground hover:bg-muted/70'
												}`}
												key={col.name}
												onClick={() => {
													if (isPlaced) {
														onSelectColumn?.(col.name);
													} else {
														onAddMetaField?.(col, defaultTypeForMetaField(col, pluginRegistry));
													}
												}}
												type="button"
											>
												<span className="flex min-w-0 items-center gap-1.5">
													<span
														className={`size-1.5 shrink-0 rounded-full ${
															isPlaced ? 'bg-foreground/40' : 'bg-foreground'
														}`}
													/>
													<span className="truncate font-mono text-[11px]">{col.name}</span>
												</span>
												<span className="flex shrink-0 items-center gap-1">
													<span className="rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground">
														{pgLabel}
													</span>
													{!isPlaced && <PlusIcon className="text-muted-foreground" size={12} />}
												</span>
											</button>
										);
									})}
								</div>
							</div>
						)}

						{groupedFields.map((group) => (
							<div className="space-y-1.5" key={group.name}>
								<p className="text-[11px] font-medium text-muted-foreground">{group.name}</p>
								<div className="grid grid-cols-1 gap-1">
									{group.items.map((item) => {
										const typeBadge = item.pgType
											? item.isArray
												? `${item.pgType}[]`
												: item.pgType
											: 'text';
										return (
											<button
												className="group flex w-full items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50"
												draggable
												key={item.type}
												onClick={() => onAddCatalogItem(item.type)}
												onDragStart={(event) => {
													event.dataTransfer.setData('application/x-blocks-palette', item.type);
													event.dataTransfer.effectAllowed = 'copy';
												}}
												title={item.description}
												type="button"
											>
												<span className="truncate font-medium">{item.label}</span>
												<span className="flex shrink-0 items-center gap-1.5">
													<span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
														{typeBadge}
													</span>
													<PlusIcon
														className="text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100"
														size={12}
													/>
												</span>
											</button>
										);
									})}
								</div>
							</div>
						))}
					</section>
				)}

				{showFields && showLayoutAndDecorative && <hr className="border-border" />}

				{showLayoutAndDecorative && (
					<section aria-label="Layout & Decorative" className="space-y-3">
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-foreground uppercase">
								<LayoutIcon size={13} />
								<span>Layout &amp; Decorative</span>
							</div>
							<span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
								unbound
							</span>
						</div>

						{filteredLayout.length > 0 && (
							<div className="space-y-1.5">
								<p className="text-[11px] font-medium text-muted-foreground">Layout</p>
								<div className="grid grid-cols-1 gap-1">
									{filteredLayout.map((item) => (
										<button
											className="group flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-border bg-background px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:border-foreground/40 hover:bg-muted/50"
											draggable
											key={item.type}
											onClick={() => onAddCatalogItem(item.type)}
											onDragStart={(event) => {
												event.dataTransfer.setData('application/x-blocks-palette', item.type);
												event.dataTransfer.effectAllowed = 'copy';
											}}
											title={item.description}
											type="button"
										>
											<span className="truncate font-medium">{item.label}</span>
											<PlusIcon
												className="shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100"
												size={12}
											/>
										</button>
									))}
								</div>
							</div>
						)}

						{filteredDecorative.length > 0 && (
							<div className="space-y-1.5">
								<p className="text-[11px] font-medium text-muted-foreground">Decorative</p>
								<div className="grid grid-cols-1 gap-1">
									{filteredDecorative.map((item) => (
										<button
											className="group flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-border bg-background px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:border-foreground/40 hover:bg-muted/50"
											draggable
											key={item.type}
											onClick={() => onAddCatalogItem(item.type)}
											onDragStart={(event) => {
												event.dataTransfer.setData('application/x-blocks-palette', item.type);
												event.dataTransfer.effectAllowed = 'copy';
											}}
											title={item.description}
											type="button"
										>
											<span className="truncate font-medium">{item.label}</span>
											<PlusIcon
												className="shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100"
												size={12}
											/>
										</button>
									))}
								</div>
							</div>
						)}
					</section>
				)}

				{filteredFields.length === 0 && filteredLayout.length === 0 && filteredDecorative.length === 0 && (
					<p className="py-6 text-center text-xs text-muted-foreground">No matching elements.</p>
				)}
			</div>
		</aside>
	);
}
