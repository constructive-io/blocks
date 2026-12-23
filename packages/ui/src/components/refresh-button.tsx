'use client';

import { RotateCw } from 'lucide-react';
import { useRef, useState } from 'react';

import { cn } from '../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export const HEADER_BUTTON =
	'flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent/50 hover:text-foreground';

const MIN_TURNS = 2;
const SPIN = 'animate-[spin_0.6s_linear_infinite]';

export interface RefreshButtonProps {
	onRefresh: () => void | Promise<unknown>;
	disabled?: boolean;
	label?: string;
	className?: string;
}

export function RefreshButton({ onRefresh, disabled = false, label = 'Refresh', className }: RefreshButtonProps) {
	const [spinning, setSpinning] = useState(false);
	const turns = useRef(0);
	const running = useRef(false);

	const refresh = () => {
		if (spinning) return;
		turns.current = 0;
		running.current = true;
		setSpinning(true);
		void Promise.resolve(onRefresh()).finally(() => {
			running.current = false;
		});
	};

	const turned = () => {
		turns.current += 1;
		if (turns.current >= MIN_TURNS && !running.current) setSpinning(false);
	};

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type='button'
					aria-label={label}
					aria-busy={spinning}
					onClick={refresh}
					disabled={disabled}
					className={cn(HEADER_BUTTON, 'disabled:pointer-events-none disabled:opacity-50', className)}
				>
					<RotateCw className={cn('size-3.5', spinning && SPIN)} onAnimationIteration={turned} />
				</button>
			</TooltipTrigger>
			<TooltipContent side='top' sideOffset={4}>
				{label}
			</TooltipContent>
		</Tooltip>
	);
}
