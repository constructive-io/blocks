'use client';

import { useContext } from 'react';
import { QueryClientContext, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { parseWidthToPixels, useOptionalCardStack, type CardStackApi } from '@constructive-io/ui/stack';

import { SheetsContext, type SheetsContextValue } from '../context/sheets-context';
import { SheetsReadOnlyProvider, useSheetsReadOnlyReason } from '../context/sheets-read-only';
import { GeometryEditor, type GeometryTextDraft } from '../grid/editors/geometry-editor';
import { parseGeometryValue } from '../utils/geometry-format';

export interface SheetsMapStackCardProps {
	value: unknown;
	title: string;
	expectedType?: string;
	defaultSrid?: number;
	nullable?: boolean;
	nativePoint?: boolean;
	initialTextDraft?: GeometryTextDraft;
	readOnlyReason?: string | null;
	sheetsContext?: SheetsContextValue | null;
	queryClient?: QueryClient;
	/** Return or resolve false to keep the card open with the unsaved draft. */
	onCommit: (value: unknown) => boolean | Promise<boolean> | void;
	onCancel: () => void;
}

export function SheetsMapStackCard({
	sheetsContext,
	queryClient,
	readOnlyReason,
	nativePoint,
	onCommit,
	onCancel,
	...editorProps
}: SheetsMapStackCardProps) {
	const content = (
		<SheetsReadOnlyProvider readOnly={readOnlyReason}>
			<SheetsContext.Provider value={sheetsContext ?? null}>
				<div data-slot='sheets-map-stack-card' className='flex h-full min-h-0 flex-col'>
					<GeometryEditor
						{...editorProps}
						variant='card'
						expectedType={nativePoint ? 'Point' : editorProps.expectedType}
						readOnly={Boolean(readOnlyReason)}
						onFinishedEditing={(next) => {
							if (next === undefined) return onCancel();
							const shape = nativePoint ? parseGeometryValue(next)?.geojson : undefined;
							onCommit(shape?.type === 'Point'
								? (shape.coordinates.length ? { x: shape.coordinates[0], y: shape.coordinates[1] } : null)
								: next);
						}}
					/>
				</div>
			</SheetsContext.Provider>
		</SheetsReadOnlyProvider>
	);
	return queryClient ? <QueryClientProvider client={queryClient}>{content}</QueryClientProvider> : content;
}

export interface OpenGeometryMapCardOptions extends Omit<SheetsMapStackCardProps, 'onCancel'> {
	/** Preferred width in pixels. Defaults to 640, capped at the parent card width when known. */
	width?: number;
}

let nextMapCardId = 0;

/** Push a geometry editor without replacing any cards already on the stack. */
export function openGeometryMapCard(stack: CardStackApi, { width, onCommit, ...options }: OpenGeometryMapCardOptions) {
	const id = `sheets-map:${++nextMapCardId}`;
	const parentWidth = parseWidthToPixels(stack.top()?.width);
	const close = () => stack.dismiss(id, { cascade: false });
	return stack.push({
		id,
		title: options.title,
		width: width ?? Math.min(640, parentWidth ?? 640),
		Component: SheetsMapStackCard,
		props: {
			...options,
			onCommit: async (value: unknown) => {
				const result = await onCommit(value);
				if (result !== false) close();
				return result !== false;
			},
			onCancel: close,
		},
	});
}

type ContextualMapCardOptions = Omit<OpenGeometryMapCardOptions, 'sheetsContext' | 'queryClient'>;

export function useOpenGeometryMapCard() {
	const stack = useOptionalCardStack();
	const sheetsContext = useContext(SheetsContext);
	const queryClient = useContext(QueryClientContext);
	const readOnlyReason = useSheetsReadOnlyReason();
	if (!stack) return null;
	return (options: ContextualMapCardOptions) => openGeometryMapCard(stack, {
		...options,
		sheetsContext,
		queryClient,
		readOnlyReason: options.readOnlyReason ?? readOnlyReason,
	});
}
