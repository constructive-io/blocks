'use client';

import * as React from 'react';
import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Checkbox } from '../checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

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
	id?: string;
	className?: string;
}

const DEFAULT_PROPERTIES: JsonSchemaProperty[] = [];

function nextPropId(): string {
	return `prop-${Math.random().toString(36).slice(2, 9)}`;
}

interface TreeBranchProps {
	properties: JsonSchemaProperty[];
	onChange: (next: JsonSchemaProperty[]) => void;
	disabled: boolean;
	depth: number;
}

function JsonSchemaPropertyList({ properties, onChange, disabled, depth }: TreeBranchProps) {
	const [expandedObjects, setExpandedObjects] = React.useState<Record<string, boolean>>({});

	const updateProp = (propId: string, patch: Partial<JsonSchemaProperty>) => {
		onChange(
			properties.map((prop) => {
				if (prop.id !== propId) return prop;
				const updated = { ...prop, ...patch };
				if (patch.type === 'object' && !updated.properties) {
					updated.properties = [];
				}
				return updated;
			}),
		);
	};

	const removeProp = (propId: string) => {
		onChange(properties.filter((prop) => prop.id !== propId));
	};

	const addProp = () => {
		const usedNames = new Set(properties.map((item) => item.name));
		let nextIndex = properties.length + 1;
		while (usedNames.has(`field_${nextIndex}`)) {
			nextIndex += 1;
		}
		onChange([
			...properties,
			{ id: nextPropId(), name: `field_${nextIndex}`, type: 'string', required: false },
		]);
	};

	return (
		<div className="relative ml-2.5 border-l border-border pl-4">
			<div className="grid gap-2.5 py-1.5">
				{properties.map((prop) => {
					const isObject = prop.type === 'object';
					const isNestedOpen = expandedObjects[prop.id] ?? true;

					return (
						<div key={prop.id} data-slot="json-schema-property" className="relative grid gap-2">
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -left-4 top-5 h-px w-3 bg-border"
							/>

							<div className="flex items-center gap-2">
								{isObject && (
									<button
										type="button"
										disabled={disabled}
										aria-label={isNestedOpen ? `Collapse ${prop.name}` : `Expand ${prop.name}`}
										onClick={() =>
											setExpandedObjects((prev) => ({ ...prev, [prop.id]: !isNestedOpen }))
										}
										className="inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
									>
										{isNestedOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
									</button>
								)}

								<input
									type="text"
									spellCheck={false}
									aria-label="Property name"
									placeholder="property"
									value={prop.name}
									disabled={disabled}
									onChange={(event) => updateProp(prop.id, { name: event.target.value })}
									className={cn(
										'h-10 w-[5.75rem] min-w-0 shrink rounded-lg border border-border bg-muted/65 px-2.5 font-mono text-xs font-medium text-foreground outline-none transition-[border-color,box-shadow]',
										'hover:not-disabled:not-focus-visible:border-foreground/25',
										'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
										'disabled:cursor-not-allowed disabled:opacity-64',
										'dark:bg-muted/45',
									)}
								/>

								<Select
									value={prop.type}
									onValueChange={(nextType) =>
										updateProp(prop.id, { type: nextType as JsonSchemaPropertyType })
									}
									disabled={disabled}
								>
									<SelectTrigger
										aria-label={`Type for ${prop.name || 'property'}`}
										className="h-10 w-[6.5rem] min-w-0 shrink-0 rounded-lg"
									>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{JSON_SCHEMA_PROPERTY_TYPES.map((typeOption) => (
											<SelectItem key={typeOption} value={typeOption}>
												{typeOption}
											</SelectItem>
										))}
									</SelectContent>
								</Select>

								<label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-foreground select-none">
									<Checkbox
										checked={prop.required}
										disabled={disabled}
										aria-label={`Required for ${prop.name || 'property'}`}
										onCheckedChange={(checked) => updateProp(prop.id, { required: Boolean(checked) })}
										className="[&_[data-slot=checkbox-indicator]]:data-checked:bg-info"
									/>
									<span>required</span>
								</label>

								<button
									type="button"
									disabled={disabled}
									aria-label={`Remove property ${prop.name || 'property'}`}
									onClick={() => removeProp(prop.id)}
									className={cn(
										'ml-auto inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors',
										'hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50',
										'disabled:pointer-events-none disabled:opacity-50',
									)}
								>
									<X className="size-3.5" />
								</button>
							</div>

							{isObject && isNestedOpen && depth < 3 && (
								<JsonSchemaPropertyList
									properties={prop.properties ?? []}
									onChange={(nested) => updateProp(prop.id, { properties: nested })}
									disabled={disabled}
									depth={depth + 1}
								/>
							)}
						</div>
					);
				})}

				<div>
					<button
						type="button"
						disabled={disabled}
						onClick={addProp}
						className={cn(
							'inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground outline-none transition-colors',
							'hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
							'disabled:pointer-events-none disabled:opacity-50',
						)}
					>
						<Plus className="size-3.5" aria-hidden="true" />
						<span>Add property</span>
					</button>
				</div>
			</div>
		</div>
	);
}

export function JsonSchemaField({
	value,
	defaultValue = DEFAULT_PROPERTIES,
	onChange,
	defaultExpanded = true,
	disabled = false,
	id,
	className,
}: JsonSchemaFieldProps) {
	const [properties, setProperties] = useControllableState<JsonSchemaProperty[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [expanded, setExpanded] = React.useState(defaultExpanded);

	return (
		<div
			id={id}
			role="group"
			data-slot="json-schema-field"
			className={cn('grid gap-1 text-sm', className)}
		>
			<button
				type="button"
				aria-expanded={expanded}
				onClick={() => setExpanded((prev) => !prev)}
				className="inline-flex w-fit items-center gap-1.5 rounded-md px-1 py-0.5 font-mono text-sm text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
			>
				{expanded ? (
					<ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
				) : (
					<ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
				)}
				{expanded ? (
					<span>{'{'}</span>
				) : (
					<span>
						{'{ '}
						{properties.length} {properties.length === 1 ? 'property' : 'properties'}
						{' }'}
					</span>
				)}
			</button>

			{expanded && (
				<>
					<JsonSchemaPropertyList
						properties={properties}
						onChange={setProperties}
						disabled={disabled}
						depth={0}
					/>
					<div className="px-1 font-mono text-sm text-foreground">{'}'}</div>
				</>
			)}
		</div>
	);
}
