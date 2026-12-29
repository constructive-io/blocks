'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import { FORM_GROUP_SURFACE, GroupHeading, type FormFieldGroupProps, type FormFieldGroupVariant } from './form-field-group';

export interface FormRepeaterProps extends Pick<FormFieldGroupProps, 'title' | 'description' | 'icon'> {
	/** How many items there are. The caller owns the items themselves. */
	count: number;
	renderItem: (index: number) => React.ReactNode;
	onAdd?: () => void;
	onRemove?: (index: number) => void;
	onMove?: (from: number, to: number) => void;
	/** Names one item, e.g. `Contact`. */
	itemLabel?: string;
	addLabel?: string;
	/** Shown while there are no items. */
	emptyLabel?: string;
	minItems?: number;
	maxItems?: number;
	variant?: FormFieldGroupVariant;
	disabled?: boolean;
	invalid?: boolean;
	className?: string;
}

/** Items have no id of their own, so give each a stable key that follows it through a reorder. */
function useItemKeys(count: number) {
	const nextKey = React.useRef(count);
	const [keys, setKeys] = React.useState(() => Array.from({ length: count }, (_, index) => index));

	let current = keys;
	if (keys.length !== count) {
		current = keys.slice(0, count);
		while (current.length < count) current.push(nextKey.current++);
		setKeys(current);
	}
	return [current, setKeys] as const;
}

/** A list of repeated field groups with add, remove, and reorder. */
export function FormRepeater({
	title,
	description,
	icon,
	count,
	renderItem,
	onAdd,
	onRemove,
	onMove,
	itemLabel = 'Item',
	addLabel = `Add ${itemLabel.toLowerCase()}`,
	emptyLabel,
	minItems = 0,
	maxItems = Number.POSITIVE_INFINITY,
	variant = 'bordered',
	disabled = false,
	invalid = false,
	className,
}: FormRepeaterProps) {
	const titleId = React.useId();
	const addButton = React.useRef<HTMLButtonElement>(null);
	const [keys, setKeys] = useItemKeys(count);
	const itemName = itemLabel.toLowerCase();

	const move = (from: number, to: number) => {
		const next = [...keys];
		next.splice(to, 0, ...next.splice(from, 1));
		setKeys(next);
		onMove?.(from, to);
	};

	const remove = (index: number) => {
		setKeys(keys.filter((_, position) => position !== index));
		onRemove?.(index);
		addButton.current?.focus();
	};

	return (
		<div
			role="group"
			aria-labelledby={title ? titleId : undefined}
			data-slot="form-repeater"
			className={cn('flex w-full min-w-0 flex-col gap-3', className)}
		>
			{title && <GroupHeading id={titleId} title={title} description={description} icon={icon} />}

			{count === 0 && emptyLabel && (
				<p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
					{emptyLabel}
				</p>
			)}

			{keys.map((key, index) => {
				const position = index + 1;
				return (
					<div
						key={key}
						role="group"
						aria-label={`${itemLabel} ${position}`}
						data-slot="form-repeater-item"
						className={cn('min-w-0 rounded-xl', FORM_GROUP_SURFACE[variant], invalid && 'border-destructive/60')}
					>
						<div className="flex items-center gap-1 px-4 pt-3 pb-1">
							<span className="flex-1 text-xs font-medium text-muted-foreground tabular-nums">
								{itemLabel} {position}
							</span>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={`Move ${itemName} ${position} up`}
								disabled={disabled || index === 0}
								onClick={() => move(index, index - 1)}
							>
								<ArrowUp aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={`Move ${itemName} ${position} down`}
								disabled={disabled || index === count - 1}
								onClick={() => move(index, index + 1)}
							>
								<ArrowDown aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label={`Remove ${itemName} ${position}`}
								disabled={disabled || count <= minItems}
								onClick={() => remove(index)}
							>
								<Trash2 aria-hidden="true" />
							</Button>
						</div>
						<div className="flex flex-col gap-4 px-4 pb-4">{renderItem(index)}</div>
					</div>
				);
			})}

			<Button
				ref={addButton}
				type="button"
				variant="outline"
				size="sm"
				className="self-start"
				disabled={disabled || count >= maxItems}
				onClick={onAdd}
			>
				<Plus aria-hidden="true" />
				{addLabel}
			</Button>
		</div>
	);
}
