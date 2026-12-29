'use client';

import * as React from 'react';
import { Check } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type MatrixMode = 'single' | 'multiple';

export interface MatrixOption {
	id: string;
	label: string;
	description?: string;
}

export type MatrixValue = Record<string, string | string[]>;

export interface MatrixFieldProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	rows?: readonly MatrixOption[];
	columns?: readonly MatrixOption[];
	/** `'single'` renders one radio per row; `'multiple'` renders checkboxes per row. */
	mode?: MatrixMode;
	value?: MatrixValue;
	defaultValue?: MatrixValue;
	onChange?: (value: MatrixValue) => void;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

const DEFAULT_ROWS: readonly MatrixOption[] = [];
const DEFAULT_COLUMNS: readonly MatrixOption[] = [];
const DEFAULT_VALUE: MatrixValue = {};

function isCellSelected(matrix: MatrixValue, rowId: string, colId: string, mode: MatrixMode): boolean {
	const current = matrix[rowId];
	if (mode === 'multiple') {
		return Array.isArray(current) && current.includes(colId);
	}
	return typeof current === 'string' && current === colId;
}

export function MatrixField({
	rows = DEFAULT_ROWS,
	columns = DEFAULT_COLUMNS,
	mode = 'single',
	value,
	defaultValue = DEFAULT_VALUE,
	onChange,
	placeholder = 'Configure rows and columns to display the matrix',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: MatrixFieldProps) {
	const [matrix, setMatrix] = useControllableState<MatrixValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const groupPrefix = React.useId();
	const locked = disabled || readOnly;

	const selectSingle = (rowId: string, colId: string) => {
		if (locked) return;
		setMatrix({
			...matrix,
			[rowId]: colId,
		});
	};

	const toggleMultiple = (rowId: string, colId: string, checked: boolean) => {
		if (locked) return;
		const existing = Array.isArray(matrix[rowId]) ? (matrix[rowId] as string[]) : [];
		const nextRow = checked
			? existing.includes(colId)
				? existing
				: [...existing, colId]
			: existing.filter((id) => id !== colId);

		const next: MatrixValue = { ...matrix };
		if (nextRow.length === 0) {
			delete next[rowId];
		} else {
			next[rowId] = nextRow;
		}
		setMatrix(next);
	};

	const handleSingleKeyDown = (
		event: React.KeyboardEvent<HTMLButtonElement>,
		rowId: string,
		colIndex: number,
	) => {
		if (locked || columns.length === 0) return;
		let nextIndex = -1;
		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
			nextIndex = (colIndex + 1) % columns.length;
		} else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
			nextIndex = (colIndex - 1 + columns.length) % columns.length;
		} else if (event.key === 'Home') {
			nextIndex = 0;
		} else if (event.key === 'End') {
			nextIndex = columns.length - 1;
		}
		if (nextIndex < 0) return;
		event.preventDefault();
		const nextCol = columns[nextIndex];
		if (!nextCol) return;
		selectSingle(rowId, nextCol.id);
		const group = event.currentTarget.closest('[data-matrix-row]');
		const radios = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
		radios?.[nextIndex]?.focus();
	};

	if (rows.length === 0 || columns.length === 0) {
		return (
			<div
				data-slot="matrix-field"
				data-mode={mode}
				data-empty=""
				className={cn(
					'flex min-h-[5.5rem] w-full items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 py-4 text-center text-sm text-muted-foreground dark:bg-card/30',
					invalid && 'border-destructive/80',
					disabled && 'opacity-64',
					className,
				)}
				{...props}
			>
				{placeholder}
			</div>
		);
	}

	return (
		<div
			data-slot="matrix-field"
			data-mode={mode}
			data-disabled={disabled ? '' : undefined}
			data-readonly={readOnly ? '' : undefined}
			aria-invalid={invalid || undefined}
			className={cn('w-full', disabled && 'opacity-64', className)}
			{...props}
		>
			{/* Desktop / tablet grid table */}
			<div
				className={cn(
					'hidden w-full overflow-x-auto rounded-lg border border-border bg-background sm:block dark:bg-card/40',
					invalid && 'border-destructive/80',
				)}
			>
				<table className="w-full border-collapse text-left">
					<thead>
						<tr className="border-b border-border bg-muted/35 dark:bg-muted/20">
							<th scope="col" className="min-w-[10rem] px-3.5 py-2.5 text-xs font-semibold text-muted-foreground">
								<span className="sr-only">Item</span>
							</th>
							{columns.map((col) => (
								<th
									key={col.id}
									scope="col"
									className="min-w-[4.5rem] px-2.5 py-2.5 text-center text-xs font-semibold text-muted-foreground"
								>
									{col.label}
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{rows.map((row) => {
							const selectedColId =
								mode === 'single' && typeof matrix[row.id] === 'string'
									? (matrix[row.id] as string)
									: null;
							return (
							<tr
								key={row.id}
								data-matrix-row={row.id}
								className="transition-colors hover:bg-muted/25 dark:hover:bg-muted/15"
							>
								<th scope="row" className="px-3.5 py-3 align-middle text-sm font-medium text-foreground">
									<span className="block">{row.label}</span>
									{row.description && (
										<span className="mt-0.5 block text-xs font-normal text-muted-foreground">
											{row.description}
										</span>
									)}
								</th>
								{columns.map((col, colIndex) => {
									const selected = isCellSelected(matrix, row.id, col.id, mode);
									const label = `${row.label}: ${col.label}`;
									const radioTabIndex =
										selected || (!selectedColId && colIndex === 0) ? 0 : -1;
									return (
										<td key={col.id} className="px-2.5 py-3 text-center align-middle">
											<div className="flex items-center justify-center">
												{mode === 'single' ? (
													<button
														type="button"
														role="radio"
														aria-checked={selected}
														aria-label={label}
														name={`${groupPrefix}-${row.id}`}
														tabIndex={radioTabIndex}
														disabled={locked}
														onClick={() => selectSingle(row.id, col.id)}
														onKeyDown={(event) => handleSingleKeyDown(event, row.id, colIndex)}
														className={cn(
															'inline-flex size-4 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
															selected
																? 'border-foreground bg-foreground text-background'
																: 'border-input bg-background hover:border-foreground/50 dark:bg-input/30',
															locked && 'cursor-not-allowed',
														)}
													>
														{selected && <span className="size-1.5 rounded-full bg-current" />}
													</button>
												) : (
													<button
														type="button"
														role="checkbox"
														aria-checked={selected}
														aria-label={label}
														disabled={locked}
														onClick={() => toggleMultiple(row.id, col.id, !selected)}
														className={cn(
															'inline-flex size-4 items-center justify-center rounded-[4px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
															selected
																? 'border-foreground bg-foreground text-background'
																: 'border-input bg-background hover:border-foreground/50 dark:bg-input/30',
															locked && 'cursor-not-allowed',
														)}
													>
														{selected && <Check aria-hidden="true" className="size-3 stroke-[2.5]" />}
													</button>
												)}
											</div>
										</td>
									);
								})}
							</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			{/* Mobile stacked cards */}
			<div
				className={cn(
					'flex flex-col gap-2.5 sm:hidden',
					invalid && 'rounded-lg ring-1 ring-destructive/80 p-1',
				)}
			>
				{rows.map((row) => {
					const selectedColId =
						mode === 'single' && typeof matrix[row.id] === 'string'
							? (matrix[row.id] as string)
							: null;
					return (
					<fieldset
						key={row.id}
						data-matrix-row={row.id}
						className="rounded-lg border border-border bg-background p-3 dark:bg-card/40"
					>
						<legend className="text-sm font-medium text-foreground">{row.label}</legend>
						{row.description && (
							<p className="mt-0.5 text-xs text-muted-foreground">{row.description}</p>
						)}
						<div
							role={mode === 'single' ? 'radiogroup' : undefined}
							aria-label={mode === 'single' ? row.label : undefined}
							className="mt-2.5 flex flex-wrap gap-1.5"
						>
							{columns.map((col, colIndex) => {
								const selected = isCellSelected(matrix, row.id, col.id, mode);
								const radioTabIndex =
									mode === 'single'
										? selected || (!selectedColId && colIndex === 0)
											? 0
											: -1
										: undefined;
								return (
									<button
										key={col.id}
										type="button"
										role={mode === 'single' ? 'radio' : 'checkbox'}
										aria-checked={selected}
										tabIndex={radioTabIndex}
										disabled={locked}
										onClick={() =>
											mode === 'single'
												? selectSingle(row.id, col.id)
												: toggleMultiple(row.id, col.id, !selected)
										}
										onKeyDown={
											mode === 'single'
												? (event) => handleSingleKeyDown(event, row.id, colIndex)
												: undefined
										}
										className={cn(
											'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
											selected
												? 'border-foreground bg-foreground text-background'
												: 'border-border bg-muted/30 text-foreground hover:bg-muted/60',
											locked && 'cursor-not-allowed',
										)}
									>
										{col.label}
									</button>
								);
							})}
						</div>
					</fieldset>
					);
				})}
			</div>
		</div>
	);
}
