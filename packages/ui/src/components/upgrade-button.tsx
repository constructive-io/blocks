'use client';

import { ExternalLink } from 'lucide-react';

import { cn } from '../lib/utils';
import { Button } from './button';

export type UpgradeButtonProps = {
	onClick?: () => void;
	label?: string;
	className?: string;
};

export function UpgradeButton({ onClick, label = 'Upgrade', className }: UpgradeButtonProps) {
	return (
		<Button
			type='button'
			variant='outline'
			size='xs'
			onClick={onClick}
			tabIndex={onClick ? undefined : -1}
			className={className}
		>
			{label}
			<ExternalLink className={cn('size-3')} />
		</Button>
	);
}
