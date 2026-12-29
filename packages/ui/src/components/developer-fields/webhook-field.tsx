'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { CollectionAddButton, FieldChip } from '../field-primitives';
import { Input } from '../input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

export const WEBHOOK_HTTP_METHODS = ['POST', 'PUT', 'PATCH', 'GET'] as const;
export type WebhookHttpMethod = (typeof WEBHOOK_HTTP_METHODS)[number];

export interface WebhookValue {
	method: WebhookHttpMethod;
	url: string;
	events: string[];
}

export interface WebhookFieldProps {
	value?: WebhookValue;
	defaultValue?: WebhookValue;
	onChange?: (value: WebhookValue) => void;
	urlPlaceholder?: string;
	eventPlaceholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_WEBHOOK: WebhookValue = {
	method: 'POST',
	url: '',
	events: [],
};

const METHOD_STYLES: Record<WebhookHttpMethod, string> = {
	POST: 'border-[color-mix(in_oklab,var(--success)_30%,var(--card))] bg-success/12 text-success-foreground dark:border-[color-mix(in_oklab,var(--success)_38%,var(--card))] dark:bg-success/18',
	PUT: 'border-[color-mix(in_oklab,var(--warning)_30%,var(--card))] bg-warning/12 text-warning-foreground dark:border-[color-mix(in_oklab,var(--warning)_38%,var(--card))] dark:bg-warning/18',
	PATCH:
		'border-[color-mix(in_oklab,var(--warning)_30%,var(--card))] bg-warning/12 text-warning-foreground dark:border-[color-mix(in_oklab,var(--warning)_38%,var(--card))] dark:bg-warning/18',
	GET: 'border-[color-mix(in_oklab,var(--info)_30%,var(--card))] bg-info/12 text-info-foreground dark:border-[color-mix(in_oklab,var(--info)_38%,var(--card))] dark:bg-info/18',
};

export function WebhookField({
	value,
	defaultValue = DEFAULT_WEBHOOK,
	onChange,
	urlPlaceholder = 'https://example.org/hook',
	eventPlaceholder = 'Add event…',
	disabled = false,
	readOnly = false,
	invalid = false,
	id,
	className,
}: WebhookFieldProps) {
	const [current, setCurrent] = useControllableState<WebhookValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [draftEvent, setDraftEvent] = React.useState('');

	const addEvent = (raw: string) => {
		const trimmed = raw.trim();
		if (!trimmed) return;
		if (current.events.includes(trimmed)) {
			setDraftEvent('');
			return;
		}
		setCurrent({ ...current, events: [...current.events, trimmed] });
		setDraftEvent('');
	};

	const removeEvent = (eventName: string) => {
		setCurrent({ ...current, events: current.events.filter((item) => item !== eventName) });
	};

	return (
		<div
			data-slot="webhook-field"
			className={cn('grid gap-2.5', className)}
		>
			<div className="flex items-center gap-2">
				<Select
					value={current.method}
					onValueChange={(nextMethod) =>
						setCurrent({ ...current, method: nextMethod as WebhookHttpMethod })
					}
					disabled={disabled || readOnly}
				>
					<SelectTrigger
						size="lg"
						aria-label="HTTP method"
						className={cn(
							'h-11 min-h-11 w-[5.25rem] min-w-0 shrink-0 rounded-lg px-2.5 font-mono text-xs font-semibold',
							METHOD_STYLES[current.method],
						)}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{WEBHOOK_HTTP_METHODS.map((method) => (
							<SelectItem key={method} value={method}>
								{method}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<Input
					id={id}
					size="lg"
					type="url"
					aria-label="Webhook endpoint URL"
					aria-invalid={invalid || undefined}
					placeholder={urlPlaceholder}
					value={current.url}
					disabled={disabled}
					readOnly={readOnly}
					onChange={(event) => setCurrent({ ...current, url: event.target.value })}
					className="min-w-0 flex-1"
				/>
			</div>

			<div data-slot="webhook-events" className="flex flex-wrap items-center gap-2">
				{current.events.map((eventName) => (
					<FieldChip
						key={eventName}
						data-slot="webhook-event-pill"
						tone="info"
						disabled={disabled || readOnly}
						removeLabel={`Remove event ${eventName}`}
						onRemove={readOnly ? undefined : () => removeEvent(eventName)}
					>
						{eventName}
					</FieldChip>
				))}

				{!disabled && !readOnly && (
					<div
						data-slot="webhook-add-event"
						className="inline-flex h-8 items-center gap-1 rounded-md border border-dashed border-input bg-transparent pl-2.5 pr-1 text-xs transition-[border-color,box-shadow] hover:border-foreground/25 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25"
					>
						<input
							type="text"
							aria-label="Add webhook event"
							placeholder={eventPlaceholder}
							value={draftEvent}
							onChange={(event) => setDraftEvent(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === 'Enter' || event.key === ',') {
									event.preventDefault();
									addEvent(draftEvent);
								}
							}}
							className="w-[5.5rem] bg-transparent text-xs leading-none text-foreground outline-none placeholder:text-muted-foreground"
						/>
						<CollectionAddButton
							variant="compact"
							iconOnly
							aria-label="Add event"
							onClick={() => addEvent(draftEvent)}
						/>
					</div>
				)}
			</div>
		</div>
	);
}
