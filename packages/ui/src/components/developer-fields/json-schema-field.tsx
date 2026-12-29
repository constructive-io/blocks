'use client';

import * as React from 'react';
import {
	ChevronDown,
	ChevronRight,
	Copy,
	MoreHorizontal,
	Plus,
	Trash2,
} from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Checkbox } from '../checkbox';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '../dropdown-menu';
import { IconButton } from '../field-primitives';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../select';

export const JSON_SCHEMA_PROPERTY_TYPES = [
	'string',
	'integer',
	'number',
	'boolean',
	'object',
	'array',
] as const;

export type JsonSchemaPropertyType = (typeof JSON_SCHEMA_PROPERTY_TYPES)[number];

export interface JsonSchemaProperty {
	id: string;
	name: string;
	type: JsonSchemaPropertyType;
	required: boolean;
	properties?: JsonSchemaProperty[];
}

export interface JsonSchemaFieldProps {
	value?: JsonSchemaProperty[];
	defaultValue?: JsonSchemaProperty[];
	onChange?: (value: JsonSchemaProperty[]) => void;
	defaultExpanded?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_PROPERTIES: JsonSchemaProperty[] = [];

function nextPropId(): string {
	return `prop-${Math.random().toString(36).slice(2, 9)}`;
}

const TYPE_BADGE: Record<
	JsonSchemaPropertyType,
	{ glyph: string; className: string }
> = {
	string: {
		glyph: 'T',
		className: 'bg-info/14 text-info dark:bg-info/20',
	},
	integer: {
		glyph: '#',
		className: 'bg-violet-500/14 text-violet-600 dark:bg-violet-500/22 dark:text-violet-300',
	},
	number: {
		glyph: '#',
		className: 'bg-violet-500/14 text-violet-600 dark:bg-violet-500/22 dark:text-violet-300',
	},
	object: {
		glyph: '{}',
		className: 'bg-success/15 text-success dark:bg-success/22',
	},
	boolean: {
		glyph: '±',
		className: 'bg-warning/16 text-warning-foreground dark:bg-warning/22',
	},
	array: {
		glyph: '[]',
		className: 'bg-sky-500/14 text-sky-600 dark:bg-sky-500/22 dark:text-sky-300',
	},
};

function TypeBadge({ type }: { type: JsonSchemaPropertyType }) {
	const meta = TYPE_BADGE[type];
	return (
		<span
			data-slot="json-schema-type-badge"
			aria-hidden="true"
			className={cn(
				'grid size-6 shrink-0 place-items-center rounded-md font-mono text-[11px] font-semibold leading-none',
				meta.className,
			)}
		>
			{meta.glyph}
		</span>
	);
}

interface FlattenedRow {
	prop: JsonSchemaProperty;
	depth: number;
	path: string[];
	isContainer: boolean;
	isExpanded: boolean;
}

function flattenProperties(
	list: JsonSchemaProperty[],
	expandedMap: Record<string, boolean>,
	defaultExpanded: boolean,
	depth = 0,
	parentPath: string[] = [],
): FlattenedRow[] {
	const rows: FlattenedRow[] = [];
	for (const prop of list) {
		const isContainer = prop.type === 'object' || prop.type === 'array';
		const isExpanded = expandedMap[prop.id] ?? defaultExpanded;
		const path = [...parentPath, prop.id];
		rows.push({ prop, depth, path, isContainer, isExpanded });
		if (isContainer && isExpanded && depth < 3 && prop.properties?.length) {
			rows.push(...flattenProperties(prop.properties, expandedMap, defaultExpanded, depth + 1, path));
		}
	}
	return rows;
}

function updateByPath(
	list: JsonSchemaProperty[],
	path: string[],
	updater: (prop: JsonSchemaProperty) => JsonSchemaProperty,
): JsonSchemaProperty[] {
	const [head, ...rest] = path;
	return list.map((item) => {
		if (item.id !== head) return item;
		if (rest.length === 0) return updater(item);
		return {
			...item,
			properties: updateByPath(item.properties ?? [], rest, updater),
		};
	});
}

function removeByPath(list: JsonSchemaProperty[], path: string[]): JsonSchemaProperty[] {
	const [head, ...rest] = path;
	if (rest.length === 0) {
		return list.filter((item) => item.id !== head);
	}
	return list.map((item) =>
		item.id === head
			? { ...item, properties: removeByPath(item.properties ?? [], rest) }
			: item,
	);
}

function uniqueCopyName(baseName: string, siblings: JsonSchemaProperty[]): string {
	if (!baseName) return '';
	const used = new Set(siblings.map((item) => item.name));
	let candidate = `${baseName}_copy`;
	let suffix = 2;
	while (used.has(candidate)) {
		candidate = `${baseName}_copy_${suffix}`;
		suffix += 1;
	}
	return candidate;
}

function cloneWithFreshIds(prop: JsonSchemaProperty): JsonSchemaProperty {
	return {
		...prop,
		id: nextPropId(),
		...(prop.properties ? { properties: prop.properties.map(cloneWithFreshIds) } : {}),
	};
}

function duplicateByPath(list: JsonSchemaProperty[], path: string[]): JsonSchemaProperty[] {
	const [head, ...rest] = path;
	if (rest.length === 0) {
		const idx = list.findIndex((item) => item.id === head);
		if (idx < 0) return list;
		const original = list[idx]!;
		const copy: JsonSchemaProperty = {
			...cloneWithFreshIds(original),
			name: uniqueCopyName(original.name, list),
		};
		const next = [...list];
		next.splice(idx + 1, 0, copy);
		return next;
	}
	return list.map((item) =>
		item.id === head
			? { ...item, properties: duplicateByPath(item.properties ?? [], rest) }
			: item,
	);
}

function nextFieldName(siblings: JsonSchemaProperty[]): string {
	const used = new Set(siblings.map((item) => item.name));
	let idx = siblings.length + 1;
	while (used.has(`field_${idx}`)) {
		idx += 1;
	}
	return `field_${idx}`;
}

function toJsonSchemaObject(list: JsonSchemaProperty[]): Record<string, unknown> {
	const propsObj: Record<string, unknown> = {};
	const requiredSet = new Set<string>();
	for (const item of list) {
		if (!item.name) continue;
		if (item.required) requiredSet.add(item.name);
		if (item.type === 'object') {
			propsObj[item.name] = toJsonSchemaObject(item.properties ?? []);
		} else if (item.type === 'array') {
			propsObj[item.name] = {
				type: 'array',
				...(item.properties?.length
					? { items: toJsonSchemaObject(item.properties) }
					: {}),
			};
		} else {
			propsObj[item.name] = { type: item.type };
		}
	}
	const required = Array.from(requiredSet);
	return {
		type: 'object',
		properties: propsObj,
		...(required.length > 0 ? { required } : {}),
	};
}

const SUPPORTED_OBJECT_KEYS = new Set(['type', 'properties', 'required']);
const SUPPORTED_ARRAY_KEYS = new Set(['type', 'items']);
const SUPPORTED_LEAF_KEYS = new Set(['type']);

function fromJsonSchemaObject(
	schema: unknown,
): { properties: JsonSchemaProperty[]; error: null } | { properties: null; error: string } {
	if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
		return { properties: null, error: 'Schema must be a JSON object.' };
	}
	const record = schema as Record<string, unknown>;
	for (const key of Object.keys(record)) {
		if (!SUPPORTED_OBJECT_KEYS.has(key)) {
			return {
				properties: null,
				error: `Unsupported schema keyword "${key}". Only type, properties, items, and required are supported.`,
			};
		}
	}
	const rawProps = record.properties;
	if (!rawProps || typeof rawProps !== 'object' || Array.isArray(rawProps)) {
		return { properties: null, error: 'Schema must be an object with a "properties" map.' };
	}
	const requiredSet = new Set(
		Array.isArray(record.required)
			? record.required.filter((entry): entry is string => typeof entry === 'string')
			: [],
	);
	const result: JsonSchemaProperty[] = [];
	for (const [name, def] of Object.entries(rawProps as Record<string, unknown>)) {
		if (!def || typeof def !== 'object' || Array.isArray(def)) {
			return { properties: null, error: `Property "${name}" must be a schema object.` };
		}
		const defObj = def as Record<string, unknown>;
		const rawType = typeof defObj.type === 'string' ? defObj.type : 'string';
		if (!(JSON_SCHEMA_PROPERTY_TYPES as readonly string[]).includes(rawType)) {
			return { properties: null, error: `Unsupported type "${rawType}" on property "${name}".` };
		}
		const type = rawType as JsonSchemaPropertyType;
		const allowedKeys =
			type === 'object'
				? SUPPORTED_OBJECT_KEYS
				: type === 'array'
					? SUPPORTED_ARRAY_KEYS
					: SUPPORTED_LEAF_KEYS;
		for (const key of Object.keys(defObj)) {
			if (!allowedKeys.has(key)) {
				return {
					properties: null,
					error: `Unsupported keyword "${key}" on property "${name}". Only type, properties, items, and required are supported.`,
				};
			}
		}

		let nested: JsonSchemaProperty[] | undefined;
		if (type === 'object') {
			if (defObj.properties !== undefined) {
				const child = fromJsonSchemaObject(defObj);
				if (child.error !== null) return child;
				nested = child.properties;
			} else {
				nested = [];
			}
		} else if (type === 'array' && defObj.items !== undefined) {
			const child = fromJsonSchemaObject(defObj.items);
			if (child.error !== null) {
				return {
					properties: null,
					error: `Array property "${name}" items must be an object schema with "properties".`,
				};
			}
			nested = child.properties;
		}
		result.push({
			id: nextPropId(),
			name,
			type,
			required: requiredSet.has(name),
			...(nested ? { properties: nested } : {}),
		});
	}
	return { properties: result, error: null };
}

