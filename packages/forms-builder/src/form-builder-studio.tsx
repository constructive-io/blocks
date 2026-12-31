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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { FormBuilderCanvas } from './canvas';
import {
	CheckIcon,
	CodeIcon,
	CopyIcon,
	EyeIcon,
	GlobeIcon,
	LayoutIcon,
	LinkIcon,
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
import {
	DEFAULT_FORM_ROUTE_PREFIX,
	buildFormShareUrl,
	normalizeFormSlug,
	stripFormPageSlug,
	toFormPageContent,
	toFormPageSlug,
	type FormPagePublishResult,
	type FormPageRecord,
	type FormPageStoreAdapter,
} from './site-page';
import { FormBuilderTablePreview } from './table-preview';

export type FormBuilderViewMode = 'build' | 'preview' | 'table' | 'json';

export interface FormBuilderPublishMeta {
	/** Normalized bare form slug (e.g. `'support-requests'`). */
	slug: string;
	/** Full site page slug (e.g. `'/forms/support-requests'`). */
	pageSlug: string;
	/** Copyable public form URL (`<origin>/forms/<slug>`), or `null` when no site origin is configured. */
	shareUrl: string | null;
	/** Merkle commit id that was published, when backed by `pageAdapter`. */
	commitId: string | null;
	/** Saved site `pages` row id, when backed by `pageAdapter`. */
	pageId: string | null;
}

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
	/** Optional schema name used in generated `MetaTable` previews. */
	schemaName?: string;
	/** Optional plugin field registry for custom form field packs. */
	pluginRegistry?: ReactFormFieldRegistry;
	/** Optional custom block registry overrides for Live Preview. */
	registry?: BlockRegistry;
	/** Initial view mode. Defaults to `'build'`. */
	defaultMode?: FormBuilderViewMode;
	/** Optional adapter for saving, loading, and publishing forms as versioned site `pages` rows. */
	pageAdapter?: FormPageStoreAdapter;
	/** Existing site page row id to load on mount (when `pageAdapter` is provided). */
	initialPageId?: string;
	/** Existing form slug (bare or `/forms/<slug>`) to load on mount (when `pageAdapter` is provided). */
	initialPageSlug?: string;
	/** Controlled bare form URL slug (e.g. `'support-requests'`). */
	formSlug?: string;
	/** Called when the user edits the form URL slug in the inspector. */
	onFormSlugChange?: (slug: string) => void;
	/** Public site origin (e.g. `'https://acme.example.com'`) for building `<origin>/forms/<slug>`. */
	siteOrigin?: string;
	/** Route prefix for hosted forms. Defaults to `pageAdapter.routePrefix` or `'/forms'`. */
	routePrefix?: string;
	/** Explicit share URL override; when omitted, computed from `siteOrigin` + `routePrefix` + `formSlug`. */
	shareUrl?: string | null;
	/** Called when the user clicks "Create Table" in the Table view or toolbar. */
	onGenerateTable?: (table: MetaTable, columns: FormFieldColumnSpec[]) => void;
	/** Called when the user clicks "Save Form" in the toolbar. */
	onSave?: (document: UIDocument, table: MetaTable) => void | Promise<unknown>;
	/** Called when the user clicks "Publish" in the toolbar. */
	onPublish?: (
		document: UIDocument,
		table: MetaTable,
		meta: FormBuilderPublishMeta,
	) => void | Promise<unknown>;
	/** Called after `pageAdapter.saveFormPage` succeeds. */
	onPageSaved?: (record: FormPageRecord) => void;
	/** Called after `pageAdapter.publishFormPage` succeeds. */
	onPagePublished?: (result: FormPagePublishResult, record: FormPageRecord) => void;
	/** Optional class name for the outer studio shell. */
	className?: string;
}

const MAX_HISTORY = 40;

