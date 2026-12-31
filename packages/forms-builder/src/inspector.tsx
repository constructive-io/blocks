'use client';

import type { ReactFormFieldRegistry } from 'blocks-renderer';
import {
	FIELD_GROUP_VARIANTS,
	FIELD_WIDTHS,
	FORM_SIZES,
	MEDIA_ASPECT_RATIOS,
	ROW_ALIGNS,
	ROW_GAPS,
	RULE_OPERATORS,
	SECTION_SPACINGS,
	TEXT_ALIGNS,
	UI_TONES,
	getFieldBindings,
	isWidgetNode,
	type FieldCondition,
	type FieldWidth,
	type RuleCondition,
	type RuleOperator,
	type UIDocument,
	type UIFieldOption,
	type UINode,
	type UINodeProps,
	type UITone,
} from 'blocks-schema';
import type { MetaTable } from 'meta-to-blocks';
import { useMemo, useState } from 'react';

import { getCompatibleFieldVariants } from '@constructive-io/blocks-ui';
import { FIELD_GROUP_ICONS, getCatalogItem, getOrdinaryLabel } from './catalog';
import { PlusIcon, SlidersIcon, TrashIcon } from './icons';
import {
	formatPgType,
	inferNodeColumnMeta,
	slugifyIdentifier,
	type FieldSummary,
} from './operations';

export interface FormBuilderInspectorProps {
	document: UIDocument;
	selectedNode: UINode | null;
	fieldSummaries: readonly FieldSummary[];
	boundTable?: MetaTable | null;
	pluginRegistry?: ReactFormFieldRegistry;
	formSlug?: string;
	routePrefix?: string;
	shareUrl?: string | null;
	onUpdateFormSlug?: (slug: string) => void;
	onUpdateProps: (key: string, patch: Partial<UINodeProps>) => void;
	onChangeType: (key: string, newType: string) => void;
	onUpdateFormMeta: (patch: { title?: string; tableName?: string; submitLabel?: string }) => void;
}

const INPUT_SUBTYPES = ['text', 'email', 'url', 'tel', 'password', 'search'] as const;
const RULE_KINDS = [
	{ prop: 'visibleWhen', label: 'Visible when', hint: 'Hide this element when false.' },
	{ prop: 'requiredWhen', label: 'Required when', hint: 'Require a value when true.' },
	{ prop: 'disabledWhen', label: 'Disabled when', hint: 'Disable interaction when true.' },
	{ prop: 'readOnlyWhen', label: 'Read-only when', hint: 'Lock value to read-only when true.' },
] as const;

type RulePropName = (typeof RULE_KINDS)[number]['prop'];

function normalizeOptions(raw: unknown): UIFieldOption[] {
	if (!Array.isArray(raw)) return [];
	return raw.map((entry) => {
		if (typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean') {
			return { value: String(entry), label: String(entry) };
		}
		if (entry && typeof entry === 'object') {
			const obj = entry as UIFieldOption;
			return {
				...obj,
				value: obj.value ?? '',
				label: obj.label ?? String(obj.value ?? ''),
			};
		}
		return { value: '', label: '' };
	});
}

function extractRuleLeaves(condition: RuleCondition | undefined): {
	combinator: 'all' | 'any';
	leaves: FieldCondition[];
} {
	if (!condition) return { combinator: 'all', leaves: [] };
	if ('all' in condition) {
		return {
			combinator: 'all',
			leaves: condition.all.filter((c): c is FieldCondition => 'field' in c && 'operator' in c),
		};
	}
	if ('any' in condition) {
		return {
			combinator: 'any',
			leaves: condition.any.filter((c): c is FieldCondition => 'field' in c && 'operator' in c),
		};
	}
	if ('rules' in condition) {
		return {
			combinator: condition.combinator === 'OR' ? 'any' : 'all',
			leaves: condition.rules.filter((c): c is FieldCondition => 'field' in c && 'operator' in c),
		};
	}
	if ('field' in condition && 'operator' in condition) {
		return { combinator: 'all', leaves: [condition] };
	}
	return { combinator: 'all', leaves: [] };
}

function buildCondition(combinator: 'all' | 'any', leaves: FieldCondition[]): RuleCondition | undefined {
	if (leaves.length === 0) return undefined;
	if (leaves.length === 1) return leaves[0];
	return combinator === 'any' ? { any: leaves } : { all: leaves };
}

function FieldLabel({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<label className="block space-y-1">
			<span className="block text-[11px] font-medium text-muted-foreground">{label}</span>
			{children}
		</label>
	);
}

const INPUT_CLASS =
	'h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:ring-1 focus:ring-ring focus:outline-none';
const SELECT_CLASS =
	'h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus:ring-1 focus:ring-ring focus:outline-none';

