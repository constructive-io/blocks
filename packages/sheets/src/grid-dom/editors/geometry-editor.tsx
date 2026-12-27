'use client';

import { fieldLabel } from '../../cell-types/field-label';
import { GeometryEditor } from '../../grid/editors/geometry-editor';
import type { EditorProps } from './editor-props';

export function GeometryEditorDom({ value, column, colKey, fieldMeta, onCommit, onCancel }: EditorProps) {
	// The declared shape (Point, Polygon, ...) from the table model; raw metadata only without a model.
	const expectedType = column?.value.geometrySubtype || fieldMeta?.type?.subtype || undefined;
	const defaultSrid = column?.value.srid ?? fieldMeta?.type?.encoding?.srid ?? undefined;
	return (
		<div data-slot='geometry-editor'>
			<GeometryEditor
				value={value}
				expectedType={expectedType}
				defaultSrid={defaultSrid}
				title={fieldLabel(column?.name ?? colKey)}
				nullable={Boolean(column?.nullable)}
				onFinishedEditing={(next) => (next === undefined ? onCancel() : onCommit(next))}
			/>
		</div>
	);
}
