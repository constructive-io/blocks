'use client';

import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';

import { cn } from '../../lib/utils';

/**
 * List-and-detail views below the split breakpoint (`@3xl/view`) show one pane at a time:
 * the list first, the detail once something is chosen, with a way back. At the breakpoint
 * and above both panes always show and this state is ignored.
 */
export function useNarrowPanes() {
	const [pane, setPane] = useState<'list' | 'detail'>('list');
	return {
		/** Classes for the list pane: hidden on narrow screens while the detail is open. */
		listClassName: cn('w-full @3xl/view:w-72', pane === 'detail' && 'hidden @3xl/view:flex'),
		/** Classes for the detail pane: hidden on narrow screens while the list is open. */
		detailClassName: cn('flex min-w-0 flex-1 flex-col', pane === 'list' && 'hidden @3xl/view:flex'),
		showDetail: () => setPane('detail'),
		showList: () => setPane('list'),
	};
}

/** Top of the detail pane on narrow screens: back to the list. */
export function NarrowPaneBack({ label, onClick }: { label: string; onClick: () => void }) {
	return (
		<button
			type='button'
			onClick={onClick}
			className='text-muted-foreground hover:text-foreground flex h-9 shrink-0 cursor-pointer items-center gap-1 border-b px-3 text-[13px] @3xl/view:hidden'
		>
			<ChevronLeft aria-hidden='true' className='size-3.5' />
			{label}
		</button>
	);
}
