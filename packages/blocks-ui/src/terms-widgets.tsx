'use client';

import { FieldError } from '@constructive-io/ui';
import { TermsOfServiceField, toTermsOfServiceValue } from '@constructive-io/ui/terms-of-service-field';
import type { BlockProps } from 'blocks-renderer';
import { getFieldBindings } from 'blocks-schema';

import { useNodeField } from './field';

function text(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

/**
 * One column stores the acceptance timestamp, or the whole value with
 * `storage: 'object'`. Bound columns always store their own part.
 */
export function TermsOfServiceFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	if (props.hidden) return null;

	const storesTimestamp = !getFieldBindings(props) && props.storage !== 'object';

	return (
		<div className="flex w-full min-w-0 flex-col gap-1">
			<TermsOfServiceField
				id={field.id}
				value={toTermsOfServiceValue(field.value)}
				onChange={(next) => field.setValue(storesTimestamp ? next.acceptedAt : next)}
				title={text(props.title) ?? text(props.label)}
				description={text(props.description)}
				content={text(props.content)}
				checkboxLabel={text(props.checkboxLabel)}
				version={text(props.version)}
				requireScrollToBottom={props.requireScrollToBottom === true}
				required={field.required}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
			{field.error && <FieldError>{field.error}</FieldError>}
		</div>
	);
}
