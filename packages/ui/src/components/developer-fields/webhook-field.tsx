'use client';

import * as React from 'react';
import { Plus, X } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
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
	id?: string;
	className?: string;
}

const DEFAULT_WEBHOOK: WebhookValue = {
	method: 'POST',
	url: 'https://example.org/hook',
	events: ['order.created', 'order.paid'],
};

const METHOD_STYLES: Record<WebhookHttpMethod, string> = {
	POST: 'border-success/35 bg-success/14 text-success-foreground dark:border-success/40 dark:bg-success/18',
	PUT: 'border-warning/35 bg-warning/14 text-warning-foreground dark:border-warning/40 dark:bg-warning/18',
	PATCH: 'border-warning/35 bg-warning/14 text-warning-foreground dark:border-warning/40 dark:bg-warning/18',
	GET: 'border-info/35 bg-info/14 text-info-foreground dark:border-info/40 dark:bg-info/18',
};

export function WebhookField({
	value,
	defaultValue = DEFAULT_WEBHOOK,
	onChange,
	urlPlaceholder = 'https://example.org/hook',
	eventPlaceholder = 'Add event…',
	disabled = false,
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
			id={id}
			data-slot="webhook-field"
			className={cn('grid gap-3', className)}
		>
			<div className="flex items-center gap-2">
				<Select
					value={current.method}
					onValueChange={(nextMethod) =>
						setCurrent({ ...current, method: nextMethod as WebhookHttpMethod })
					}
					disabled={disabled}
				>
					<SelectTrigger
						aria-label="HTTP method"
						className={cn(
							'h-10 w-[5.75rem] shrink-0 rounded-lg font-mono text-xs font-semibold',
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
					type="url"
					aria-label="Webhook endpoint URL"
					placeholder={urlPlaceholder}
					value={current.url}
					disabled={disabled}
					onChange={(event) => setCurrent({ ...current, url: event.target.value })}
					className="min-w-0 flex-1"
				/>
			</div>

			<div className="flex flex-wrap items-center gap-2">
				{current.events.map((eventName) => (
					<span
						key={eventName}
						data-slot="webhook-event-pill"
						className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-info/14 px-2.5 text-xs font-medium text-info-foreground dark:bg-info/18"
					>
						<span>{eventName}</span>
						<button
							type="button"
							disabled={disabled}
							aria-label={`Remove event ${eventName}`}
							onClick={() => removeEvent(eventName)}
							className="inline-flex size-4 items-center justify-center rounded-sm text-info-foreground/80 outline-none transition-colors hover:bg-info/20 hover:text-info-foreground focus-visible:ring-2 focus-visible:ring-info/40 disabled:pointer-events-none"
						>
							<X className="size-3" />
						</button>
					</span>
				))}

				{!disabled && (
					<div className="inline-flex h-8 items-center rounded-lg border border-dashed border-input bg-transparent px-2 text-xs focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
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
							className="w-[6.5rem] bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
						/>
						<button
							type="button"
							aria-label="Add event"
							onClick={() => addEvent(draftEvent)}
							className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							<Plus className="size-3" />
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
