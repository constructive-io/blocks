'use client';

import { fieldLabel } from '../../cell-types/field-label';
import { GeometryEditor } from '../../grid/editors/geometry-editor';
import { useOpenGeometryMapCard } from '../../record/card-stack-map-card';
import type { EditorProps } from './editor-props';

export function GeometryEditorDom({ value, column, colKey, fieldMeta, onCommit, onCancel, readOnlyReason }: EditorProps) {
	const openMapCard = useOpenGeometryMapCard();
	// The declared shape (Point, Polygon, ...) from the table model; raw metadata only without a model.
	const expectedType = column?.value.geometrySubtype || fieldMeta?.type?.subtype || undefined;
	const defaultSrid = column?.value.srid ?? fieldMeta?.type?.encoding?.srid ?? undefined;
	const title = fieldLabel(column?.name ?? colKey);
	const nullable = Boolean(column?.nullable);
	return (
		<div data-slot='geometry-editor'>
			<GeometryEditor
				value={value}
				expectedType={expectedType}
				defaultSrid={defaultSrid}
				title={title}
				nullable={nullable}
				readOnly={Boolean(readOnlyReason)}
				onExpandToCard={openMapCard ? (draftValue, initialTextDraft) => {
					onCancel();
					openMapCard({ value: draftValue, initialTextDraft, expectedType, defaultSrid, title, nullable, readOnlyReason, onCommit });
				} : undefined}
				onFinishedEditing={(next) => (next === undefined ? onCancel() : onCommit(next))}
			/>
		</div>
	);
}
