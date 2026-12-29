'use client';

import { useContext, useRef, useState } from 'react';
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
	requireGeometry?: boolean;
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
	const stack = useOptionalCardStack();
	const [saveError, setSaveError] = useState<string | null>(null);
	const saveAttempt = useRef(0);
	const clearSaveError = () => {
		saveAttempt.current++;
		setSaveError(null);
	};
	const content = (
		<SheetsReadOnlyProvider readOnly={readOnlyReason}>
			<SheetsContext.Provider value={sheetsContext ?? null}>
				<div data-slot='sheets-map-stack-card' className='flex h-full min-h-0 flex-col'>
					<GeometryEditor
						{...editorProps}
						variant='card'
						expectedType={nativePoint ? 'Point' : editorProps.expectedType}
						readOnly={Boolean(readOnlyReason)}
						onEditPart={stack ? ({ index, value, expectedType, srid, commit }) => {
							openGeometryMapCard(stack, {
								title: `${editorProps.title} · ${value ? `Part ${index + 1}` : 'New part'}`,
								value,
								expectedType,
								defaultSrid: srid,
								requireGeometry: true,
								readOnlyReason,
								sheetsContext,
								queryClient,
								onCommit: (next) => {
									const part = parseGeometryValue(next);
									return Boolean(part && (part.srid ?? srid) === srid && commit(part.geojson));
								},
							});
						} : undefined}
						onDraftChange={clearSaveError}
						onFinishedEditing={async (next) => {
							clearSaveError();
							if (next === undefined) return onCancel();
							const attempt = saveAttempt.current;
							const shape = nativePoint ? parseGeometryValue(next)?.geojson : undefined;
							const result = await onCommit(shape?.type === 'Point'
								? (shape.coordinates.length ? { x: shape.coordinates[0], y: shape.coordinates[1] } : null)
								: next);
							if (result === false && saveAttempt.current === attempt) {
								setSaveError('Could not save changes. Check the field requirements or try again.');
							}
						}}
					/>
					{saveError && <p role='alert' className='text-destructive shrink-0 px-3 pb-2 text-xs'>{saveError}</p>}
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
