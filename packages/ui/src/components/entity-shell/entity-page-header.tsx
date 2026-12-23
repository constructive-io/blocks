'use client';

import { ArrowLeft, Boxes, List, Network } from 'lucide-react';

import { NavCount } from '../workspace-kit/nav';
import { Segmented, TooltipIconButton, ViewHeader } from '../workspace-kit/primitives';

export type EntityViewMode = 'list' | 'map';

export interface EntityPageHeaderProps {
	title: string;
	count?: number | null;
	view: EntityViewMode | null;
	onViewChange: (view: EntityViewMode) => void;
	onBack?: () => void;
	actions?: React.ReactNode;
}

const VIEW_OPTIONS = [
	{ value: 'list', label: 'List', icon: List },
	{ value: 'map', label: 'Map', icon: Network },
] satisfies { value: EntityViewMode; label: string; icon: typeof List }[];

/** The entity views' header: title and count, a list/map switch, and the view's actions. */
export function EntityPageHeader({ title, count, view, onViewChange, onBack, actions }: EntityPageHeaderProps) {
	return (
		<ViewHeader
			icon={Boxes}
			title={
				<span className='flex min-w-0 items-center gap-2'>
					{onBack ? (
						<TooltipIconButton label='Back' side='bottom' onClick={onBack} className='-ml-1'>
							<ArrowLeft aria-hidden='true' className='size-3.5' />
						</TooltipIconButton>
					) : null}
					<span className='truncate'>{title}</span>
					{count != null ? <NavCount value={count} /> : null}
				</span>
			}
		>
			{actions}
			{view ? <Segmented label='View mode' value={view} options={VIEW_OPTIONS} onChange={onViewChange} /> : null}
		</ViewHeader>
	);
}
