'use client';

import * as React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Checkbox } from '../checkbox';
import {
	CollectionAddButton,
	IconButton,
	RemoveButton,
	TreeConnector,
	TreeConnectorItem,
} from '../field-primitives';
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
	readOnly?: boolean;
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
	readOnly: boolean;
	depth: number;
	railOffsetPx: number;
}

function JsonSchemaPropertyList({
	properties,
	onChange,
	disabled,
	readOnly,
	depth,
	railOffsetPx,
}: TreeBranchProps) {
	const [expandedContainers, setExpandedContainers] = React.useState<Record<string, boolean>>({});

	const updateProp = (propId: string, patch: Partial<JsonSchemaProperty>) => {
		onChange(
			properties.map((prop) => {
				if (prop.id !== propId) return prop;
				const updated = { ...prop, ...patch };
				if ((patch.type === 'object' || patch.type === 'array') && !updated.properties) {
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

	const hasAddRow = !readOnly;

	return (
		<TreeConnector railOffsetPx={railOffsetPx}>
			{properties.map((prop, index) => {
				const isContainer = prop.type === 'object' || prop.type === 'array';
				const isNestedOpen = expandedContainers[prop.id] ?? true;
				const isLastItem = !hasAddRow && index === properties.length - 1;

				return (
					<TreeConnectorItem
						key={prop.id}
						data-slot="json-schema-property"
						rowCenterPx={22}
						isLast={isLastItem}
						className="grid gap-2"
					>
						<div
							data-slot="json-schema-row"
							className="grid grid-cols-[minmax(4.75rem,1fr)_6.5rem_auto_2rem] items-center gap-2"
						>
							<div className="relative flex h-11 min-w-0 items-center rounded-lg border border-input bg-muted/55 shadow-2xs transition-[border-color,box-shadow] hover:not-has-disabled:not-has-focus-visible:border-foreground/25 has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25 has-focus-visible:shadow-none has-disabled:opacity-64 dark:bg-muted/35">
								{isContainer && (
									<IconButton
										size="xs"
										variant="ghost"
										disabled={disabled}
										aria-label={isNestedOpen ? `Collapse ${prop.name}` : `Expand ${prop.name}`}
										onClick={() =>
											setExpandedContainers((prev) => ({ ...prev, [prop.id]: !isNestedOpen }))
										}
										className="ml-1"
									>
										{isNestedOpen ? (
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
									onChange={(event) => updateProp(prop.id, { name: event.target.value })}
									className={cn(
										'h-full w-full min-w-0 bg-transparent pr-2.5 font-mono text-xs font-medium leading-none text-foreground outline-none placeholder:text-muted-foreground/70',
										isContainer ? 'pl-1' : 'pl-3',
									)}
								/>
							</div>

							<Select
								value={prop.type}
								onValueChange={(nextType) =>
									updateProp(prop.id, { type: nextType as JsonSchemaPropertyType })
								}
								disabled={disabled || readOnly}
							>
								<SelectTrigger
									size="lg"
									aria-label={`Type for ${prop.name || 'property'}`}
									className="h-11 min-h-11 w-full min-w-0 rounded-lg px-2.5 text-sm"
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

							<label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 text-xs text-foreground select-none">
								<Checkbox
									checked={prop.required}
									disabled={disabled || readOnly}
									aria-label={`Required for ${prop.name || 'property'}`}
									onCheckedChange={(checked) => updateProp(prop.id, { required: Boolean(checked) })}
									className="size-4.5 sm:size-4.5 [&_[data-slot=checkbox-control]]:size-4.5 [&_[data-slot=checkbox-control]]:sm:size-4.5 [&_[data-slot=checkbox-indicator]]:size-4.5 [&_[data-slot=checkbox-indicator]]:sm:size-4.5 [&_[data-slot=checkbox-indicator]]:data-checked:bg-info"
								/>
								<span className="leading-none">required</span>
							</label>

							<RemoveButton
								variant="row"
								disabled={disabled || readOnly}
								aria-label={`Remove property ${prop.name || 'property'}`}
								onClick={() => removeProp(prop.id)}
							/>
						</div>

						{isContainer && isNestedOpen && depth < 3 && (
							<JsonSchemaPropertyList
								properties={prop.properties ?? []}
								onChange={(nested) => updateProp(prop.id, { properties: nested })}
								disabled={disabled}
								readOnly={readOnly}
								depth={depth + 1}
								railOffsetPx={12}
							/>
						)}
					</TreeConnectorItem>
				);
			})}

			{hasAddRow && (
				<TreeConnectorItem rowCenterPx={16} isLast showBranch={false}>
					<CollectionAddButton
						variant="inline"
						disabled={disabled}
						onClick={addProp}
						className="-ml-1"
					>
						Add property
					</CollectionAddButton>
				</TreeConnectorItem>
			)}
		</TreeConnector>
	);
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
	const [expanded, setExpanded] = React.useState(defaultExpanded);

	return (
		<div
			id={id}
			role="group"
			data-slot="json-schema-field"
			className={cn('grid gap-0 text-sm', className)}
		>
			<button
				type="button"
				aria-expanded={expanded}
				onClick={() => setExpanded((prev) => !prev)}
				className="inline-flex h-7 w-fit cursor-pointer items-center gap-1 rounded-md px-1 font-mono text-sm leading-none text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40"
			>
				<span className="grid size-4 shrink-0 place-items-center text-muted-foreground" aria-hidden="true">
					{expanded ? (
						<ChevronDown className="size-3.5" strokeWidth={1.75} />
					) : (
						<ChevronRight className="size-3.5" strokeWidth={1.75} />
					)}
				</span>
				{expanded ? (
					<span data-slot="json-schema-open-brace">{'{'}</span>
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
						readOnly={readOnly}
						depth={0}
						railOffsetPx={27}
					/>
					<div
						data-slot="json-schema-close-brace"
						className="inline-flex h-6 items-center gap-1 px-1 font-mono text-sm leading-none text-foreground"
					>
						<span className="size-4 shrink-0" aria-hidden="true" />
						<span>{'}'}</span>
					</div>
				</>
			)}
		</div>
	);
}
