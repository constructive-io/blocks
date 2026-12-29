'use client';

import { cn } from '../utils/cn';

interface PillTone {
	pill: string;
	dot: string;
}

const BLUE: PillTone = {
	pill: 'bg-blue-500/12 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
	dot: 'bg-blue-500',
};

const EMERALD: PillTone = {
	pill: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
	dot: 'bg-emerald-500',
};

const AMBER: PillTone = {
	pill: 'bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
	dot: 'bg-amber-500',
};

const ROSE: PillTone = {
	pill: 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
	dot: 'bg-rose-500',
};

const NEUTRAL: PillTone = {
	pill: 'bg-muted text-foreground/85',
	dot: 'bg-foreground/55',
};

const VIOLET: PillTone = {
	pill: 'bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
	dot: 'bg-violet-500',
};

const SKY: PillTone = {
	pill: 'bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
	dot: 'bg-sky-500',
};

const TEAL: PillTone = {
	pill: 'bg-teal-500/12 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
	dot: 'bg-teal-500',
};

const FALLBACK_TONES: readonly PillTone[] = [BLUE, VIOLET, TEAL, AMBER, SKY, ROSE];

const SEMANTIC_TONES: Readonly<Record<string, PillTone>> = {
	in_progress: BLUE,
	'in progress': BLUE,
	inprogress: BLUE,
	active: BLUE,
	running: BLUE,
	open: BLUE,
	doing: BLUE,
	working: BLUE,
	processing: BLUE,
	done: EMERALD,
	complete: EMERALD,
	completed: EMERALD,
	approved: EMERALD,
	published: EMERALD,
	resolved: EMERALD,
	success: EMERALD,
	passed: EMERALD,
	low: EMERALD,
	medium: AMBER,
	moderate: AMBER,
	high: AMBER,
	warning: AMBER,
	review: AMBER,
	in_review: AMBER,
	'in review': AMBER,
	needs_review: AMBER,
	'needs review': AMBER,
	waiting: AMBER,
	paused: AMBER,
	urgent: ROSE,
	critical: ROSE,
	blocker: ROSE,
	blocked: ROSE,
	failed: ROSE,
	error: ROSE,
	rejected: ROSE,
	cancelled: ROSE,
	canceled: ROSE,
	deleted: ROSE,
	todo: NEUTRAL,
	to_do: NEUTRAL,
	'to do': NEUTRAL,
	draft: NEUTRAL,
	pending: NEUTRAL,
	backlog: NEUTRAL,
	none: NEUTRAL,
	archived: NEUTRAL,
	closed: NEUTRAL,
	inactive: NEUTRAL,
};

function toneForChoice(value: string, label: string): PillTone {
	const normalizedValue = value.trim().toLowerCase();
	const normalizedLabel = label.trim().toLowerCase();
	const direct = SEMANTIC_TONES[normalizedValue] ?? SEMANTIC_TONES[normalizedLabel];
	if (direct) return direct;
	let hash = 0;
	for (let i = 0; i < normalizedValue.length; i++) {
		hash = (hash * 31 + normalizedValue.charCodeAt(i)) >>> 0;
	}
	return FALLBACK_TONES[hash % FALLBACK_TONES.length]!;
}

export interface StatusPillProps {
	value: string;
	label: string;
	className?: string;
}

export function StatusPill({
	value,
	label,
	className,
}: StatusPillProps) {
	const tone = toneForChoice(value, label);
	return (
		<span
			data-slot='status-pill'
			className={cn(
				'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-4',
				tone.pill,
				className,
			)}
			title={label}
		>
			<span aria-hidden className={cn('size-2 shrink-0 rounded-full', tone.dot)} />
			<span className='truncate'>{label}</span>
		</span>
	);
}
