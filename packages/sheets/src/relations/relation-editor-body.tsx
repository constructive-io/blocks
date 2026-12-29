'use client';

/**
 * The content of a relation editor, shared by the grid's cell editor and the
 * record panel's relation section: the model's reason when nothing can change,
 * the current links, "Open {table}" for links that need more fields, the
 * picker, the create form, messages, and the "Choose existing" / "Create new" /
 * "Clear link" actions. The host adds its own header and its Save/Cancel footer.
 */
import { useState, type RefObject } from 'react';
import { ChevronDown, ExternalLink, Link, Loader2, Plus, Search, X } from 'lucide-react';

import { Badge } from '@constructive-io/ui/badge';
import { Button } from '@constructive-io/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@constructive-io/ui/popover';

import { cn } from '../utils/cn';
import { RelationCreateForm } from './relation-create-form';
import { relationRecordLabel } from './relation-label';
import { RelationLeadingGlyph, RelationLinkList } from './relation-link-list';
import { RelationPicker } from './relation-picker';
import type { RelationEditor } from './use-relation-editor';

export interface RelationEditorBodyProps {
	editor: RelationEditor;
	/**
	 * 'overlay' (the cell editor): the picker shows at once. 'section' (a record panel
	 * listing several relations): to-one relations render a single-row control with an
	 * inline action menu ("Choose existing", "Create new", "Clear link"); to-many
	 * relations render a bordered list with "Add link" / "Create new" below it. The
	 * search box takes focus when the picker appears.
	 */
	layout?: 'overlay' | 'section';
	/**
	 * Section layout: the host controls whether the picker is open, so it can close it
	 * after a save and give focus back to the trigger button (`toggleRef`). Escape in
	 * the search box closes the picker.
	 */
	picker?: {
		open: boolean;
		setOpen: (open: boolean) => void;
		toggleRef: RefObject<HTMLButtonElement | null>;
	};
}

