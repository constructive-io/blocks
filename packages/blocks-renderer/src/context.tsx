'use client';

import { getFieldKeys, readFieldValue, writeFieldValue, type FieldBindings } from 'blocks-schema';
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import type { RendererContextValue } from './types';

const RendererContext = createContext<RendererContextValue | null>(null);

export function RendererProvider({ children, value }: { children: ReactNode; value: RendererContextValue }) {
	return <RendererContext.Provider value={value}>{children}</RendererContext.Provider>;
}

export function useRenderer(): RendererContextValue {
	const context = useContext(RendererContext);
	if (!context) {
		throw new Error('useRenderer must be used within a RendererProvider (or a DocumentRenderer)');
	}
	return context;
}

/**
 * The value/error wiring for a field node. Widget implementations use this
 * instead of reaching into the document themselves. With `fieldBindings` the
 * value is an object assembled from several form keys, and is split back over
 * them on change.
 */
export function useBlockField(name: string | undefined, fieldBindings?: FieldBindings) {
	const { values, errors, setValue, setValues, setError, mode } = useRenderer();
	const binding = { name, fieldBindings };
	const keys = getFieldKeys(binding);
	const errorKey = keys.find((key) => errors[key]);

	return {
		value: readFieldValue(binding, values),
		error: errorKey === undefined ? undefined : errors[errorKey],
		setValue: (value: unknown) => {
			if (fieldBindings) setValues(writeFieldValue(binding, value));
			// Blocks that wrap one field, such as TranslationsField, override setValue.
			else if (name) setValue(name, value);
		},
		setError: (error: string | null) => {
			keys.forEach((key, index) => setError(key, index === 0 ? error : null));
		},
		mode,
	};
}
