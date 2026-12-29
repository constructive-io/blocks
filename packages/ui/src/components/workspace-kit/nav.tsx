'use client';

import { Loader2, type LucideIcon, PanelLeft, X } from 'lucide-react';
import { motion } from 'motion/react';
import * as React from 'react';

import { formatCount } from '../../lib/intl';
import { cn } from '../../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip';
import { focusRingClass, TooltipIconButton } from './primitives';
import { useReducedMotion } from './reduced-motion';

const FADE = { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const } as const;

function RailFade({ collapsed, className, children }: { collapsed: boolean; className?: string; children: React.ReactNode }) {
	const reduce = useReducedMotion();
	return (
		<motion.span
			aria-hidden={collapsed || undefined}
			initial={false}
			animate={{ opacity: collapsed ? 0 : 1 }}
			transition={reduce ? { duration: 0 } : FADE}
			className={cn('min-w-0 whitespace-nowrap', collapsed && 'pointer-events-none', className)}
		>
			{children}
		</motion.span>
	);
}

const ROW = cn('relative flex h-8 cursor-pointer items-center rounded-md text-start text-sm pointer-coarse:h-10', focusRingClass);

/**
 * Full-width row with a label, or a centred square matching the rail's icon
 * buttons. A rail badge stretches the square into a capsule: the glyph, then
 * the word, filling the rail's width so the word never overhangs the fill.
 */
const rowShape = (collapsed: boolean, badge = false) =>
	collapsed
		? badge
			? 'h-auto w-full shrink-0 flex-col justify-center gap-0.5 py-1.5'
			: 'size-8 shrink-0 justify-center pointer-coarse:size-10'
		: 'w-full gap-2 px-2';

/**
 * Labels a rail control with a tooltip while the sidebar is collapsed. A `tip`
 * adds a line under the label there, and is the whole tooltip when expanded.
 */
function RailTip({ label, collapsed, tip, children }: { label: string; collapsed: boolean; tip?: React.ReactNode; children: React.ReactElement }) {
	if (!collapsed && !tip) return children;
	return (
		<Tooltip>
			<TooltipTrigger render={children} />
			<TooltipContent side="right">
				{collapsed ? (
					<>
						{label}
						{tip ? <span className="block text-pretty text-muted-foreground">{tip}</span> : null}
					</>
				) : (
					tip
				)}
			</TooltipContent>
		</Tooltip>
	);
}

type NavRowProps = {
	label: string;
	collapsed: boolean;
	/** Extra data attributes for the row control, e.g. page-context pointers. */
	dataAttributes?: Record<`data-${string}`, string | undefined>;
	active?: boolean;
	/** Leading glyph: an icon, or any node such as a monogram. */
	leading: React.ReactNode;
	/** Replaces the plain label, e.g. with shimmering text. */
	labelNode?: React.ReactNode;
	/** Quiet trailing value such as a count. */
	trailing?: React.ReactNode;
	/** Tooltip detail, e.g. what an agent waits on. Shown expanded too; replaces the truncation title. */
	tip?: React.ReactNode;
	/** A short word under the collapsed square's glyph, e.g. "Approve". The square stretches into a capsule to hold it. */
	railBadge?: React.ReactNode;
	/** Row tone when not active. */
	muted?: boolean;
	/** Not choosable right now, e.g. while another row loads or policy forbids it. */
	disabled?: boolean;
	/** Loading this row's destination; announced and shown in place of the trailing value. */
	busy?: boolean;
	onClick?: () => void;
	/** Renders the row as a link to this address instead of a button. */
	href?: string;
	/** Renders the link through the host's router component. Default: a plain anchor. */
	renderLink?: (props: NavRowLinkProps) => React.ReactElement;
};

/** Props a link-mode row hands to `renderLink`. */
type NavRowLinkProps = Omit<React.ComponentProps<'a'>, 'href'> & { href: string };

/**
 * One sidebar row. Focus reads through weight and a tinted fill, never a
 * coloured dot; hover is instant because rows are clicked constantly.
 */
function NavRow({ label, collapsed, dataAttributes, active, leading, labelNode, trailing, tip, railBadge, muted, disabled, busy, onClick, href, renderLink }: NavRowProps) {
	const badge = collapsed ? railBadge : null;
	const content = (
		<>
			{leading}
			{badge}
			{collapsed ? null : (
				<>
					<span title={tip ? undefined : label} className="min-w-0 flex-1 truncate">
						<bdi>{labelNode ?? label}</bdi>
					</span>
					{busy ? <Loader2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground motion-safe:animate-spin" /> : trailing}
				</>
			)}
		</>
	);
	const tone = active
		? 'bg-sidebar-accent font-medium text-foreground'
		: muted
			? 'text-muted-foreground'
			: 'text-sidebar-foreground';
	const shared = {
		...dataAttributes,
		'aria-label': collapsed ? label : undefined,
		'aria-current': active ? ('page' as const) : undefined,
		'aria-busy': busy || undefined,
	};
	let row: React.ReactElement;
	if (href !== undefined) {
		// A disabled link stays focusable and announced, but does nothing.
		const props: NavRowLinkProps = {
			...shared,
			href,
			'aria-disabled': disabled || undefined,
			onClick: (event) => {
				if (disabled) event.preventDefault();
				else onClick?.();
			},
			className: cn(
				ROW,
				rowShape(collapsed, Boolean(badge)),
				'no-underline',
				disabled ? 'cursor-not-allowed opacity-50' : cn('hover:bg-overlay-hover', muted && !active && 'hover:text-foreground'),
				tone,
			),
			children: content,
		};
		row = renderLink ? renderLink(props) : <a {...props} />;
	} else {
		row = (
			<button
				type="button"
				{...shared}
				disabled={disabled}
				onClick={onClick}
				className={cn(
					ROW,
					rowShape(collapsed, Boolean(badge)),
					'disabled:cursor-not-allowed disabled:opacity-50',
					active ? tone : cn('enabled:hover:bg-overlay-hover', tone, muted && 'enabled:hover:text-foreground'),
				)}
			>
				{content}
			</button>
		);
	}
	return (
		<li className={collapsed ? 'flex justify-center' : undefined}>
			<RailTip label={label} collapsed={collapsed} tip={tip}>
				{row}
			</RailTip>
		</li>
	);
}

function NavIcon({ icon: Icon, active }: { icon: LucideIcon; active?: boolean }) {
	return <Icon aria-hidden="true" className={cn('size-3.5 shrink-0', active ? 'text-foreground' : 'text-muted-foreground')} />;
}

/**
 * Quiet trailing count for a nav row; hidden from assistive tech, which reads
 * the label instead. A number is grouped (`1,284`); pass a string to format it yourself.
 */
function NavCount({ value, tone = 'muted', locale }: { value: React.ReactNode; tone?: 'muted' | 'warning' | 'danger'; locale?: string }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				'text-xs tabular-nums',
				tone === 'muted' && 'text-muted-foreground',
				tone === 'warning' && 'font-medium text-warning',
				tone === 'danger' && 'font-medium text-destructive',
			)}
		>
			{typeof value === 'number' ? formatCount(value, locale) : value}
		</span>
	);
}

