'use client';

import type { ReactFormFieldRegistry } from 'blocks-renderer';
import type { FormFieldColumnSpec, UIDocument } from 'blocks-schema';
import { blocksToMetaColumns, blocksToMetaTable, metaColumnsToSql, type MetaTable } from 'meta-to-blocks';
import { useMemo, useState } from 'react';

import { CheckIcon, CopyIcon, DatabaseIcon } from './icons';
import type { BuilderValidationIssue } from './operations';

export interface FormBuilderTablePreviewProps {
	document: UIDocument;
	boundTable?: MetaTable | null;
	schemaName?: string;
	pluginRegistry?: ReactFormFieldRegistry;
	issues: readonly BuilderValidationIssue[];
	onGenerateTable?: (table: MetaTable, columns: FormFieldColumnSpec[]) => void;
}

export function FormBuilderTablePreview({
	document,
	boundTable,
	schemaName,
	pluginRegistry,
	issues,
	onGenerateTable,
}: FormBuilderTablePreviewProps) {
	const [copied, setCopied] = useState<'sql' | 'meta' | null>(null);
	const [codeView, setCodeView] = useState<'sql' | 'meta'>('sql');

	const rawColumns = useMemo(() => blocksToMetaColumns(document, pluginRegistry), [document, pluginRegistry]);
	const table = useMemo(
		() => blocksToMetaTable(document, { schemaName, baseTable: boundTable, fieldRegistry: pluginRegistry }),
		[document, schemaName, boundTable, pluginRegistry],
	);
	const columns = useMemo<FormFieldColumnSpec[]>(() => {
		const byName = new Map(rawColumns.map((col) => [col.name, col]));
		return (table.fields ?? [])
			.filter((field): field is NonNullable<typeof field> => Boolean(field))
			.map((field) => {
				const raw = byName.get(field.name);
				return {
					name: field.columnName ?? field.name,
					pgType: field.type?.pgType ?? raw?.pgType ?? 'text',
					isArray: Boolean(field.type?.isArray ?? raw?.isArray),
					nullable: !field.isNotNull,
					...(raw?.defaultValue !== undefined ? { defaultValue: raw.defaultValue } : {}),
				};
			});
	}, [rawColumns, table.fields]);
	const sql = useMemo(
		() => metaColumnsToSql(table.name, columns, table.schemaName ?? undefined),
		[table.name, table.schemaName, columns],
	);
	const metaJson = useMemo(() => JSON.stringify(table, null, 2), [table]);

	function handleCopy(kind: 'sql' | 'meta') {
		const text = kind === 'sql' ? sql : metaJson;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(text);
		}
		setCopied(kind);
		setTimeout(() => setCopied(null), 1500);
	}

	return (
		<div className="min-h-0 flex-1 overflow-y-auto bg-muted/25 p-4 sm:p-6">
			<div className="mx-auto w-full max-w-4xl space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 shadow-xs">
					<div className="flex items-center gap-3">
						<div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
							<DatabaseIcon size={16} />
						</div>
						<div>
							<h2 className="text-sm font-semibold text-foreground">
								Generated Table:{' '}
								<span className="font-mono">
									{table.schemaName ? `${table.schemaName}.` : ''}
									{table.name}
								</span>
							</h2>
							<p className="text-xs text-muted-foreground">
								Derived live from column-bound Table Fields ({table.fields?.length ?? 0}{' '}
								{(table.fields?.length ?? 0) === 1 ? 'column' : 'columns'}). Layout &amp; Decorative blocks are excluded.
							</p>
						</div>
					</div>
					{onGenerateTable && (
						<button
							className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
							disabled={(table.fields?.length ?? 0) === 0}
							onClick={() => onGenerateTable(table, columns)}
							type="button"
						>
							Create Table
						</button>
					)}
				</div>

				{issues.length > 0 && (
					<div className="space-y-1 rounded-xl border border-border bg-background p-3">
						<p className="text-xs font-semibold text-foreground">Schema Checks</p>
						{issues.map((issue, idx) => (
							<p className="text-xs text-muted-foreground" key={idx}>
								<span className="mr-1.5 font-mono uppercase text-foreground">[{issue.severity}]</span>
								{issue.message}
							</p>
						))}
					</div>
				)}

				{/* Column table */}
				<div className="overflow-hidden rounded-xl border border-border bg-background shadow-xs">
					<div className="border-b border-border px-4 py-2.5 text-xs font-semibold text-foreground">
						Columns
					</div>
					{(table.fields?.length ?? 0) === 0 ? (
						<p className="p-6 text-center text-xs text-muted-foreground">
							No columns yet. Add Table Fields in Build mode to generate database columns.
						</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-left text-xs">
								<thead>
									<tr className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
										<th className="px-4 py-2">Column</th>
										<th className="px-4 py-2">Postgres Type</th>
										<th className="px-4 py-2">Nullable</th>
										<th className="px-4 py-2">Details</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{(table.fields ?? []).map((field) => {
										if (!field) return null;
										const pg = field.type?.pgType ?? 'text';
										const pgFull = field.type?.isArray ? `${pg}[]` : pg;
										const enums = field.enumValues?.values?.filter(Boolean) ?? [];
										return (
											<tr className="hover:bg-muted/20" key={field.name}>
												<td className="px-4 py-2 font-mono font-medium text-foreground">{field.name}</td>
												<td className="px-4 py-2">
													<span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
														{pgFull}
													</span>
												</td>
												<td className="px-4 py-2 font-mono text-[11px] text-muted-foreground">
													{field.isNotNull ? 'NOT NULL' : 'NULL'}
												</td>
												<td className="px-4 py-2 text-muted-foreground">
													{enums.length > 0
														? `Options: ${enums.join(', ')}`
														: field.description ?? '—'}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</div>

				{/* SQL / _meta JSON preview */}
				<div className="overflow-hidden rounded-xl border border-border bg-background shadow-xs">
					<div className="flex items-center justify-between border-b border-border px-3 py-2">
						<div className="flex items-center gap-1 rounded-md bg-muted/60 p-0.5">
							<button
								className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
									codeView === 'sql'
										? 'bg-background text-foreground shadow-xs'
										: 'text-muted-foreground hover:text-foreground'
								}`}
								onClick={() => setCodeView('sql')}
								type="button"
							>
								PostgreSQL DDL
							</button>
							<button
								className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
									codeView === 'meta'
										? 'bg-background text-foreground shadow-xs'
										: 'text-muted-foreground hover:text-foreground'
								}`}
								onClick={() => setCodeView('meta')}
								type="button"
							>
								_meta Table JSON
							</button>
						</div>
						<button
							className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-[11px] font-medium text-foreground hover:bg-muted"
							onClick={() => handleCopy(codeView)}
							type="button"
						>
							{copied === codeView ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
							{copied === codeView ? 'Copied' : 'Copy'}
						</button>
					</div>
					<pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground">
						{codeView === 'sql' ? sql : metaJson}
					</pre>
				</div>
			</div>
		</div>
	);
}