function deriveDefaultFormSlug(doc: UIDocument, routePrefix: string): string {
	const form = findFormNode(doc);
	const raw =
		(form.type === 'Form' && typeof form.props.name === 'string' && form.props.name) ||
		(typeof doc.meta?.table === 'string' && doc.meta.table) ||
		(typeof doc.page.props.title === 'string' && doc.page.props.title) ||
		doc.id;
	return normalizeFormSlug(raw, 'form', routePrefix);
}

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
	pageAdapter,
	initialPageId,
	initialPageSlug,
	formSlug,
	onFormSlugChange,
	siteOrigin,
	routePrefix,
	shareUrl,
	onGenerateTable,
	onSave,
	onPublish,
	onPageSaved,
	onPagePublished,
	className,
}: FormBuilderStudioProps) {
	const resolvedRoutePrefix = routePrefix ?? pageAdapter?.routePrefix ?? DEFAULT_FORM_ROUTE_PREFIX;
	const resolvedSiteOrigin = siteOrigin ?? pageAdapter?.siteOrigin;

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

	const [internalSlug, setInternalSlug] = useState<string>(() =>
		initialPageSlug
			? stripFormPageSlug(initialPageSlug, resolvedRoutePrefix)
			: deriveDefaultFormSlug(doc, resolvedRoutePrefix),
	);
	const [pageId, setPageId] = useState<string | null>(() =>
		pageAdapter ? null : (initialPageId ?? null),
	);
	const [savedCommitId, setSavedCommitId] = useState<string | null>(null);
	const [publishedCommitId, setPublishedCommitId] = useState<string | null>(null);
	const [isDirty, setIsDirty] = useState(false);
	const [isLoadingPage, setIsLoadingPage] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [isPublishing, setIsPublishing] = useState(false);
	const [storageError, setStorageError] = useState<string | null>(null);
	const [copiedShareUrl, setCopiedShareUrl] = useState(false);
	const editRevisionRef = useRef(0);
	const slugRevisionRef = useRef(0);

	const effectiveSlug = normalizeFormSlug(
		formSlug ?? internalSlug,
		deriveDefaultFormSlug(doc, resolvedRoutePrefix),
		resolvedRoutePrefix,
	);
	const effectivePageSlug = toFormPageSlug(effectiveSlug, resolvedRoutePrefix);
	const resolvedShareUrl = useMemo(() => {
		if (shareUrl !== undefined) return shareUrl;
		if (!resolvedSiteOrigin) return null;
		return buildFormShareUrl(resolvedSiteOrigin, effectiveSlug, resolvedRoutePrefix);
	}, [shareUrl, resolvedSiteOrigin, effectiveSlug, resolvedRoutePrefix]);

	const hasPublishingControls = Boolean(pageAdapter || onPublish);
	const isPublishedCurrent = Boolean(
		publishedCommitId && savedCommitId && publishedCommitId === savedCommitId && !isDirty,
	);

	useEffect(() => {
		if (!pageAdapter || (!initialPageId && !initialPageSlug)) return;
		let cancelled = false;
		setIsLoadingPage(true);
		setStorageError(null);
		setPageId(null);
		setSavedCommitId(null);

		Promise.all([
			pageAdapter.loadFormPage({ id: initialPageId, slug: initialPageSlug }),
			pageAdapter.getActiveCommitId ? pageAdapter.getActiveCommitId() : Promise.resolve(null),
		])
			.then(([record, activeCommit]) => {
				if (cancelled) return;
				if (activeCommit !== undefined) setPublishedCommitId(activeCommit);
				if (record) {
					setPageId(record.id);
					setSavedCommitId(record.commitId);
					setIsDirty(false);
					if (formSlug === undefined) setInternalSlug(record.formSlug);
					if (value === undefined) setInternalDoc(record.content.document);
					onChange?.(record.content.document);
					setSelectedKey(findFormNode(record.content.document).key);
				}
			})
			.catch((err: unknown) => {
				if (cancelled) return;
				setStorageError(err instanceof Error ? err.message : 'Failed to load form page');
			})
			.finally(() => {
				if (!cancelled) setIsLoadingPage(false);
			});

		return () => {
			cancelled = true;
		};
	}, [pageAdapter, initialPageId, initialPageSlug]);

	const commit = useCallback(
		(next: UIDocument, nextBoundTable: MetaTable | null | undefined = undefined, recordHistory = true) => {
			if (recordHistory) {
				setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), { doc, boundTable }]);
				setFuture([]);
			}
			if (nextBoundTable !== undefined) setBoundTable(nextBoundTable);
			if (value === undefined) setInternalDoc(next);
			editRevisionRef.current += 1;
			setIsDirty(true);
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
			editRevisionRef.current += 1;
			setIsDirty(true);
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
			editRevisionRef.current += 1;
			setIsDirty(true);
			onChange?.(next.doc);
			return prev.slice(1);
		});
	}, [doc, boundTable, value, onChange]);

	const handleUpdateFormSlug = useCallback(
		(rawSlug: string) => {
			const normalized = normalizeFormSlug(rawSlug, '', resolvedRoutePrefix);
			slugRevisionRef.current += 1;
			editRevisionRef.current += 1;
			if (formSlug === undefined) setInternalSlug(normalized);
			setIsDirty(true);
			onFormSlugChange?.(normalized);
		},
		[formSlug, resolvedRoutePrefix, onFormSlugChange],
	);

	const buildCurrentSavePayload = useCallback(() => {
		const inferredTable = blocksToMetaTable(doc, {
			schemaName,
			baseTable: boundTable,
			fieldRegistry: pluginRegistry,
		});
		const formNode = findFormNode(doc);
		const explicitTableName =
			(formNode.type === 'Form' &&
				typeof formNode.props.name === 'string' &&
				formNode.props.name.trim()) ||
			(typeof doc.meta?.table === 'string' && doc.meta.table.trim()) ||
			boundTable?.name;
		const resolvedTableName = explicitTableName || inferredTable.name;
		const resolvedSchemaName =
			boundTable?.schemaName ?? schemaName ?? inferredTable.schemaName ?? undefined;
		const table: MetaTable = {
			...inferredTable,
			name: resolvedTableName,
			...(resolvedSchemaName ? { schemaName: resolvedSchemaName } : {}),
		};
		const content = toFormPageContent(doc, {
			tableName: resolvedTableName,
			schemaName: resolvedSchemaName,
		});
		return { table, content };
	}, [doc, schemaName, boundTable, pluginRegistry]);

	const handleSave = useCallback(async (): Promise<FormPageRecord | null> => {
		setStorageError(null);
		setIsSaving(true);
		try {
			const { table, content } = buildCurrentSavePayload();
			let record: FormPageRecord | null = null;
			if (pageAdapter) {
				const saveEditRev = editRevisionRef.current;
				const saveSlugRev = slugRevisionRef.current;
				record = await pageAdapter.saveFormPage({
					id: pageId,
					slug: effectiveSlug,
					content,
					table,
				});
				setPageId(record.id);
				setSavedCommitId(record.commitId);
				if (formSlug === undefined && slugRevisionRef.current === saveSlugRev) {
					setInternalSlug(record.formSlug);
				}
				if (editRevisionRef.current === saveEditRev) {
					setIsDirty(false);
				}
				onPageSaved?.(record);
			}
			await onSave?.(content.document, table);
			return record;
		} catch (err: unknown) {
			setStorageError(err instanceof Error ? err.message : 'Failed to save form');
			return null;
		} finally {
			setIsSaving(false);
		}
	}, [
		buildCurrentSavePayload,
		pageAdapter,
		pageId,
		effectiveSlug,
		formSlug,
		onPageSaved,
		onSave,
	]);

	const handlePublish = useCallback(async () => {
		setStorageError(null);
		setIsPublishing(true);
		try {
			const saveEditRev = editRevisionRef.current;
			const saveSlugRev = slugRevisionRef.current;
			const { table, content } = buildCurrentSavePayload();
			if (pageAdapter) {
				let record: FormPageRecord | null = null;
				let commitToPublish = savedCommitId;
				let currentPageId = pageId;
				let currentSlug = effectiveSlug;
				const currentActiveCommit = pageAdapter.getActiveCommitId
					? await pageAdapter.getActiveCommitId()
					: publishedCommitId;
				const hasNewerPublishedCommit = Boolean(
					currentActiveCommit && commitToPublish && currentActiveCommit !== commitToPublish,
				);

				if (hasNewerPublishedCommit && !isDirty && pageId) {
					const latestPage = await pageAdapter.loadFormPage({ id: pageId });
					if (latestPage && latestPage.commitId && latestPage.commitId !== commitToPublish) {
						throw new Error('This form was updated elsewhere. Reload before publishing.');
					}
				}

				if (!commitToPublish || isDirty || hasNewerPublishedCommit) {
					record = await pageAdapter.saveFormPage({
						id: pageId,
						slug: effectiveSlug,
						content,
						table,
					});
					currentPageId = record.id;
					commitToPublish = record.commitId;
					currentSlug = record.formSlug;
					setPageId(record.id);
					setSavedCommitId(record.commitId);
					if (formSlug === undefined && slugRevisionRef.current === saveSlugRev) {
						setInternalSlug(record.formSlug);
					}
					if (editRevisionRef.current === saveEditRev) {
						setIsDirty(false);
					}
					onPageSaved?.(record);
				}

				if (!commitToPublish) {
					throw new Error('Saved page did not return a commitId to publish');
				}

				const publishResult = await pageAdapter.publishFormPage({
					pageId: currentPageId,
					slug: currentSlug,
					commitId: commitToPublish,
				});
				setPublishedCommitId(publishResult.activeCommitId);

				const publishedRecord: FormPageRecord = record ?? {
					id: currentPageId ?? '',
					siteId: publishResult.siteId,
					slug: toFormPageSlug(currentSlug, resolvedRoutePrefix),
					formSlug: currentSlug,
					commitId: commitToPublish,
					content,
				};
				onPagePublished?.(publishResult, publishedRecord);

				await onPublish?.(content.document, table, {
					slug: currentSlug,
					pageSlug: toFormPageSlug(currentSlug, resolvedRoutePrefix),
					shareUrl: publishResult.shareUrl ?? resolvedShareUrl,
					commitId: publishResult.activeCommitId,
					pageId: currentPageId,
				});
			} else if (onPublish) {
				await onPublish(content.document, table, {
					slug: effectiveSlug,
					pageSlug: effectivePageSlug,
					shareUrl: resolvedShareUrl,
					commitId: savedCommitId,
					pageId,
				});
			}
		} catch (err: unknown) {
			setStorageError(err instanceof Error ? err.message : 'Failed to publish form');
		} finally {
			setIsPublishing(false);
		}
	}, [
		buildCurrentSavePayload,
		pageAdapter,
		savedCommitId,
		publishedCommitId,
		pageId,
		effectiveSlug,
		effectivePageSlug,
		isDirty,
		formSlug,
		resolvedRoutePrefix,
		resolvedShareUrl,
		onPageSaved,
		onPagePublished,
		onPublish,
	]);

	const handleCopyShareUrl = useCallback(() => {
		if (!resolvedShareUrl) return;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(resolvedShareUrl);
		}
		setCopiedShareUrl(true);
		setTimeout(() => setCopiedShareUrl(false), 1500);
	}, [resolvedShareUrl]);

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
				setPageId(null);
				setSavedCommitId(null);
				setStorageError(null);
				slugRevisionRef.current += 1;
				if (formSlug === undefined) {
					setInternalSlug(deriveDefaultFormSlug(fresh, resolvedRoutePrefix));
				}
				commit(fresh, null);
				setSelectedKey(findFormNode(fresh).key);
				setSubmittedPayload(null);
				return;
			}
			const chosen = tables?.find((t) => t.name === tableName);
			if (!chosen) return;
			const generated = tableToFormDocument(chosen, { fieldRegistry: pluginRegistry });
			setPageId(null);
			setSavedCommitId(null);
			setStorageError(null);
			slugRevisionRef.current += 1;
			if (formSlug === undefined) {
				setInternalSlug(deriveDefaultFormSlug(generated, resolvedRoutePrefix));
			}
			commit(generated, chosen);
			setSelectedKey(findFormNode(generated).key);
			setSubmittedPayload(null);
		},
		[tables, pluginRegistry, commit, formSlug, resolvedRoutePrefix],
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
							{hasPublishingControls && (
								<span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
									{isLoadingPage ? 'Loading' : isPublishedCurrent ? 'Published' : 'Draft'}
								</span>
							)}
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

					{resolvedShareUrl && (
						<button
							aria-label="Copy form share link"
							className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
							onClick={handleCopyShareUrl}
							title={resolvedShareUrl}
							type="button"
						>
							{copiedShareUrl ? <CheckIcon size={12} /> : <LinkIcon size={12} />}
							<span>{copiedShareUrl ? 'Copied' : 'Copy Link'}</span>
						</button>
					)}

					{(onSave || pageAdapter) && (
						<button
							className={`inline-flex h-7 items-center rounded-md px-3 text-xs font-medium transition-opacity disabled:opacity-50 ${
								hasPublishingControls
									? 'border border-border bg-background text-foreground hover:bg-muted'
									: 'bg-foreground text-background hover:opacity-90'
							}`}
							disabled={isSaving || isPublishing || isLoadingPage}
							onClick={() => void handleSave()}
							type="button"
						>
							{isSaving ? 'Saving...' : 'Save Form'}
						</button>
					)}

					{hasPublishingControls && (
						<button
							className="inline-flex h-7 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
							disabled={isPublishing || isSaving || isLoadingPage}
							onClick={() => void handlePublish()}
							type="button"
						>
							<GlobeIcon size={12} />
							<span>{isPublishing ? 'Publishing...' : 'Publish'}</span>
						</button>
					)}
				</div>
			</header>

			{storageError && (
				<div
					className="flex items-center justify-between gap-2 border-b border-border bg-muted/50 px-3 py-1.5 text-xs text-foreground"
					role="alert"
				>
					<span className="truncate">{storageError}</span>
					<button
						className="shrink-0 text-[11px] text-muted-foreground hover:text-foreground"
						onClick={() => setStorageError(null)}
						type="button"
					>
						Dismiss
					</button>
				</div>
			)}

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
						formSlug={formSlug ?? internalSlug}
						onChangeType={handleChangeType}
						onUpdateFormMeta={handleUpdateFormMeta}
						onUpdateFormSlug={
							hasPublishingControls || formSlug !== undefined || onFormSlugChange || resolvedShareUrl
								? handleUpdateFormSlug
								: undefined
						}
						onUpdateProps={handleUpdateProps}
						pluginRegistry={pluginRegistry}
						routePrefix={resolvedRoutePrefix}
						selectedNode={selectedNode}
						shareUrl={resolvedShareUrl}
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