export function RelationEditorBody({ editor, layout = 'overlay', picker }: RelationEditorBodyProps) {
	const [creating, setCreating] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);
	const [ownPickerOpen, setOwnPickerOpen] = useState(layout === 'overlay');
	const showPicker = picker ? picker.open : ownPickerOpen;
	const setPickerOpen = picker ? picker.setOpen : setOwnPickerOpen;
	const { relation, capability, editable, selection, saving, create } = editor;
	const isList = relation.kind === 'hasMany' || relation.kind === 'manyToMany';
	const singleRow = layout === 'section' && !isList;
	const hasLink = selection.pending.some((link) => link.state !== 'removed');
	// A to-one relation with a link replaces it; a hasOne whose link must stay cannot be replaced.
	const replaces = !isList && editor.current.length > 0;
	const replaceReason = replaces && relation.kind === 'hasOne' && !capability.canUnlink ? capability.unlinkReason : null;
	const removeReason = editor.linkPending
		? relation.unlinkable
			? null
			: relation.reason
		: editable
			? capability.canUnlink
				? null
				: capability.unlinkReason
			: null;

	const singleLink = singleRow ? selection.pending.find((link) => link.state !== 'removed') ?? selection.pending[0] ?? null : null;
	const singleLabel = singleLink ? relationRecordLabel(relation, singleLink.record) || 'Unnamed record' : null;
	const singleRemoving = singleLink?.state === 'removed';
	const singleAdding = singleLink?.state === 'added';
	const singleLoading = editor.links.isLoading || (editor.modelsLoading && editor.current.length === 0 && relation.kind !== 'belongsTo');
	const canOpenPicker = (capability.canLink || editor.linkPending) && !Boolean(replaceReason) && !editor.linkPending && !creating;

	return (
		<>
			{editor.blockedReason ? (
				<p role='note' className='bg-muted text-muted-foreground rounded-lg px-3 py-2 text-xs' data-testid='relation-readonly-reason'>
					{editor.blockedReason}
				</p>
			) : null}

			{singleRow ? (
				<div className='flex flex-col gap-1.5'>
					<div
						data-slot='relation-single-row'
						className={cn(
							'border-input bg-background dark:bg-input/32 flex min-h-10 w-full items-center gap-1.5 rounded-lg border ps-3 pe-1 shadow-2xs transition-[border-color,box-shadow]',
							'hover:border-foreground/25 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
						)}
					>
						<div data-testid='relation-links' className='flex min-w-0 flex-1 items-center'>
							{singleLoading ? (
								<div className='text-muted-foreground flex items-center gap-2 py-1.5 text-sm' role='status' aria-label='Loading links'>
									<Loader2 className='size-3.5 animate-spin' aria-hidden />
									Loading…
								</div>
							) : editor.links.error ? (
								<div role='alert' className='text-destructive truncate py-1.5 text-sm'>
									The links could not be loaded: {editor.links.error.message}
								</div>
							) : singleLink && singleLabel ? (
								<ul className='flex min-w-0 flex-1 items-center'>
									<li data-state={singleLink.state} className='flex min-w-0 flex-1 items-center'>
										<button
											type='button'
											disabled={!canOpenPicker}
											title={replaceReason ?? undefined}
											onClick={() => setPickerOpen(!showPicker)}
											className={cn(
												'flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left outline-none',
												canOpenPicker ? 'cursor-pointer' : 'cursor-default',
											)}
										>
											<RelationLeadingGlyph relation={relation} label={singleLabel} />
											<span className={cn('truncate text-sm text-foreground', singleRemoving && 'line-through opacity-64')} title={singleLabel}>
												{singleLabel}
											</span>
											{singleAdding ? <Badge variant='secondary' size='sm'>New</Badge> : null}
											{singleRemoving ? <Badge variant='outline' size='sm'>Removed</Badge> : null}
										</button>
									</li>
								</ul>
							) : (
								<button
									type='button'
									disabled={!canOpenPicker}
									title={replaceReason ?? undefined}
									onClick={() => setPickerOpen(!showPicker)}
									className={cn(
										'text-muted-foreground flex min-w-0 flex-1 items-center py-1.5 text-left text-sm outline-none',
										canOpenPicker ? 'cursor-pointer' : 'cursor-default',
									)}
								>
									No linked record
								</button>
							)}
						</div>

						<div className='flex shrink-0 items-center gap-0.5'>
							{singleLink && singleLabel && !singleRemoving && editor.openRecord ? (
								<Button
									type='button'
									variant='ghost'
									size='icon-xs'
									className='text-muted-foreground hover:text-foreground'
									disabled={Boolean(editor.openRecordReason?.(singleLink.record))}
									title={editor.openRecordReason?.(singleLink.record) ?? `Open ${singleLabel}`}
									aria-label={`Open ${singleLabel}`}
									onClick={() => editor.openRecord?.(singleLink.record)}
								>
									<ExternalLink className='size-3.5' aria-hidden />
								</Button>
							) : null}

							{(editable || editor.linkPending) && !creating ? (
								<>
									<span aria-hidden className='bg-border mx-0.5 h-5 w-px shrink-0' />
									<Popover open={menuOpen} onOpenChange={setMenuOpen}>
										<PopoverTrigger asChild>
											<Button
												ref={picker?.toggleRef}
												type='button'
												variant='ghost'
												size='icon-xs'
												className='text-muted-foreground hover:text-foreground'
												aria-label={replaces ? 'Change link' : 'Add link'}
												title={replaces ? 'Change link' : 'Add link'}
												disabled={saving}
											>
												<ChevronDown className='size-4' aria-hidden />
											</Button>
										</PopoverTrigger>
										<PopoverContent align='end' side='bottom' sideOffset={4} className='w-44 p-1'>
											<div
												role='menu'
												className='flex flex-col gap-0.5'
												onKeyDown={(event) => {
													if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
													const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])'));
													if (items.length === 0) return;
													event.preventDefault();
													const index = items.indexOf(document.activeElement as HTMLButtonElement);
													const next =
														event.key === 'Home'
															? 0
															: event.key === 'End'
																? items.length - 1
																: event.key === 'ArrowDown'
																	? index < 0 ? 0 : (index + 1) % items.length
																	: index <= 0 ? items.length - 1 : index - 1;
													items[next]?.focus();
												}}
											>
												<button
													type='button'
													role='menuitem'
													disabled={Boolean(replaceReason) || editor.linkPending}
													title={replaceReason ?? undefined}
													onClick={() => {
														setMenuOpen(false);
														setPickerOpen(true);
													}}
													className='hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50'
												>
													<Search className='size-3.5 shrink-0 opacity-75' aria-hidden />
													Choose existing
												</button>
												<button
													type='button'
													role='menuitem'
													disabled={editor.linkPending || Boolean(create.blocked) || saving}
													title={editor.linkPending ? 'Loading the linked table…' : (create.blocked ?? undefined)}
													onClick={() => {
														setMenuOpen(false);
														setCreating(true);
													}}
													className='hover:bg-accent hover:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50'
												>
													<Plus className='size-3.5 shrink-0 opacity-75' aria-hidden />
													Create new
												</button>
												{capability.canUnlink && hasLink ? (
													<>
														<div className='bg-border my-0.5 h-px' />
														<button
															type='button'
															role='menuitem'
															disabled={saving}
															onClick={() => {
																setMenuOpen(false);
																editor.clear();
															}}
															className='text-destructive hover:bg-destructive/10 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50'
														>
															<X className='size-3.5 shrink-0' aria-hidden />
															Clear link
														</button>
													</>
												) : null}
											</div>
										</PopoverContent>
									</Popover>
								</>
							) : null}
						</div>
					</div>
					{removeReason && selection.pending.some((link) => link.state === 'linked') ? (
						<p className='text-muted-foreground text-xs'>{removeReason}</p>
					) : null}
				</div>
			) : (
				<RelationLinkList
					relation={relation}
					pending={selection.pending}
					total={editor.links.total}
					isLoading={singleLoading}
					error={editor.links.error}
					hasNextPage={editor.links.hasNextPage}
					isFetchingNextPage={editor.links.isFetchingNextPage}
					onLoadMore={editor.links.fetchNextPage}
					onToggle={editor.toggle}
					removeReason={removeReason}
					readOnly={!editable && !editor.linkPending}
					disabled={saving || editor.linkPending}
					placeholderCount={editor.links.placeholderCount}
					moveHint={editor.moveHint}
					onOpen={editor.openRecord ?? undefined}
					openReason={editor.openRecordReason}
					showSummary={layout === 'overlay'}
				/>
			)}

			{!editable && editor.junctionAction ? (
				<Button type='button' variant='outline' size='sm' className='self-start' onClick={editor.junctionAction.open}>
					<ExternalLink className='mr-1 size-3' aria-hidden />
					Open {editor.junctionAction.tableName}
				</Button>
			) : null}

			{(capability.canLink || editor.linkPending) && !creating && showPicker ? (
				<RelationPicker
					relation={relation}
					targetName={relation.targetName}
					search={editor.search}
					onSearchChange={editor.setSearch}
					searchReason={editor.searchReason}
					candidates={editor.candidates.rows}
					total={editor.candidates.total}
					isLoading={editor.candidates.isLoading || editor.linkPending}
					error={editor.candidates.error ?? editor.targetError}
					hasNextPage={editor.candidates.hasNextPage}
					isFetchingNextPage={editor.candidates.isFetchingNextPage}
					onLoadMore={editor.candidates.fetchNextPage}
					isSelected={selection.isSelected}
					onToggle={editor.toggle}
					disabled={saving || editor.linkPending}
					moveHint={editor.moveHint}
					onEscape={layout === 'section' ? () => setPickerOpen(false) : undefined}
				/>
			) : null}

			{creating && create.plan?.ok ? (
				<RelationCreateForm
					targetName={relation.targetName}
					plan={create.plan}
					onSubmit={async (values) => {
						const message = await create.submit(values);
						if (!message) setCreating(false);
						return message;
					}}
					onCancel={() => setCreating(false)}
				/>
			) : null}

			{editor.notice ? (
				<p role='status' className='text-muted-foreground text-xs'>
					{editor.notice}
				</p>
			) : null}
			{editor.errors.length > 0 ? (
				<div role='alert' className='border-destructive/40 text-destructive space-y-0.5 rounded-lg border px-3 py-2 text-xs'>
					{editor.errors.map((line) => (
						<p key={line}>{line}</p>
					))}
				</div>
			) : null}

			{/* One action row for list relations and overlay editors. */}
			{!singleRow && (editable || editor.linkPending) && !creating ? (
				<div className='flex flex-wrap items-center gap-1.5 pt-0.5'>
					{(capability.canLink || editor.linkPending) && !showPicker ? (
						<Button
							ref={picker?.toggleRef}
							type='button'
							variant='outline'
							size={layout === 'section' ? 'xs' : 'sm'}
							disabled={Boolean(replaceReason) || editor.linkPending}
							title={replaceReason ?? undefined}
							onClick={() => setPickerOpen(true)}
						>
							<Link className='mr-1 size-3' aria-hidden />
							{replaces ? 'Change link' : 'Add link'}
						</Button>
					) : null}
					<Button
						type='button'
						variant='ghost'
						size={layout === 'section' ? 'xs' : 'sm'}
						// A leading ghost button has no visible box: pull it out by its padding so its
						// icon lines up with the content above.
						className={(capability.canLink || editor.linkPending) && !showPicker ? undefined : '-ms-2'}
						disabled={editor.linkPending || Boolean(create.blocked) || saving}
						title={editor.linkPending ? 'Loading the linked table…' : (create.blocked ?? undefined)}
						onClick={() => setCreating(true)}
					>
						<Plus className='mr-1 size-3' aria-hidden />
						Create new
					</Button>
					{/* In the cell editor, Clear is in the shared footer. */}
					{layout === 'section' && !isList && capability.canUnlink && hasLink ? (
						<Button type='button' variant='ghost' size='xs' disabled={saving} onClick={editor.clear}>
							Clear link
						</Button>
					) : null}
				</div>
			) : null}
		</>
	);
}