export function JsonSchemaField({
	value,
	defaultValue = DEFAULT_PROPERTIES,
	onChange,
	defaultExpanded = true,
	disabled = false,
	readOnly = false,
	id,
	className,
}: JsonSchemaFieldProps) {
	const [properties, setProperties] = useControllableState<JsonSchemaProperty[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [mode, setMode] = React.useState<'builder' | 'json'>('builder');
	const [expandedContainers, setExpandedContainers] = React.useState<Record<string, boolean>>({});
	const [jsonDraft, setJsonDraft] = React.useState('');
	const [jsonError, setJsonError] = React.useState<string | null>(null);

	const rows = React.useMemo(
		() => flattenProperties(properties, expandedContainers, defaultExpanded),
		[defaultExpanded, properties, expandedContainers],
	);

	const switchMode = (nextMode: 'builder' | 'json') => {
		if (nextMode === mode) return;
		if (nextMode === 'json' && !jsonError) {
			setJsonDraft(JSON.stringify(toJsonSchemaObject(properties), null, 2));
		}
		setMode(nextMode);
	};

	const handleJsonChange = (nextText: string) => {
		setJsonDraft(nextText);
		try {
			const parsed = JSON.parse(nextText);
			const converted = fromJsonSchemaObject(parsed);
			if (converted.error !== null) {
				setJsonError(converted.error);
				return;
			}
			setJsonError(null);
			setProperties(converted.properties);
		} catch {
			setJsonError('Invalid JSON syntax.');
		}
	};

	const updateFromBuilder = (next: JsonSchemaProperty[]) => {
		if (jsonError) setJsonError(null);
		setProperties(next);
	};

	const addRootProperty = () => {
		updateFromBuilder([
			...properties,
			{
				id: nextPropId(),
				name: nextFieldName(properties),
				type: 'string',
				required: false,
			},
		]);
	};

	const addNestedProperty = (path: string[]) => {
		updateFromBuilder(
			updateByPath(properties, path, (prop) => {
				const existing = prop.properties ?? [];
				return {
					...prop,
					properties: [
						...existing,
						{
							id: nextPropId(),
							name: nextFieldName(existing),
							type: 'string',
							required: false,
						},
					],
				};
			}),
		);
		const parentId = path[path.length - 1];
		if (parentId) {
			setExpandedContainers((prev) => ({ ...prev, [parentId]: true }));
		}
	};

	return (
		<div
			id={id}
			role="group"
			data-slot="json-schema-field"
			className={cn(
				'grid gap-0 text-sm',
				disabled && 'opacity-64',
				className,
			)}
		>
			<div
				data-slot="json-schema-toolbar"
				className="mb-2 flex items-center justify-end"
			>
				<div
					role="tablist"
					aria-label="JSON Schema editor mode"
					className="inline-flex items-center rounded-lg border border-border/80 bg-muted/60 p-0.5 dark:bg-muted/35"
				>
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'builder'}
						disabled={disabled}
						onClick={() => switchMode('builder')}
						className={cn(
							'h-6.5 cursor-pointer rounded-md px-2.5 text-xs font-medium leading-none transition-colors outline-none',
							mode === 'builder'
								? 'bg-background text-foreground shadow-2xs'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						Builder
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'json'}
						disabled={disabled}
						onClick={() => switchMode('json')}
						className={cn(
							'h-6.5 cursor-pointer rounded-md px-2.5 text-xs font-medium leading-none transition-colors outline-none',
							mode === 'json'
								? 'bg-background text-foreground shadow-2xs'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						JSON
					</button>
				</div>
			</div>

			{mode === 'json' ? (
				<div data-slot="json-schema-json-editor" className="grid gap-2">
					<textarea
						aria-label="JSON Schema source"
						aria-invalid={Boolean(jsonError) || undefined}
						spellCheck={false}
						rows={8}
						disabled={disabled}
						readOnly={readOnly}
						value={jsonDraft}
						onChange={(event) => handleJsonChange(event.target.value)}
						className="w-full resize-y rounded-lg border border-input bg-muted/30 p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
					/>
					{jsonError && (
						<p role="alert" className="text-xs text-destructive">
							{jsonError}
						</p>
					)}
				</div>
			) : (
				<>
					<div
						data-slot="json-schema-header"
						className="grid grid-cols-[minmax(0,1.2fr)_minmax(7rem,0.95fr)_4.25rem_2rem] items-center gap-2 border-b border-border/75 pb-2 text-xs font-medium text-muted-foreground"
					>
						<div className="px-1">Property</div>
						<div className="px-1.5">Type</div>
						<div className="text-center">Required</div>
						<div aria-hidden="true" />
					</div>

					<div data-slot="json-schema-rows" className="divide-y divide-border/70">
						{rows.length === 0 ? (
							<div className="flex h-11 items-center px-1 text-xs text-muted-foreground">
								No properties defined
							</div>
						) : (
							rows.map(({ prop, depth, path, isContainer, isExpanded }) => (
								<div
									key={prop.id}
									data-slot="json-schema-row"
									data-depth={depth}
									className="grid min-h-11 grid-cols-[minmax(0,1.2fr)_minmax(7rem,0.95fr)_4.25rem_2rem] items-center gap-2 py-1"
								>
									<div
										className="relative flex min-w-0 items-center"
										style={{ paddingLeft: `${depth * 20}px` }}
									>
										{depth > 0 ? (
											<span
												data-slot="json-schema-tree-elbow"
												aria-hidden="true"
												className="mr-1.5 inline-block h-5 w-3.5 shrink-0 -translate-y-2 rounded-bl-[3px] border-b border-l border-muted-foreground/35 dark:border-muted-foreground/45"
											/>
										) : isContainer ? (
											<IconButton
												size="xs"
												variant="ghost"
												disabled={disabled}
												aria-label={isExpanded ? `Collapse ${prop.name}` : `Expand ${prop.name}`}
												onClick={() =>
													setExpandedContainers((prev) => ({
														...prev,
														[prop.id]: !isExpanded,
													}))
												}
												className="mr-0.5 size-5 shrink-0"
											>
												{isExpanded ? (
													<ChevronDown className="size-3.5" strokeWidth={1.75} />
												) : (
													<ChevronRight className="size-3.5" strokeWidth={1.75} />
												)}
											</IconButton>
										) : (
											<span className="mr-0.5 inline-block w-5 shrink-0" aria-hidden="true" />
										)}

										{depth > 0 && isContainer && (
											<IconButton
												size="xs"
												variant="ghost"
												disabled={disabled}
												aria-label={isExpanded ? `Collapse ${prop.name}` : `Expand ${prop.name}`}
												onClick={() =>
													setExpandedContainers((prev) => ({
														...prev,
														[prop.id]: !isExpanded,
													}))
												}
												className="mr-0.5 size-5 shrink-0"
											>
												{isExpanded ? (
													<ChevronDown className="size-3.5" strokeWidth={1.75} />
												) : (
													<ChevronRight className="size-3.5" strokeWidth={1.75} />
												)}
											</IconButton>
										)}

										<input
											type="text"
											spellCheck={false}
											aria-label="Property name"
											placeholder="property"
											value={prop.name}
											disabled={disabled}
											readOnly={readOnly}
											onChange={(event) =>
												updateFromBuilder(
													updateByPath(properties, path, (item) => ({
														...item,
														name: event.target.value,
													})),
												)
											}
											className={cn(
												'h-9 w-full min-w-0 rounded-lg border border-transparent bg-transparent px-1 font-mono text-[13px] font-medium leading-none text-foreground outline-none transition-[border-color,box-shadow]',
												'placeholder:text-muted-foreground/60',
												'focus-visible:border-info focus-visible:bg-background focus-visible:px-2 focus-visible:ring-2 focus-visible:ring-info/20',
												'disabled:cursor-not-allowed',
											)}
										/>
									</div>

									<div className="min-w-0">
										<Select
											value={prop.type}
											onValueChange={(nextType) =>
												updateFromBuilder(
													updateByPath(properties, path, (item) => {
														const typed = nextType as JsonSchemaPropertyType;
														return {
															...item,
															type: typed,
															properties:
																typed === 'object' || typed === 'array'
																	? item.properties ?? []
																	: item.properties,
														};
													}),
												)
											}
											disabled={disabled || readOnly}
										>
											<SelectTrigger
												aria-label={`Type for ${prop.name || 'property'}`}
												className="h-9 min-h-9 w-full min-w-0 border-0 bg-transparent px-1.5 text-[13px] shadow-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/25 dark:bg-transparent"
											>
												<span className="flex min-w-0 items-center gap-2">
													<TypeBadge type={prop.type} />
													<span className="truncate font-normal text-foreground">{prop.type}</span>
												</span>
											</SelectTrigger>
											<SelectContent>
												{JSON_SCHEMA_PROPERTY_TYPES.map((typeOption) => (
													<SelectItem key={typeOption} value={typeOption}>
														<span className="flex items-center gap-2">
															<TypeBadge type={typeOption} />
															<span>{typeOption}</span>
														</span>
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</div>

									<div className="flex items-center justify-center">
										<Checkbox
											checked={prop.required}
											disabled={disabled || readOnly}
											aria-label={`Required for ${prop.name || 'property'}`}
											onCheckedChange={(checked) =>
												updateFromBuilder(
													updateByPath(properties, path, (item) => ({
														...item,
														required: Boolean(checked),
													})),
												)
											}
											className="size-4.5 sm:size-4.5 [&_[data-slot=checkbox-control]]:size-4.5 [&_[data-slot=checkbox-control]]:sm:size-4.5 [&_[data-slot=checkbox-indicator]]:size-4.5 [&_[data-slot=checkbox-indicator]]:sm:size-4.5 [&_[data-slot=checkbox-indicator]]:data-checked:bg-info"
										/>
									</div>

									<div className="flex items-center justify-center">
										{!readOnly && (
											<DropdownMenu>
												<DropdownMenuTrigger asChild>
													<IconButton
														size="sm"
														variant="ghost"
														disabled={disabled}
														aria-label={`Actions for ${prop.name || 'property'}`}
													>
														<MoreHorizontal className="size-4" strokeWidth={1.75} />
													</IconButton>
												</DropdownMenuTrigger>
												<DropdownMenuContent align="end">
													{isContainer && depth < 3 && (
														<DropdownMenuItem onClick={() => addNestedProperty(path)}>
															<Plus className="size-4" strokeWidth={1.75} />
															<span>Add nested property</span>
														</DropdownMenuItem>
													)}
													<DropdownMenuItem
														onClick={() => updateFromBuilder(duplicateByPath(properties, path))}
													>
														<Copy className="size-4" strokeWidth={1.75} />
														<span>Duplicate</span>
													</DropdownMenuItem>
													<DropdownMenuSeparator />
													<DropdownMenuItem
														variant="destructive"
														onClick={() => updateFromBuilder(removeByPath(properties, path))}
													>
														<Trash2 className="size-4" strokeWidth={1.75} />
														<span>Remove</span>
													</DropdownMenuItem>
												</DropdownMenuContent>
											</DropdownMenu>
										)}
									</div>
								</div>
							))
						)}
					</div>

					{!readOnly && (
						<div className="border-t border-border/75 pt-2">
							<button
								type="button"
								disabled={disabled}
								onClick={addRootProperty}
								className={cn(
									'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-1 text-sm font-medium text-info outline-none transition-colors',
									'hover:not-disabled:bg-info/10 hover:not-disabled:px-2',
									'focus-visible:ring-2 focus-visible:ring-ring/35',
									'disabled:cursor-not-allowed disabled:opacity-50',
								)}
							>
								<Plus className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
								<span>Add property</span>
							</button>
						</div>
					)}
				</>
			)}
		</div>
	);
}
