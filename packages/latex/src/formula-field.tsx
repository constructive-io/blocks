'use client';

import { Field } from '@constructive-io/ui';
import { useBlockField, type BlockProps } from 'blocks-renderer';
import { useId, useState } from 'react';

import { FormulaPreview } from './preview';
import { readFormula } from './value';

export function LatexFormulaField({ props }: BlockProps) {
	const { value, error: fieldError, setValue, mode } = useBlockField(props.name, props.fieldBindings);
	const [showMacros, setShowMacros] = useState(false);
	const id = useId();

	if (props.hidden) return null;
	const label = props.label ?? props.name ?? 'LaTeX source';
	const error = fieldError ?? (typeof props.error === 'string' ? props.error : undefined);
	const formula = readFormula(value);
	const macros = Object.entries(formula.macros ?? {});

	return (
		<Field
			label={label}
			htmlFor={showMacros ? undefined : id}
			description={props.description}
			descriptionId={id + '-description'}
			error={error}
			errorId={id + '-error'}
			required={props.required}
			className={typeof props.className === 'string' ? props.className : undefined}
		>
			<div className="space-y-2">
				<div aria-label="LaTeX authoring tools" role="group" className="flex w-fit gap-1 rounded-md border border-border bg-muted p-1">
					{['Source', 'Macros'].map((tab) => (
						<button
							key={tab}
							type="button"
							aria-pressed={showMacros === (tab === 'Macros')}
							className="rounded px-2 py-1 text-xs text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground"
							onClick={() => setShowMacros(tab === 'Macros')}
						>
							{tab}
						</button>
					))}
				</div>
				{showMacros ? (
					<div className="space-y-2 rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
						{macros.length ? (
							<ul className="space-y-1 break-all font-mono">
								{macros.map(([name, replacement]) => (
									<li key={name}>{'\\' + name.replace(/^\\/, '') + ' → ' + replacement}</li>
								))}
							</ul>
						) : <p>No custom macros configured.</p>}
						<p>Use <code>{'\\slider'}</code> inside a PSTricks picture to add an interactive control.</p>
					</div>
				) : (
					<textarea
						id={id}
						name={props.name}
						aria-describedby={[props.description && id + '-description', error && id + '-error'].filter(Boolean).join(' ') || undefined}
						aria-invalid={Boolean(error)}
						aria-required={props.required}
						className="min-h-28 w-full resize-y rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground"
						disabled={props.disabled || mode === 'edit'}
						readOnly={Boolean(props.readOnly)}
						placeholder={props.placeholder}
						value={formula.source}
						onChange={(event) => {
							const source = event.currentTarget.value;
							setValue(props.storage === 'object' || (value && typeof value === 'object') ? { ...formula, source } : source);
						}}
					/>
				)}
				<FormulaPreview formula={formula} />
			</div>
		</Field>
	);
}