export function FormBuilderInspector({
	document,
	selectedNode,
	fieldSummaries,
	boundTable,
	pluginRegistry,
	formSlug,
	routePrefix = '/forms',
	shareUrl,
	onUpdateFormSlug,
	onUpdateProps,
	onChangeType,
	onUpdateFormMeta,
}: FormBuilderInspectorProps) {
	const [tab, setTab] = useState<'properties' | 'validation' | 'rules'>('properties');

	const isForm = selectedNode?.type === 'Form' || selectedNode?.type === 'Page';
	const isField = Boolean(selectedNode && isWidgetNode(selectedNode, pluginRegistry));
	const catalogItem = selectedNode ? getCatalogItem(selectedNode.type, pluginRegistry) : undefined;
	const columnMeta = useMemo(
		() => (selectedNode && isField ? inferNodeColumnMeta(selectedNode, boundTable, pluginRegistry) : null),
		[selectedNode, isField, boundTable, pluginRegistry],
	);
	const compatibleVariants = useMemo(() => {
		if (!selectedNode || !isField || !columnMeta) return [];
		const list = getCompatibleFieldVariants(columnMeta, pluginRegistry);
		if (list.some((item) => item.type === selectedNode.type)) return list;
		return [
			{
				type: selectedNode.type,
				label: getOrdinaryLabel(selectedNode.type, pluginRegistry),
				category: 'field' as const,
			},
			...list,
		];
	}, [selectedNode, isField, columnMeta, pluginRegistry]);

	const otherFields = useMemo(
		() => fieldSummaries.filter((f) => f.key !== selectedNode?.key),
		[fieldSummaries, selectedNode?.key],
	);

	if (!selectedNode) {
		return (
			<aside
				aria-label="Element inspector"
				className="flex max-h-80 min-h-0 w-full shrink-0 flex-col items-center justify-center border-t border-border bg-card p-6 text-center lg:h-full lg:max-h-none lg:w-[304px] lg:border-t-0 lg:border-l"
			>
				<SlidersIcon className="mb-2 text-muted-foreground" size={18} />
				<p className="text-xs font-medium text-foreground">No element selected</p>
				<p className="mt-1 text-[11px] text-muted-foreground">
					Select a field, layout block, or the form header to edit its properties and rules.
				</p>
			</aside>
		);
	}

	const ordinaryType = getOrdinaryLabel(selectedNode.type, pluginRegistry);
	const bindings = isField ? getFieldBindings(selectedNode.props) : null;
	const isMultiColumn = Boolean(bindings);
	const options = catalogItem?.hasOptions ? normalizeOptions(selectedNode.props.options) : [];

	return (
		<aside
			aria-label="Element inspector"
			className="flex max-h-80 min-h-0 w-full shrink-0 flex-col border-t border-border bg-card lg:h-full lg:max-h-none lg:w-[304px] lg:border-t-0 lg:border-l"
		>
			{/* Inspector header */}
			<div className="space-y-2.5 border-b border-border p-3">
				<div className="flex items-center justify-between gap-2">
					<div className="min-w-0">
						<p className="truncate text-xs font-semibold text-foreground">{ordinaryType}</p>
						<p className="truncate font-mono text-[10px] text-muted-foreground">key: {selectedNode.key}</p>
					</div>
					{isField && columnMeta ? (
						<span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground">
							{formatPgType(columnMeta)}
						</span>
					) : (
						<span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
							{isForm ? 'form' : 'unbound'}
						</span>
					)}
				</div>

				{!isForm && (
					<div
						aria-label="Inspector sections"
						className={`grid gap-1 rounded-md bg-muted/60 p-0.5 ${isField ? 'grid-cols-3' : 'grid-cols-2'}`}
						role="tablist"
					>
						<button
							aria-selected={tab === 'properties'}
							className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
								tab === 'properties'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
							onClick={() => setTab('properties')}
							role="tab"
							type="button"
						>
							Properties
						</button>
						{isField && (
							<button
								aria-selected={tab === 'validation'}
								className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
									tab === 'validation'
										? 'bg-background text-foreground shadow-xs'
										: 'text-muted-foreground hover:text-foreground'
								}`}
								onClick={() => setTab('validation')}
								role="tab"
								type="button"
							>
								Validation
							</button>
						)}
						<button
							aria-selected={tab === 'rules'}
							className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
								tab === 'rules'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
							onClick={() => setTab('rules')}
							role="tab"
							type="button"
						>
							Rules
						</button>
					</div>
				)}
			</div>

			{/* Inspector body */}
			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
				{isForm ? (
					<div className="space-y-3">
						<FieldLabel label="Form Title">
							<input
								className={INPUT_CLASS}
								onChange={(event) => onUpdateFormMeta({ title: event.currentTarget.value })}
								placeholder="Untitled Form"
								type="text"
								value={typeof document.page.props.title === 'string' ? document.page.props.title : ''}
							/>
						</FieldLabel>
						<FieldLabel label="Table Name">
							<input
								className={`${INPUT_CLASS} font-mono`}
								onChange={(event) =>
									onUpdateFormMeta({ tableName: slugifyIdentifier(event.currentTarget.value, 'form_entries') })
								}
								placeholder="form_entries"
								type="text"
								value={typeof selectedNode.props.name === 'string' ? selectedNode.props.name : ''}
							/>
						</FieldLabel>
						<FieldLabel label="Submit Button Label">
							<input
								className={INPUT_CLASS}
								onChange={(event) => onUpdateFormMeta({ submitLabel: event.currentTarget.value })}
								placeholder="Submit"
								type="text"
								value={typeof selectedNode.props.submitLabel === 'string' ? selectedNode.props.submitLabel : 'Submit'}
							/>
						</FieldLabel>
						{onUpdateFormSlug && (
							<FieldLabel label="Form URL Slug">
								<div className="flex h-8 items-center overflow-hidden rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
									<span className="shrink-0 border-r border-border bg-muted/50 px-2 font-mono text-[11px] leading-8 text-muted-foreground">
										{routePrefix}/
									</span>
									<input
										aria-label="Form URL Slug"
										className="h-full min-w-0 flex-1 bg-transparent px-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
										onChange={(event) => onUpdateFormSlug(event.currentTarget.value)}
										placeholder="form-slug"
										type="text"
										value={formSlug ?? ''}
									/>
								</div>
								{shareUrl && (
									<p className="truncate font-mono text-[10px] text-muted-foreground" title={shareUrl}>
										{shareUrl}
									</p>
								)}
							</FieldLabel>
						)}
					</div>
				) : tab === 'properties' ? (
					<div className="space-y-3.5">
						{isField && (
							<>
								<FieldLabel label="Label">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { label: event.currentTarget.value })
										}
										placeholder="Field label"
										type="text"
										value={typeof selectedNode.props.label === 'string' ? selectedNode.props.label : ''}
									/>
								</FieldLabel>

								{!isMultiColumn && (
									<FieldLabel label="Column Name">
										<input
											className={`${INPUT_CLASS} font-mono`}
											onChange={(event) =>
												onUpdateProps(selectedNode.key, {
													name: slugifyIdentifier(event.currentTarget.value, 'field'),
												})
											}
											placeholder="column_name"
											type="text"
											value={typeof selectedNode.props.name === 'string' ? selectedNode.props.name : ''}
										/>
									</FieldLabel>
								)}

								{/* Compatible Input Variant switcher */}
								{compatibleVariants.length > 0 && (
									<FieldLabel label={`Input Variant (${formatPgType(columnMeta)})`}>
										<select
											aria-label="Input variant"
											className={SELECT_CLASS}
											onChange={(event) => onChangeType(selectedNode.key, event.currentTarget.value)}
											value={selectedNode.type}
										>
											{compatibleVariants.map((variant) => (
												<option key={variant.type} value={variant.type}>
													{getOrdinaryLabel(variant.type, pluginRegistry)}
												</option>
											))}
										</select>
									</FieldLabel>
								)}

								{selectedNode.type === 'Input' && (
									<FieldLabel label="Input Kind">
										<select
											aria-label="Input kind"
											className={SELECT_CLASS}
											onChange={(event) =>
												onUpdateProps(selectedNode.key, {
													inputType: event.currentTarget.value as (typeof INPUT_SUBTYPES)[number],
												})
											}
											value={typeof selectedNode.props.inputType === 'string' ? selectedNode.props.inputType : 'text'}
										>
											{INPUT_SUBTYPES.map((sub) => (
												<option key={sub} value={sub}>
													{sub}
												</option>
											))}
										</select>
									</FieldLabel>
								)}

								{/* Named Width (never raw CSS) */}
								<div className="space-y-1">
									<span className="block text-[11px] font-medium text-muted-foreground">Width</span>
									<div className="grid grid-cols-3 gap-1 rounded-md bg-muted/60 p-0.5">
										{FIELD_WIDTHS.map((w) => {
											const active = ((selectedNode.props.width as FieldWidth | undefined) ?? 'medium') === w;
											return (
												<button
													className={`rounded py-1 text-[11px] font-medium capitalize transition-colors ${
														active
															? 'bg-background text-foreground shadow-xs'
															: 'text-muted-foreground hover:text-foreground'
													}`}
													key={w}
													onClick={() => onUpdateProps(selectedNode.key, { width: w })}
													type="button"
												>
													{w}
												</button>
											);
										})}
									</div>
								</div>

								<FieldLabel label="Placeholder">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { placeholder: event.currentTarget.value || undefined })
										}
										placeholder="Optional hint text"
										type="text"
										value={typeof selectedNode.props.placeholder === 'string' ? selectedNode.props.placeholder : ''}
									/>
								</FieldLabel>

								<FieldLabel label="Description">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { description: event.currentTarget.value || undefined })
										}
										placeholder="Helper text shown below field"
										type="text"
										value={typeof selectedNode.props.description === 'string' ? selectedNode.props.description : ''}
									/>
								</FieldLabel>

								{/* Multi-column fieldBindings editor */}
								{catalogItem?.bindingParts && catalogItem.bindingParts.length > 0 && (
									<div className="space-y-2 rounded-lg border border-border bg-muted/25 p-2.5">
										<div className="flex items-center justify-between gap-2">
											<span className="text-[11px] font-semibold text-foreground">Column Binding</span>
											<button
												className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted"
												onClick={() => {
													if (isMultiColumn) {
														const firstCol = Object.values(bindings ?? {})[0] ?? slugifyIdentifier(selectedNode.key, 'field');
														onUpdateProps(selectedNode.key, {
															name: firstCol,
															fieldBindings: undefined,
															optionalParts: undefined,
														});
													} else {
														const base =
															typeof selectedNode.props.name === 'string' && selectedNode.props.name
																? selectedNode.props.name
																: slugifyIdentifier(selectedNode.key, 'field');
														const nextBindings: Record<string, string> = {};
														for (const part of catalogItem.bindingParts ?? []) {
															nextBindings[part] = `${base}_${slugifyIdentifier(part, part)}`;
														}
														onUpdateProps(selectedNode.key, {
															name: undefined,
															fieldBindings: nextBindings,
															optionalParts: catalogItem.optionalBindingParts
																? [...catalogItem.optionalBindingParts]
																: undefined,
														});
													}
												}}
												type="button"
											>
												{isMultiColumn ? 'Use single column' : 'Split across columns'}
											</button>
										</div>
										{isMultiColumn && bindings && (
											<div className="space-y-1.5">
												{catalogItem.bindingParts.map((part) => (
													<div className="flex items-center gap-2" key={part}>
														<span className="w-16 shrink-0 font-mono text-[10px] text-muted-foreground">
															{part}
														</span>
														<input
															aria-label={`Column for ${part}`}
															className={`${INPUT_CLASS} h-7 font-mono text-[11px]`}
															onChange={(event) => {
																const isOptionalPart = catalogItem.optionalBindingParts?.includes(part);
																const existingOptional = Array.isArray(selectedNode.props.optionalParts)
																	? selectedNode.props.optionalParts.filter((p): p is string => typeof p === 'string')
																	: [];
																onUpdateProps(selectedNode.key, {
																	fieldBindings: {
																		...bindings,
																		[part]: slugifyIdentifier(event.currentTarget.value, part),
																	},
																	...(isOptionalPart && !existingOptional.includes(part)
																		? { optionalParts: [...existingOptional, part] }
																		: {}),
																});
															}}
															type="text"
															value={bindings[part] ?? ''}
														/>
													</div>
												))}
											</div>
										)}
									</div>
								)}

								{/* Choice Options editor */}
								{catalogItem?.hasOptions && (
									<div className="space-y-2 rounded-lg border border-border bg-muted/25 p-2.5">
										<div className="flex items-center justify-between">
											<span className="text-[11px] font-semibold text-foreground">Options</span>
											<button
												className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted"
												onClick={() => {
													const nextIdx = options.length + 1;
													onUpdateProps(selectedNode.key, {
														options: [
															...options,
															{ value: `option_${nextIdx}`, label: `Option ${nextIdx}`, tone: 'neutral' },
														],
													});
												}}
												type="button"
											>
												<PlusIcon size={11} />
												Add option
											</button>
										</div>
										<div className="space-y-1.5">
											{options.map((opt, optIdx) => (
												<div className="flex items-center gap-1" key={optIdx}>
													<input
														aria-label={`Option ${optIdx + 1} label`}
														className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-[11px] text-foreground placeholder:text-muted-foreground focus:ring-1 focus:ring-ring focus:outline-none"
														onChange={(event) => {
															const nextLabel = event.currentTarget.value;
															const nextOpts = options.map((o, i) =>
																i === optIdx
																	? { ...o, label: nextLabel, value: slugifyIdentifier(nextLabel, `option_${i + 1}`) }
																	: o,
															);
															onUpdateProps(selectedNode.key, { options: nextOpts });
														}}
														placeholder="Label"
														type="text"
														value={opt.label ?? ''}
													/>
													{selectedNode.type === 'Select' && (
														<select
															aria-label={`Option ${optIdx + 1} tone`}
															className="h-7 w-[74px] shrink-0 rounded-md border border-input bg-background px-1.5 text-[10px] text-foreground focus:ring-1 focus:ring-ring focus:outline-none"
															onChange={(event) => {
																const nextOpts = options.map((o, i) =>
																	i === optIdx ? { ...o, tone: event.currentTarget.value as UITone } : o,
																);
																onUpdateProps(selectedNode.key, { options: nextOpts });
															}}
															value={opt.tone ?? 'neutral'}
														>
															{UI_TONES.map((tone) => (
																<option key={tone} value={tone}>
																	{tone}
																</option>
															))}
														</select>
													)}
													<button
														aria-label={`Remove option ${optIdx + 1}`}
														className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
														onClick={() => {
															const nextOpts = options.filter((_, i) => i !== optIdx);
															onUpdateProps(selectedNode.key, { options: nextOpts });
														}}
														type="button"
													>
														<TrashIcon size={12} />
													</button>
												</div>
											))}
										</div>
									</div>
								)}

								{/* Field states */}
								<div className="space-y-2 border-t border-border pt-3">
									<span className="block text-[11px] font-semibold text-foreground">States</span>
									{(
										[
											{ prop: 'required', label: 'Required' },
											{ prop: 'readOnly', label: 'Read-only' },
											{ prop: 'disabled', label: 'Disabled' },
											{ prop: 'hidden', label: 'Hidden' },
											{ prop: 'omitWhenHidden', label: 'Omit from payload when hidden' },
										] as const
									).map(({ prop, label }) => (
										<label className="flex items-center justify-between gap-2 text-xs text-foreground" key={prop}>
											<span>{label}</span>
											<input
												checked={Boolean(selectedNode.props[prop])}
												className="size-3.5 accent-foreground"
												onChange={(event) =>
													onUpdateProps(selectedNode.key, {
														[prop]: event.currentTarget.checked ? true : undefined,
													})
												}
												type="checkbox"
											/>
										</label>
									))}
								</div>
							</>
						)}

						{/* Layout container props */}
						{selectedNode.type === 'Section' && (
							<>
								<FieldLabel label="Title">
									<input
										className={INPUT_CLASS}
										onChange={(event) => onUpdateProps(selectedNode.key, { title: event.currentTarget.value })}
										type="text"
										value={typeof selectedNode.props.title === 'string' ? selectedNode.props.title : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Description">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { description: event.currentTarget.value || undefined })
										}
										type="text"
										value={typeof selectedNode.props.description === 'string' ? selectedNode.props.description : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Spacing">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												spacing: event.currentTarget.value as (typeof SECTION_SPACINGS)[number],
											})
										}
										value={typeof selectedNode.props.spacing === 'string' ? selectedNode.props.spacing : 'normal'}
									>
										{SECTION_SPACINGS.map((sp) => (
											<option key={sp} value={sp}>
												{sp}
											</option>
										))}
									</select>
								</FieldLabel>
							</>
						)}

						{selectedNode.type === 'Row' && (
							<>
								<FieldLabel label="Gap">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												gap: event.currentTarget.value as (typeof ROW_GAPS)[number],
											})
										}
										value={typeof selectedNode.props.gap === 'string' ? selectedNode.props.gap : 'normal'}
									>
										{ROW_GAPS.map((gap) => (
											<option key={gap} value={gap}>
												{gap}
											</option>
										))}
									</select>
								</FieldLabel>
								<FieldLabel label="Alignment">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												align: event.currentTarget.value as (typeof ROW_ALIGNS)[number],
											})
										}
										value={typeof selectedNode.props.align === 'string' ? selectedNode.props.align : 'start'}
									>
										{ROW_ALIGNS.map((al) => (
											<option key={al} value={al}>
												{al}
											</option>
										))}
									</select>
								</FieldLabel>
							</>
						)}

						{(selectedNode.type === 'FieldGroup' || selectedNode.type === 'CollapsibleGroup') && (
							<>
								<FieldLabel label="Title">
									<input
										className={INPUT_CLASS}
										onChange={(event) => onUpdateProps(selectedNode.key, { title: event.currentTarget.value })}
										type="text"
										value={typeof selectedNode.props.title === 'string' ? selectedNode.props.title : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Description">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { description: event.currentTarget.value || undefined })
										}
										type="text"
										value={typeof selectedNode.props.description === 'string' ? selectedNode.props.description : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Surface">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												variant: event.currentTarget.value as (typeof FIELD_GROUP_VARIANTS)[number],
											})
										}
										value={typeof selectedNode.props.variant === 'string' ? selectedNode.props.variant : 'bordered'}
									>
										{FIELD_GROUP_VARIANTS.map((v) => (
											<option key={v} value={v}>
												{v}
											</option>
										))}
									</select>
								</FieldLabel>
								<FieldLabel label="Icon">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { icon: event.currentTarget.value || undefined })
										}
										value={typeof selectedNode.props.icon === 'string' ? selectedNode.props.icon : ''}
									>
										<option value="">None</option>
										{FIELD_GROUP_ICONS.map((icon) => (
											<option key={icon} value={icon}>
												{icon}
											</option>
										))}
									</select>
								</FieldLabel>
							</>
						)}

						{/* Decorative block props */}
						{selectedNode.type === 'FormTitle' && (
							<>
								<FieldLabel label="Title">
									<input
										className={INPUT_CLASS}
										onChange={(event) => onUpdateProps(selectedNode.key, { title: event.currentTarget.value })}
										type="text"
										value={typeof selectedNode.props.title === 'string' ? selectedNode.props.title : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Subtitle">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { subtitle: event.currentTarget.value || undefined })
										}
										type="text"
										value={typeof selectedNode.props.subtitle === 'string' ? selectedNode.props.subtitle : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Size">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												size: event.currentTarget.value as (typeof FORM_SIZES)[number],
											})
										}
										value={typeof selectedNode.props.size === 'string' ? selectedNode.props.size : 'md'}
									>
										{FORM_SIZES.map((s) => (
											<option key={s} value={s}>
												{s}
											</option>
										))}
									</select>
								</FieldLabel>
								<FieldLabel label="Align">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												align: event.currentTarget.value as (typeof TEXT_ALIGNS)[number],
											})
										}
										value={typeof selectedNode.props.align === 'string' ? selectedNode.props.align : 'left'}
									>
										{TEXT_ALIGNS.map((a) => (
											<option key={a} value={a}>
												{a}
											</option>
										))}
									</select>
								</FieldLabel>
							</>
						)}

						{selectedNode.type === 'StaticText' && (
							<>
								<FieldLabel label="Content">
									<textarea
										className="min-h-20 w-full rounded-md border border-input bg-background p-2 text-xs text-foreground placeholder:text-muted-foreground focus:ring-1 focus:ring-ring focus:outline-none"
										onChange={(event) => onUpdateProps(selectedNode.key, { content: event.currentTarget.value })}
										placeholder="Write instructions or a note..."
										value={typeof selectedNode.props.content === 'string' ? selectedNode.props.content : ''}
									/>
								</FieldLabel>
								<FieldLabel label="Style">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												variant: event.currentTarget.value as 'plain' | 'callout',
											})
										}
										value={typeof selectedNode.props.variant === 'string' ? selectedNode.props.variant : 'plain'}
									>
										<option value="plain">plain</option>
										<option value="callout">callout</option>
									</select>
								</FieldLabel>
							</>
						)}

						{selectedNode.type === 'FormDivider' && (
							<FieldLabel label="Label">
								<input
									className={INPUT_CLASS}
									onChange={(event) =>
										onUpdateProps(selectedNode.key, { label: event.currentTarget.value || undefined })
									}
									placeholder="Optional divider label"
									type="text"
									value={typeof selectedNode.props.label === 'string' ? selectedNode.props.label : ''}
								/>
							</FieldLabel>
						)}

						{selectedNode.type === 'FormSpacer' && (
							<FieldLabel label="Size">
								<select
									className={SELECT_CLASS}
									onChange={(event) =>
										onUpdateProps(selectedNode.key, {
											size: event.currentTarget.value as (typeof FORM_SIZES)[number],
										})
									}
									value={typeof selectedNode.props.size === 'string' ? selectedNode.props.size : 'md'}
								>
									{FORM_SIZES.map((s) => (
										<option key={s} value={s}>
											{s}
										</option>
									))}
								</select>
							</FieldLabel>
						)}

						{(selectedNode.type === 'StaticImage' || selectedNode.type === 'StaticVideo') && (
							<>
								<FieldLabel label="Source URL">
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, { src: event.currentTarget.value || undefined })
										}
										placeholder="https://..."
										type="url"
										value={typeof selectedNode.props.src === 'string' ? selectedNode.props.src : ''}
									/>
								</FieldLabel>
								<FieldLabel label={selectedNode.type === 'StaticImage' ? 'Alt Text' : 'Title'}>
									<input
										className={INPUT_CLASS}
										onChange={(event) =>
											onUpdateProps(
												selectedNode.key,
												selectedNode.type === 'StaticImage'
													? { alt: event.currentTarget.value }
													: { title: event.currentTarget.value },
											)
										}
										type="text"
										value={
											selectedNode.type === 'StaticImage'
												? typeof selectedNode.props.alt === 'string'
													? selectedNode.props.alt
													: ''
												: typeof selectedNode.props.title === 'string'
													? selectedNode.props.title
													: ''
										}
									/>
								</FieldLabel>
								<FieldLabel label="Aspect Ratio">
									<select
										className={SELECT_CLASS}
										onChange={(event) =>
											onUpdateProps(selectedNode.key, {
												aspectRatio: event.currentTarget.value as (typeof MEDIA_ASPECT_RATIOS)[number],
											})
										}
										value={typeof selectedNode.props.aspectRatio === 'string' ? selectedNode.props.aspectRatio : 'auto'}
									>
										{MEDIA_ASPECT_RATIOS.map((ratio) => (
											<option key={ratio} value={ratio}>
												{ratio}
											</option>
										))}
									</select>
								</FieldLabel>
							</>
						)}
					</div>
				) : tab === 'validation' && isField ? (
					<div className="space-y-3.5">
						<label className="flex items-center justify-between gap-2 text-xs text-foreground">
							<span className="font-medium">Required (NOT NULL)</span>
							<input
								checked={Boolean(selectedNode.props.required)}
								className="size-3.5 accent-foreground"
								onChange={(event) =>
									onUpdateProps(selectedNode.key, {
										required: event.currentTarget.checked ? true : undefined,
									})
								}
								type="checkbox"
							/>
						</label>

						<div className="grid grid-cols-2 gap-2">
							<FieldLabel label="Min Length">
								<input
									className={INPUT_CLASS}
									min={0}
									onChange={(event) => {
										const v = event.currentTarget.value;
										const nextVal = v === '' ? undefined : Number(v);
										const nextConstraints = { ...selectedNode.props.constraints, minLength: nextVal };
										if (nextVal === undefined) delete nextConstraints.minLength;
										onUpdateProps(selectedNode.key, {
											minLength: undefined,
											constraints: Object.keys(nextConstraints).length > 0 ? nextConstraints : undefined,
										});
									}}
									type="number"
									value={
										typeof selectedNode.props.constraints?.minLength === 'number'
											? selectedNode.props.constraints.minLength
											: typeof selectedNode.props.minLength === 'number'
												? selectedNode.props.minLength
												: ''
									}
								/>
							</FieldLabel>
							<FieldLabel label="Max Length">
								<input
									className={INPUT_CLASS}
									min={0}
									onChange={(event) => {
										const v = event.currentTarget.value;
										const nextVal = v === '' ? undefined : Number(v);
										const nextConstraints = { ...selectedNode.props.constraints, maxLength: nextVal };
										if (nextVal === undefined) delete nextConstraints.maxLength;
										onUpdateProps(selectedNode.key, {
											maxLength: undefined,
											constraints: Object.keys(nextConstraints).length > 0 ? nextConstraints : undefined,
										});
									}}
									type="number"
									value={
										typeof selectedNode.props.constraints?.maxLength === 'number'
											? selectedNode.props.constraints.maxLength
											: typeof selectedNode.props.maxLength === 'number'
												? selectedNode.props.maxLength
												: ''
									}
								/>
							</FieldLabel>
						</div>

						<div className="grid grid-cols-3 gap-2">
							<FieldLabel label="Min">
								<input
									className={INPUT_CLASS}
									onChange={(event) => {
										const v = event.currentTarget.value;
										const nextVal = v === '' ? undefined : Number(v);
										const nextConstraints = { ...selectedNode.props.constraints, minValue: nextVal };
										if (nextVal === undefined) delete nextConstraints.minValue;
										onUpdateProps(selectedNode.key, {
											min: nextVal,
											constraints: Object.keys(nextConstraints).length > 0 ? nextConstraints : undefined,
										});
									}}
									type="number"
									value={
										typeof selectedNode.props.constraints?.minValue === 'number'
											? selectedNode.props.constraints.minValue
											: typeof selectedNode.props.min === 'number'
												? selectedNode.props.min
												: ''
									}
								/>
							</FieldLabel>
							<FieldLabel label="Max">
								<input
									className={INPUT_CLASS}
									onChange={(event) => {
										const v = event.currentTarget.value;
										const nextVal = v === '' ? undefined : Number(v);
										const nextConstraints = { ...selectedNode.props.constraints, maxValue: nextVal };
										if (nextVal === undefined) delete nextConstraints.maxValue;
										onUpdateProps(selectedNode.key, {
											max: nextVal,
											constraints: Object.keys(nextConstraints).length > 0 ? nextConstraints : undefined,
										});
									}}
									type="number"
									value={
										typeof selectedNode.props.constraints?.maxValue === 'number'
											? selectedNode.props.constraints.maxValue
											: typeof selectedNode.props.max === 'number'
												? selectedNode.props.max
												: ''
									}
								/>
							</FieldLabel>
							<FieldLabel label="Step">
								<input
									className={INPUT_CLASS}
									onChange={(event) => {
										const v = event.currentTarget.value;
										onUpdateProps(selectedNode.key, { step: v === '' ? undefined : Number(v) });
									}}
									type="number"
									value={typeof selectedNode.props.step === 'number' ? selectedNode.props.step : ''}
								/>
							</FieldLabel>
						</div>

						<FieldLabel label="Regex Pattern">
							<input
								className={`${INPUT_CLASS} font-mono`}
								onChange={(event) => {
									const nextVal = event.currentTarget.value || undefined;
									const nextConstraints = { ...selectedNode.props.constraints, pattern: nextVal };
									if (nextVal === undefined) delete nextConstraints.pattern;
									onUpdateProps(selectedNode.key, {
										pattern: undefined,
										constraints: Object.keys(nextConstraints).length > 0 ? nextConstraints : undefined,
									});
								}}
								placeholder="^[A-Z]{2}-[0-9]+$"
								type="text"
								value={
									typeof selectedNode.props.constraints?.pattern === 'string'
										? selectedNode.props.constraints.pattern
										: typeof selectedNode.props.pattern === 'string'
											? selectedNode.props.pattern
											: ''
								}
							/>
						</FieldLabel>
					</div>
				) : (
					/* Rules tab */
					<div className="space-y-4">
						{otherFields.length === 0 ? (
							<p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
								Add at least two Table Fields to author cross-field visibility, requirement, or read-only rules.
							</p>
						) : (
							RULE_KINDS.map(({ prop, label, hint }) => {
								const raw = selectedNode.props[prop] as RuleCondition | undefined;
								const { combinator, leaves } = extractRuleLeaves(raw);

								const writeLeaves = (nextCombinator: 'all' | 'any', nextLeaves: FieldCondition[]) => {
									onUpdateProps(selectedNode.key, {
										[prop]: buildCondition(nextCombinator, nextLeaves),
									} as Partial<UINodeProps>);
								};

								return (
									<div className="space-y-2 rounded-lg border border-border bg-muted/25 p-2.5" key={prop}>
										<div className="flex items-center justify-between gap-2">
											<div>
												<p className="text-[11px] font-semibold text-foreground">{label}</p>
												<p className="text-[10px] text-muted-foreground">{hint}</p>
											</div>
											<button
												aria-label={`Add ${label} rule`}
												className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-muted"
												onClick={() => {
													const target = otherFields[0]!;
													writeLeaves(combinator, [
														...leaves,
														{ field: target.name, operator: 'eq', value: '' },
													]);
												}}
												type="button"
											>
												<PlusIcon size={11} />
												Add
											</button>
										</div>

										{leaves.length > 1 && (
											<div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
												<span>Match</span>
												<select
													aria-label={`${label} combinator`}
													className="h-6 rounded border border-input bg-background px-1.5 text-[10px] text-foreground"
													onChange={(event) =>
														writeLeaves(event.currentTarget.value as 'all' | 'any', leaves)
													}
													value={combinator}
												>
													<option value="all">all (AND)</option>
													<option value="any">any (OR)</option>
												</select>
											</div>
										)}

										{leaves.map((leaf, leafIdx) => {
											const needsValue = leaf.operator !== 'isEmpty' && leaf.operator !== 'isNotEmpty';
											return (
												<div className="space-y-1.5 rounded-md border border-border bg-background p-2" key={leafIdx}>
													<div className="flex items-center gap-1">
														<select
															aria-label={`${label} field ${leafIdx + 1}`}
															className={`${SELECT_CLASS} h-7 flex-1 text-[11px]`}
															onChange={(event) => {
																const next = leaves.map((l, i) =>
																	i === leafIdx ? { ...l, field: event.currentTarget.value } : l,
																);
																writeLeaves(combinator, next);
															}}
															value={leaf.field}
														>
															{otherFields.map((f) => (
																<option key={f.key} value={f.name}>
																	{f.label} ({f.name})
																</option>
															))}
														</select>
														<button
															aria-label={`Remove ${label} condition ${leafIdx + 1}`}
															className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
															onClick={() => {
																const next = leaves.filter((_, i) => i !== leafIdx);
																writeLeaves(combinator, next);
															}}
															type="button"
														>
															<TrashIcon size={12} />
														</button>
													</div>
													<div className="grid grid-cols-2 gap-1.5">
														<select
															aria-label={`${label} operator ${leafIdx + 1}`}
															className={`${SELECT_CLASS} h-7 text-[11px]`}
															onChange={(event) => {
																const op = event.currentTarget.value as RuleOperator;
																const next = leaves.map((l, i) =>
																	i === leafIdx
																		? {
																				field: l.field,
																				operator: op,
																				...(op === 'isEmpty' || op === 'isNotEmpty' ? {} : { value: l.value ?? '' }),
																			}
																		: l,
																);
																writeLeaves(combinator, next);
															}}
															value={leaf.operator}
														>
															{RULE_OPERATORS.map((op) => (
																<option key={op} value={op}>
																	{op}
																</option>
															))}
														</select>
														{needsValue && (
															<input
																aria-label={`${label} value ${leafIdx + 1}`}
																className={`${INPUT_CLASS} h-7 text-[11px]`}
																onChange={(event) => {
																	const rawVal = event.currentTarget.value;
																	const parsed =
																		rawVal === 'true'
																			? true
																			: rawVal === 'false'
																				? false
																				: rawVal !== '' && !Number.isNaN(Number(rawVal)) && /^[+-]?\d+(\.\d+)?$/.test(rawVal)
																					? Number(rawVal)
																					: rawVal;
																	const next = leaves.map((l, i) =>
																		i === leafIdx ? { ...l, value: parsed } : l,
																	);
																	writeLeaves(combinator, next);
																}}
																placeholder="Value"
																type="text"
																value={leaf.value === undefined || leaf.value === null ? '' : String(leaf.value)}
															/>
														)}
													</div>
												</div>
											);
										})}
									</div>
								);
							})
						)}
					</div>
				)}
			</div>
		</aside>
	);
}