type NavSectionProps = {
	/** Visible heading above the rows; hidden in the icon rail. */
	title?: string;
	collapsed: boolean;
	/** Optional control beside the heading, such as an add button. */
	action?: React.ReactNode;
	/** Extra data attributes for the row list, e.g. a page-context collection pointer. */
	listAttributes?: Record<`data-${string}`, string | undefined>;
	children: React.ReactNode;
};

/** A group of rows with an optional small heading. */
function NavSection({ title, collapsed, action, listAttributes, children }: NavSectionProps) {
	const headingId = React.useId();
	return (
		<div className="flex w-full flex-col gap-1">
			{/* In the icon rail a heading has nothing to show, so only an action keeps the row. */}
			{(title && !collapsed) || action ? (
				<div className={cn('flex h-7 items-center gap-2 ps-2', collapsed && 'justify-center ps-0')}>
					{collapsed || !title ? null : (
						<h2 id={headingId} className="flex-1 truncate text-xs text-muted-foreground">
							{title}
						</h2>
					)}
					{action}
				</div>
			) : null}
			<ul
				{...listAttributes}
				aria-labelledby={title && !collapsed ? headingId : undefined}
				aria-label={title && collapsed ? title : undefined}
				className="flex flex-col gap-0.5"
			>
				{children}
			</ul>
		</div>
	);
}

type SidebarFrameProps = {
	/** Accessible name of the navigation landmark. */
	label: string;
	/** Workspace or account switcher at the top left. */
	menu: React.ReactNode;
	collapsed: boolean;
	onCollapsedChange?: (collapsed: boolean) => void;
	drawer?: boolean;
	/** Closes the drawer. */
	onClose?: () => void;
	children: React.ReactNode;
	/** Pinned below the scrolling body, e.g. a notice or a promo card. */
	footer?: React.ReactNode;
	className?: string;
};

/**
 * Sidebar chrome: a 48px header with the switcher and a collapse (or close)
 * control, a scrolling body, and an optional pinned footer. 224px wide, or a
 * 52px icon rail when collapsed.
 */
function SidebarFrame({ label, menu, collapsed: collapsedProp, onCollapsedChange, drawer = false, onClose, children, footer, className }: SidebarFrameProps) {
	const collapsed = !drawer && collapsedProp;
	return (
		<aside
			aria-label={label}
			data-collapsed={collapsed || undefined}
			className={cn(
				'flex h-full shrink-0 flex-col bg-sidebar',
				drawer ? 'w-full' : cn('border-e border-sidebar-border', collapsed ? 'w-[52px]' : 'w-56'),
				className,
			)}
		>
			<div className={cn('flex h-12 shrink-0 items-center gap-1 px-2.5', collapsed && 'justify-center px-0')}>
				{menu}
				{drawer ? (
					<TooltipIconButton label="Close navigation" onClick={onClose}>
						<X aria-hidden="true" className="size-3.5" />
					</TooltipIconButton>
				) : collapsed ? null : (
					<TooltipIconButton label="Collapse sidebar" aria-expanded onClick={() => onCollapsedChange?.(true)}>
						<PanelLeft aria-hidden="true" className="size-3.5 rtl:-scale-x-100" />
					</TooltipIconButton>
				)}
			</div>
			{/* -mt-1 pt-1 gives the first control's 3px focus ring room inside the scroll clip without moving anything. */}
			<div className={cn('-mt-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2.5 pt-1 pb-3', collapsed && 'items-center px-2')}>
				{collapsed ? (
					<TooltipIconButton label="Expand sidebar" side="right" size="lg" aria-expanded={false} onClick={() => onCollapsedChange?.(false)}>
						<PanelLeft aria-hidden="true" className="size-3.5 -scale-x-100 rtl:scale-x-100" />
					</TooltipIconButton>
				) : null}
				{children}
			</div>
			{footer}
		</aside>
	);
}

export type NavCountValue = number | string;
export { NavCount, NavIcon, NavRow, NavSection, RailFade, RailTip, SidebarFrame };
export type { NavRowLinkProps, NavRowProps, NavSectionProps, SidebarFrameProps };
