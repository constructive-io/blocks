'use client';

import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react';

import type { EntityCanvasEdge } from './entity-canvas.types';

export function EntityEdge({
	sourceX,
	sourceY,
	targetX,
	targetY,
	sourcePosition,
	targetPosition,
	data,
	style = {},
}: EdgeProps<EntityCanvasEdge>) {
	const [edgePath] = getSmoothStepPath({
		sourceX,
		sourceY,
		sourcePosition,
		targetX,
		targetY,
		targetPosition,
		borderRadius: 12,
	});

	const highlighted = data?.highlighted ?? false;

	return (
		<BaseEdge
			path={edgePath}
			style={{
				...style,
				stroke: highlighted ? 'var(--color-foreground)' : 'var(--color-muted-foreground)',
				strokeWidth: highlighted ? 2.5 : 2,
				opacity: highlighted ? 1 : 0.55,
			}}
		/>
	);
}
