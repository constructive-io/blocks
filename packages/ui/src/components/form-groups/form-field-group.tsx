'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Collapsible, CollapsibleIcon, CollapsiblePanel, CollapsibleTrigger } from '../collapsible';
import { FormGroupIcon, type FormGroupIconName } from './group-icons';

export type FormFieldGroupVariant = 'bordered' | 'subtle' | 'card';

export const FORM_GROUP_SURFACE: Record<FormFieldGroupVariant, string> = {
	bordered: 'border border-border',
	subtle: 'bg-muted/50 dark:bg-muted/30',
	card: 'border border-border/80 bg-card text-card-foreground shadow-xs',
};

export interface FormFieldGroupProps {
	title?: React.ReactNode;
	description?: React.ReactNode;
	icon?: FormGroupIconName;
	variant?: FormFieldGroupVariant;
	/** Adds a toggle to the header. Needs a `title` to put it on. */
	collapsible?: boolean;
	open?: boolean;
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	className?: string;
	children?: React.ReactNode;
}

export function GroupHeading({
	id,
	title,
	description,
	icon,
}: Pick<FormFieldGroupProps, 'title' | 'description' | 'icon'> & { id?: string }) {
	return (
		<span className="flex min-w-0 flex-1 items-start gap-3 text-start">
			{icon && (
				<span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground dark:bg-input/32">
					<FormGroupIcon name={icon} className="size-4" />
				</span>
			)}
			<span className={cn('flex min-w-0 flex-col gap-0.5', icon && !description && 'min-h-8 justify-center')}>
				<span id={id} className="text-sm font-semibold tracking-tight text-foreground">
					{title}
				</span>
				{description && <span className="text-xs font-normal text-muted-foreground">{description}</span>}
			</span>
		</span>
	);
}

/** A titled surface around related fields. Groups can hold groups. */
export function FormFieldGroup({
	title,
	description,
	icon,
	variant = 'bordered',
	collapsible = false,
	open: openProp,
	defaultOpen = true,
	onOpenChange,
	className,
	children,
}: FormFieldGroupProps) {
	const titleId = React.useId();
	const [open, setOpen] = useControllableState({ prop: openProp, defaultProp: defaultOpen, onChange: onOpenChange });
	const surface = cn('w-full min-w-0 rounded-xl', FORM_GROUP_SURFACE[variant], className);
	const attributes = {
		role: 'group',
		'aria-labelledby': title ? titleId : undefined,
		'data-slot': 'form-field-group',
		'data-variant': variant,
	};

	if (collapsible && title) {
		return (
			<Collapsible {...attributes} open={open} onOpenChange={(next) => setOpen(next)} className={surface}>
				<CollapsibleTrigger className="gap-3 rounded-[inherit] p-4">
					<GroupHeading id={titleId} title={title} description={description} icon={icon} />
					<CollapsibleIcon />
				</CollapsibleTrigger>
				{/* Stays mounted so a collapsed group keeps the state of its fields. */}
				<CollapsiblePanel keepMounted innerClassName="flex flex-col gap-4 px-4 pt-0 pb-4">
					{children}
				</CollapsiblePanel>
			</Collapsible>
		);
	}

	return (
		<div {...attributes} className={cn(surface, 'flex flex-col gap-4 p-4')}>
			{title && <GroupHeading id={titleId} title={title} description={description} icon={icon} />}
			{children}
		</div>
	);
}
