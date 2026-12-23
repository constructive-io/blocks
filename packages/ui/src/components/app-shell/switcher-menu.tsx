'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, type LucideIcon, Plus } from 'lucide-react';

import { cn } from '../../lib/utils';
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '../dropdown-menu';
import { Skeleton } from '../skeleton';
import { NavIcon, NavRow, RailFade, RailTip } from '../workspace-kit/nav';
import { focusRingClass, SearchField } from '../workspace-kit/primitives';
import { EntityMark } from './entity-mark';

export interface SwitcherOption {
	id: string;
	name: string;
	leading?: React.ReactNode;
}

/** Quiet monogram tile used as the leading glyph of switcher rows. */
export function MonogramTile({ name, className }: { name: string; className?: string }) {
	return (
		<span
			aria-hidden='true'
			className={cn(
				'bg-muted text-muted-foreground grid size-5 shrink-0 place-items-center rounded-[5px] text-[10px] font-semibold',
				className,
			)}
		>
			{name.trim().charAt(0).toUpperCase() || '?'}
		</span>
	);
}

/**
 * The head of a scope card: the entity the rows below act on (e.g. the current database),
 * and the way to switch it. Taller than a nav row, with the entity's letter tile and a
 * two-line label (kind over name), so it reads as "the selected database", never as one
 * more tool. The tile sits on the same centre line as the rows' icons, so folding into the
 * icon rail moves nothing.
 */
export function SectionSwitcherTrigger({
	kind,
	id,
	platform = false,
	name,
	placeholder,
	collapsed,
}: {
	/** What is being switched, e.g. "Database"; shown above the name and part of the accessible name. */
	kind: string;
	icon?: LucideIcon;
	/** The selected entity's id; gives its tile the same mark it has everywhere else. */
	id?: string | null;
	/** The entity is the Constructive platform's own: its tile wears the logo. */
	platform?: boolean;
	name?: string | null;
	placeholder: string;
	collapsed: boolean;
}) {
	const label = name ? `${kind}: ${name}. Switch ${kind.toLowerCase()}` : placeholder;
	return (
		<li>
			<RailTip label={name ? `${kind}: ${name}` : placeholder} collapsed={collapsed}>
				<DropdownMenuTrigger
					aria-label={label}
					className={cn(
						'hover:bg-overlay-hover data-popup-open:bg-overlay-hover flex h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-left',
						focusRingClass,
					)}
				>
					{id && name ? <EntityMark id={id} name={name} size='scope' platform={platform} /> : <ScopeTile name={name ?? kind} empty={!name} />}
					<RailFade collapsed={collapsed} className='flex min-w-0 flex-1 items-center gap-2 overflow-hidden'>
						<span className='flex min-w-0 flex-1 flex-col leading-tight'>
							<span className='text-muted-foreground text-[11px]'>{kind}</span>
							<span className={cn('truncate text-[13px]', name ? 'text-foreground font-medium' : 'text-muted-foreground')}>
								{name ?? placeholder}
							</span>
						</span>
						<ChevronsUpDown aria-hidden='true' className='text-muted-foreground size-3.5 shrink-0' />
					</RailFade>
				</DropdownMenuTrigger>
			</RailTip>
		</li>
	);
}

/** The scope entity's letter on a raised 22px tile; its centre matches a nav icon's, so the rail stays aligned. */
function ScopeTile({ name, empty = false }: { name: string; empty?: boolean }) {
	return (
		<span
			aria-hidden='true'
			className={cn(
				'grid size-[22px] shrink-0 place-items-center rounded-md text-[10px] font-semibold',
				empty ? 'bg-muted text-muted-foreground' : 'bg-card text-foreground shadow-card',
			)}
		>
			{name.trim().charAt(0).toUpperCase() || '?'}
		</span>
	);
}

/** The hairline between a scope card's head and the rows it scopes. */
export function ScopeDivider() {
	return <li aria-hidden='true' className='bg-foreground/[0.07] mx-1.5 my-0.5 h-px shrink-0' />;
}

/** The scope card's head while its entities load: same shape, a quiet bar where the name goes, nothing to read. */
export function SectionSwitcherSkeleton({ kind, collapsed }: { kind: string; icon?: LucideIcon; collapsed: boolean }) {
	return (
		<li aria-busy='true' aria-label={`Loading ${kind.toLowerCase()}`} className='flex h-11 items-center gap-2 rounded-lg px-1'>
			<span className='bg-muted size-[22px] shrink-0 animate-pulse rounded-md motion-reduce:animate-none' />
			<RailFade collapsed={collapsed} className='flex flex-col gap-1'>
				<span className='text-muted-foreground text-[11px] leading-tight'>{kind}</span>
				<Skeleton className='h-3 w-24 rounded-sm' />
			</RailFade>
		</li>
	);
}

/** When a section has nothing to show yet, its only row: one quiet way to create the thing it needs. */
export function SectionCreateRow({ label, collapsed, onClick }: { label: string; collapsed: boolean; onClick: () => void }) {
	return <NavRow label={label} collapsed={collapsed} muted leading={<NavIcon icon={Plus} />} onClick={onClick} />;
}

/** Search box for switcher menus; keeps typeahead from stealing keystrokes. */
export function SwitcherSearch({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
	return (
		<div className='p-1 pb-1.5'>
			<SearchField
				label={label}
				placeholder={label}
				value={value}
				autoFocus
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={(event) => event.stopPropagation()}
			/>
		</div>
	);
}

export function filterOptions<T extends SwitcherOption>(options: readonly T[], query: string): T[] {
	const q = query.trim().toLowerCase();
	return q ? options.filter((option) => option.name.toLowerCase().includes(q)) : [...options];
}

/** A titled list of switcher rows with a check on the current one. */
export function SwitcherGroup({
	title,
	options,
	activeId,
	onSelect,
	emptyLabel,
}: {
	title?: string;
	options: readonly SwitcherOption[];
	activeId?: string | null;
	onSelect: (id: string) => void;
	emptyLabel?: string;
}) {
	if (!options.length && !emptyLabel) return null;
	return (
		<DropdownMenuGroup>
			{title ? <DropdownMenuLabel className='text-muted-foreground px-2 pt-1.5 pb-1 text-xs font-normal'>{title}</DropdownMenuLabel> : null}
			<div className='max-h-60 overflow-y-auto'>
				{options.length ? (
					options.map((option) => (
						<DropdownMenuItem key={option.id} onClick={() => onSelect(option.id)} className='gap-2'>
							{option.leading ?? <EntityMark id={option.id} name={option.name} size='sm' />}
							<span className='min-w-0 flex-1 truncate'>{option.name}</span>
							{option.id === activeId ? <Check aria-label='Current' className='text-foreground size-3.5 shrink-0' /> : null}
						</DropdownMenuItem>
					))
				) : (
					<p className='text-muted-foreground px-2 py-3 text-center text-xs'>{emptyLabel}</p>
				)}
			</div>
		</DropdownMenuGroup>
	);
}
