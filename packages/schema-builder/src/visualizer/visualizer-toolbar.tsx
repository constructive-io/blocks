'use client';

import { useCardStack } from '@constructive-io/ui/stack';

import { Link2, Scan, Table2 } from 'lucide-react';
import { TooltipIconButton } from '@constructive-io/ui/workspace-kit';

import { CARD_WIDTHS } from '@/blocks/schema/schema-builder-core/lib/stack/card-widths';
import { RelationshipCard } from '../relationships';
import { CreateTableCard } from '../tables';

interface VisualizerToolbarProps {
	onFitView: () => void;
}

export function VisualizerToolbar({ onFitView }: VisualizerToolbarProps) {
	const stack = useCardStack();

	const handleCreateTable = () => {
		stack.push({
			id: 'create-table-select-model',
			title: 'Create table',
			description: 'Securely create a new table based on its access model',
			Component: CreateTableCard,
			props: {},
			width: CARD_WIDTHS.extraWide,
		});
	};

	const handleCreateRelationship = () => {
		stack.push({
			id: 'create-relationship',
			title: 'Create relationship',
			Component: RelationshipCard,
			props: { editingRelationship: null },
			width: CARD_WIDTHS.medium,
		});
	};

	return (
		<div role='toolbar' aria-label='Diagram' className='bg-card shadow-card-lg flex items-center gap-0.5 rounded-lg p-0.5'>
			<TooltipIconButton label='Create table' extendHitArea={false} onClick={handleCreateTable}>
				<Table2 aria-hidden='true' className='size-3.5' />
			</TooltipIconButton>
			<TooltipIconButton label='Create relationship' extendHitArea={false} onClick={handleCreateRelationship}>
				<Link2 aria-hidden='true' className='size-3.5' />
			</TooltipIconButton>
			<span aria-hidden='true' className='bg-border mx-0.5 h-4 w-px' />
			<TooltipIconButton label='Fit to view' extendHitArea={false} onClick={onFitView}>
				<Scan aria-hidden='true' className='size-3.5' />
			</TooltipIconButton>
		</div>
	);
}
