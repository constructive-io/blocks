'use client';

import {
	composeRegistry,
	DocumentRenderer,
	type BlockRegistry,
	type ReactFormFieldRegistry,
} from 'blocks-renderer';
import {
	type FieldWidth,
	type FormFieldColumnSpec,
	type UIDocument,
	type UINodeProps,
} from 'blocks-schema';
import {
	blocksToMetaColumns,
	blocksToMetaTable,
	tableToFormDocument,
	type MetaField,
	type MetaTable,
} from 'meta-to-blocks';
import { useCallback, useMemo, useState } from 'react';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { FormBuilderCanvas } from './canvas';
import {
	CheckIcon,
	CodeIcon,
	CopyIcon,
	EyeIcon,
	LayoutIcon,
	RedoIcon,
	TableIcon,
	UndoIcon,
} from './icons';
import { FormBuilderInspector } from './inspector';
import {
	canAcceptChildren,
	changeNodeType,
	collectFieldSummaries,
	collectUsedColumnNames,
	createEmptyFormDocument,
	createNodeFromCatalog,
	createNodeFromMetaField,
	duplicateNode,
	findFormNode,
	findNode,
	insertNode,
	moveNode,
	removeNode,
	reorderSibling,
	updateFormMetadata,
	updateNodeProps,
	validateBuilderDocument,
} from './operations';
import { FormBuilderPalette } from './palette';
import { FormBuilderTablePreview } from './table-preview';

export type FormBuilderViewMode = 'build' | 'preview' | 'table' | 'json';

export interface FormBuilderStudioProps {
	/** Controlled `UIDocument`. When omitted, the studio manages an empty form document internally. */
	value?: UIDocument;
	/** Initial `UIDocument` for uncontrolled usage. Defaults to an empty form with no fixture values. */
	defaultValue?: UIDocument;
	/** Called whenever the canonical `UIDocument` changes. */
	onChange?: (document: UIDocument) => void;
	/** Optional existing `_meta` tables the user can import via `meta-to-blocks`. */
	tables?: readonly MetaTable[];
	/** Optional initially bound table (generated into a form when `value` and `defaultValue` are omitted). */
	initialTable?: MetaTable;
	/** Optional Postgres schema name used in generated `MetaTable` and SQL DDL previews. */
	schemaName?: string;
	/** Optional plugin field registry for custom form field packs. */
	pluginRegistry?: ReactFormFieldRegistry;
	/** Optional custom block registry overrides for Live Preview. */
	registry?: BlockRegistry;
	/** Initial view mode. Defaults to `'build'`. */
	defaultMode?: FormBuilderViewMode;
	/** Called when the user clicks "Create Table" in the Table view or toolbar. */
	onGenerateTable?: (table: MetaTable, columns: FormFieldColumnSpec[]) => void;
	/** Called when the user clicks "Save Form" in the toolbar. */
	onSave?: (document: UIDocument, table: MetaTable) => void;
	/** Optional class name for the outer studio shell. */
	className?: string;
}

const MAX_HISTORY = 40;

