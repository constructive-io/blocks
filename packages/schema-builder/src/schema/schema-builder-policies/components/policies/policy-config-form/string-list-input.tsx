'use client';

import { useEffect, useState } from 'react';
import { Input } from '@constructive-io/ui/input';

import {
	formatStringList,
	parseStringList,
} from '@/blocks/schema/schema-builder-core/lib/data/policy-data-mappers';

interface StringListInputProps {
	value: unknown;
	onChange: (value: string[]) => void;
	placeholder?: string;
	disabled?: boolean;
}

/**
 * Comma-separated text input that stores a string[].
 * Keeps the raw text while typing so a trailing comma is not swallowed.
 */
export function StringListInput({ value, onChange, placeholder, disabled }: StringListInputProps) {
	const [text, setText] = useState(() => formatStringList(value));

	useEffect(() => {
		const current = parseStringList(text);
		const next = Array.isArray(value) ? value.map(String) : [];
		if (current.join('\u0000') !== next.join('\u0000')) setText(formatStringList(value));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [value]);

	return (
		<Input
			type='text'
			value={text}
			onChange={(e) => {
				setText(e.target.value);
				onChange(parseStringList(e.target.value));
			}}
			onBlur={() => setText(formatStringList(parseStringList(text)))}
			placeholder={placeholder}
			disabled={disabled}
		/>
	);
}