export function FormBuilderStudio({
	value,
	defaultValue,
	onChange,
	tables,
	initialTable,
	schemaName,
	pluginRegistry,
	registry,
	defaultMode = 'build',
	onGenerateTable,
	onSave,
	className,
}: FormBuilderStudioProps) {
	const [internalDoc, setInternalDoc] = useState<UIDocument>(() => {
		if (defaultValue) return defaultValue;
		if (initialTable) return tableToFormDocument(initialTable, { fieldRegistry: pluginRegistry });
		return createEmptyFormDocument();
	});

	const doc = value ?? internalDoc;
	const [boundTable, setBoundTable] = useState<MetaTable | null>(initialTable ?? null);
	const [past, setPast] = useState<Array<{ doc: UIDocument; boundTable: MetaTable | null }>>([]);
	const [future, setFuture] = useState<Array<{ doc: UIDocument; boundTable: MetaTable | null }>>([]);
	const [mode, setMode] = useState<FormBuilderViewMode>(defaultMode);
	const [selectedKey, setSelectedKey] = useState<string | null>(() => findFormNode(doc).key);
	const [submittedPayload, setSubmittedPayload] = useState<Record<string, unknown> | null>(null);
	const [copiedJson, setCopiedJson] = useState(false);

	const commit = useCallback(
		(next: UIDocument, nextBoundTable: MetaTable | null | undefined = undefined, recordHistory = true) => {
			if (recordHistory) {
				setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), { doc, boundTable }]);
				setFuture([]);
			}
			if (nextBoundTable !== undefined) setBoundTable(nextBoundTable);
			if (value === undefined) setInternalDoc(next);
			onChange?.(next);
		},
		[doc, boundTable, value, onChange],
	);

	const handleUndo = useCallback(() => {
		setPast((prev) => {
			if (prev.length === 0) return prev;
			const previous = prev[prev.length - 1]!;
			setFuture((f) => [{ doc, boundTable }, ...f.slice(0, MAX_HISTORY - 1)]);
			setBoundTable(previous.boundTable);
			if (value === undefined) setInternalDoc(previous.doc);
			onChange?.(previous.doc);
			return prev.slice(0, -1);
		});
	}, [doc, boundTable, value, onChange]);

	const handleRedo = useCallback(() => {
		setFuture((prev) => {
			if (prev.length === 0) return prev;
			const next = prev[0]!;
			setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), { doc, boundTable }]);
			setBoundTable(next.boundTable);
			if (value === undefined) setInternalDoc(next.doc);
			onChange?.(next.doc);
			return prev.slice(1);
		});
	}, [doc, boundTable, value, onChange]);

	const formNode = useMemo(() => findFormNode(doc), [doc]);
	const selectedNode = useMemo(
		() => (selectedKey ? findNode(doc.page, selectedKey) : null) ?? formNode,
		[doc.page, selectedKey, formNode],
	);
	const placedColumns = useMemo(
		() => collectUsedColumnNames(doc.page, pluginRegistry),
		[doc.page, pluginRegistry],
	);
	const fieldSummaries = useMemo(
		() => collectFieldSummaries(doc, boundTable, pluginRegistry),
		[doc, boundTable, pluginRegistry],
	);
	const issues = useMemo(
		() => validateBuilderDocument(doc, pluginRegistry),
		[doc, pluginRegistry],
	);
	const previewRegistry = useMemo(() => {
		const base = registry ?? defaultBlockRegistry;
		return pluginRegistry ? composeRegistry(base, pluginRegistry.toBlockRegistry()) : base;
	}, [registry, pluginRegistry]);

	const resolveTargetParentKey = useCallback((): string => {
		if (selectedNode && canAcceptChildren(selectedNode, pluginRegistry)) {
			return selectedNode.key;
		}
		return formNode.key;
	}, [selectedNode, formNode.key, pluginRegistry]);

	const handleAddCatalogItem = useCallback(
		(type: string, explicitParentKey?: string, index?: number) => {
			const parentKey = explicitParentKey ?? resolveTargetParentKey();
			const node = createNodeFromCatalog(doc, type, pluginRegistry);
			const next = insertNode(doc, parentKey, node, index);
			commit(next);
			setSelectedKey(node.key);
		},
		[doc, pluginRegistry, resolveTargetParentKey, commit],
	);

	const handleAddMetaField = useCallback(
		(field: MetaField, preferredType: string) => {
			const parentKey = resolveTargetParentKey();
			const node = createNodeFromMetaField(doc, field, preferredType, pluginRegistry);
			const next = insertNode(doc, parentKey, node);
			commit(next);
			setSelectedKey(node.key);
		},
		[doc, pluginRegistry, resolveTargetParentKey, commit],
	);

	const handleSelectColumn = useCallback(
		(columnName: string) => {
			const summary = fieldSummaries.find((f) => f.name === columnName);
			if (summary) setSelectedKey(summary.key);
		},
		[fieldSummaries],
	);

	const handleRemove = useCallback(
		(key: string) => {
			const next = removeNode(doc, key);
			commit(next);
			if (selectedKey === key) setSelectedKey(findFormNode(next).key);
		},
		[doc, selectedKey, commit],
	);

	const handleDuplicate = useCallback(
		(key: string) => {
			const { doc: next, duplicatedKey } = duplicateNode(doc, key, pluginRegistry);
			commit(next);
			if (duplicatedKey) setSelectedKey(duplicatedKey);
		},
		[doc, pluginRegistry, commit],
	);

	const handleReorder = useCallback(
		(key: string, direction: 'up' | 'down') => {
			commit(reorderSibling(doc, key, direction));
		},
		[doc, commit],
	);

	const handleMoveNode = useCallback(
		(sourceKey: string, targetParentKey: string, index?: number) => {
			commit(moveNode(doc, sourceKey, targetParentKey, index));
		},
		[doc, commit],
	);

	const handleUpdateProps = useCallback(
		(key: string, patch: Partial<UINodeProps>) => {
			commit(updateNodeProps(doc, key, patch, pluginRegistry));
		},
		[doc, pluginRegistry, commit],
	);

	const handleChangeWidth = useCallback(
		(key: string, width: FieldWidth) => {
			commit(updateNodeProps(doc, key, { width }));
		},
		[doc, commit],
	);

	const handleChangeType = useCallback(
		(key: string, newType: string) => {
			commit(changeNodeType(doc, key, newType, pluginRegistry));
		},
		[doc, pluginRegistry, commit],
	);

	const handleUpdateFormMeta = useCallback(
		(patch: { title?: string; tableName?: string; submitLabel?: string }) => {
			commit(updateFormMetadata(doc, patch));
		},
		[doc, commit],
	);

	const handleImportTable = useCallback(
		(tableName: string) => {
			if (!tableName) {
				const fresh = createEmptyFormDocument();
				commit(fresh, null);
				setSelectedKey(findFormNode(fresh).key);
				return;
			}
			const chosen = tables?.find((t) => t.name === tableName);
			if (!chosen) return;
			const generated = tableToFormDocument(chosen, { fieldRegistry: pluginRegistry });
			commit(generated, chosen);
			setSelectedKey(findFormNode(generated).key);
			setSubmittedPayload(null);
		},
		[tables, pluginRegistry, commit],
	);

	const formattedJson = useMemo(() => JSON.stringify(doc, null, 2), [doc]);

	return (
		<div
			className={`flex h-full min-h-[640px] w-full flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-xs ${className ?? ''}`}
		>
			{/* Studio top toolbar */}
			<header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
				<div className="flex min-w-0 items-center gap-2.5">
					<div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
						<LayoutIcon size={14} />
					</div>
					<div className="min-w-0">
						<div className="flex items-center gap-2">
							<span className="truncate text-xs font-semibold text-foreground">
								{typeof doc.page.props.title === 'string' && doc.page.props.title
									? doc.page.props.title
									: 'Untitled Form'}
							</span>
							<span className="hidden rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
								{placedColumns.size} {placedColumns.size === 1 ? 'column' : 'columns'}
							</span>
						</div>
					</div>
				</div>

				{/* Mode switcher */}
				<div
					aria-label="Studio mode"
					className="flex items-center gap-0.5 rounded-md bg-muted/70 p-0.5"
					role="tablist"
				>
					{(
						[
							{ id: 'build', label: 'Build', icon: LayoutIcon },
							{ id: 'preview', label: 'Preview', icon: EyeIcon },
							{ id: 'table', label: 'Table', icon: TableIcon },
							{ id: 'json', label: 'JSON', icon: CodeIcon },
						] as const
					).map(({ id, label, icon: Icon }) => (
						<button
							aria-selected={mode === id}
							className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
								mode === id
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
							key={id}
							onClick={() => {
								setMode(id);
								if (id === 'preview') setSubmittedPayload(null);
							}}
							role="tab"
							type="button"
						>
							<Icon size={13} />
							<span>{label}</span>
						</button>
					))}
				</div>

				{/* Right toolbar actions */}
				<div className="flex items-center gap-1.5">
					{tables && tables.length > 0 && (
						<select
							aria-label="Import table"
							className="h-7 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:ring-1 focus:ring-ring focus:outline-none"
							onChange={(event) => handleImportTable(event.currentTarget.value)}
							value={boundTable?.name ?? ''}
						>
							<option value="">New form (form-first)</option>
							{tables.map((t) => (
								<option key={t.name} value={t.name}>
									Import: {t.name}
								</option>
							))}
						</select>
					)}

					<div className="flex items-center rounded-md border border-border bg-background p-0.5">
						<button
							aria-label="Undo"
							className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
							disabled={past.length === 0}
							onClick={handleUndo}
							title="Undo"
							type="button"
						>
							<UndoIcon size={13} />
						</button>
						<button
							aria-label="Redo"
							className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
							disabled={future.length === 0}
							onClick={handleRedo}
							title="Redo"
							type="button"
						>
							<RedoIcon size={13} />
						</button>
					</div>

					{onSave && (
						<button
							className="inline-flex h-7 items-center rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90"
							onClick={() =>
								onSave(
									doc,
									blocksToMetaTable(doc, {
										schemaName,
										baseTable: boundTable,
										fieldRegistry: pluginRegistry,
									}),
								)
							}
							type="button"
						>
							Save Form
						</button>
					)}
				</div>
			</header>

			{/* Main workspace body */}
			{mode === 'build' && (
				<div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
					<FormBuilderPalette
						boundTable={boundTable}
						onAddCatalogItem={(type) => handleAddCatalogItem(type)}
						onAddMetaField={handleAddMetaField}
						onSelectColumn={handleSelectColumn}
						placedColumns={placedColumns}
						pluginRegistry={pluginRegistry}
					/>
					<FormBuilderCanvas
						boundTable={boundTable}
						document={doc}
						onChangeWidth={handleChangeWidth}
						onDropPaletteItem={handleAddCatalogItem}
						onDuplicate={handleDuplicate}
						onMoveNode={handleMoveNode}
						onQuickAddField={() => handleAddCatalogItem('Input', formNode.key)}
						onQuickAddSection={() => handleAddCatalogItem('Section', formNode.key)}
						onRemove={handleRemove}
						onReorder={handleReorder}
						onSelect={setSelectedKey}
						pluginRegistry={pluginRegistry}
						selectedKey={selectedNode?.key ?? null}
					/>
					<FormBuilderInspector
						boundTable={boundTable}
						document={doc}
						fieldSummaries={fieldSummaries}
						onChangeType={handleChangeType}
						onUpdateFormMeta={handleUpdateFormMeta}
						onUpdateProps={handleUpdateProps}
						pluginRegistry={pluginRegistry}
						selectedNode={selectedNode}
					/>
				</div>
			)}

			{mode === 'preview' && (
				<div className="min-h-0 flex-1 overflow-y-auto bg-muted/25 p-4 sm:p-6">
					<div className="mx-auto w-full max-w-3xl space-y-4">
						<div className="rounded-xl border border-border bg-background p-5 shadow-xs sm:p-7">
							<DocumentRenderer
								document={doc}
								fieldRegistry={pluginRegistry}
								onSubmit={(values) => setSubmittedPayload(values)}
								registry={previewRegistry}
							/>
						</div>
						{submittedPayload && (
							<div className="rounded-xl border border-border bg-background p-4 shadow-xs">
								<div className="mb-2 flex items-center justify-between">
									<p className="text-xs font-semibold text-foreground">Submitted Payload</p>
									<button
										className="text-xs text-muted-foreground hover:text-foreground"
										onClick={() => setSubmittedPayload(null)}
										type="button"
									>
										Clear
									</button>
								</div>
								<pre className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-xs text-foreground">
									{JSON.stringify(submittedPayload, null, 2)}
								</pre>
							</div>
						)}
					</div>
				</div>
			)}

			{mode === 'table' && (
				<FormBuilderTablePreview
					boundTable={boundTable}
					document={doc}
					issues={issues}
					onGenerateTable={onGenerateTable}
					pluginRegistry={pluginRegistry}
					schemaName={schemaName}
				/>
			)}

			{mode === 'json' && (
				<div className="min-h-0 flex-1 overflow-y-auto bg-muted/25 p-4 sm:p-6">
					<div className="mx-auto w-full max-w-4xl overflow-hidden rounded-xl border border-border bg-background shadow-xs">
						<div className="flex items-center justify-between border-b border-border px-4 py-2.5">
							<div className="flex items-center gap-2">
								<span className="text-xs font-semibold text-foreground">UIDocument JSON</span>
								<span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
									{issues.filter((i) => i.severity === 'error').length === 0
										? 'valid blocks-schema'
										: `${issues.filter((i) => i.severity === 'error').length} schema error(s)`}
								</span>
							</div>
							<button
								className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
								onClick={() => {
									if (typeof navigator !== 'undefined' && navigator.clipboard) {
										void navigator.clipboard.writeText(formattedJson);
									}
									setCopiedJson(true);
									setTimeout(() => setCopiedJson(false), 1500);
								}}
								type="button"
							>
								{copiedJson ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
								{copiedJson ? 'Copied' : 'Copy JSON'}
							</button>
						</div>
						<pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground">
							{formattedJson}
						</pre>
					</div>
				</div>
			)}
		</div>
	);
}
