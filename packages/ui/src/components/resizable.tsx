'use client';

import * as React from 'react';
import { GripVerticalIcon } from 'lucide-react';
import * as ResizablePrimitive from 'react-resizable-panels';

import { cn } from '../lib/utils';

type ResizablePanelGroupProps = React.ComponentProps<typeof ResizablePrimitive.Group> & {
	/** @deprecated Use `orientation` instead. Retained for backward-compatible callers. */
	direction?: 'horizontal' | 'vertical';
	/** @deprecated Persistence is handled via `defaultLayout` / `onLayoutChanged` in v4. */
	autoSaveId?: string;
};

function ResizablePanelGroup({
	className,
	orientation,
	direction,
	autoSaveId: _autoSaveId,
	...props
}: ResizablePanelGroupProps) {
	const resolvedOrientation = orientation ?? direction ?? 'horizontal';
	return (
		<ResizablePrimitive.Group
			data-slot="resizable-panel-group"
			data-panel-group-direction={resolvedOrientation}
			orientation={resolvedOrientation}
			className={cn('flex h-full w-full aria-[orientation=vertical]:flex-col', className)}
			{...props}
		/>
	);
}

function ResizablePanel({ ...props }: React.ComponentProps<typeof ResizablePrimitive.Panel>) {
	return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />;
}

function ResizableHandle({
	withHandle,
	className,
	...props
}: React.ComponentProps<typeof ResizablePrimitive.Separator> & {
	withHandle?: boolean;
}) {
	return (
		<ResizablePrimitive.Separator
			data-slot="resizable-handle"
			className={cn(
				`bg-border focus-visible:ring-ring relative flex w-px items-center justify-center after:absolute after:inset-y-0
				after:left-1/2 after:w-2 after:-translate-x-1/2 pointer-coarse:after:w-6 focus-visible:ring-[3px] focus-visible:ring-ring/50
				focus-visible:outline-hidden aria-[orientation=horizontal]:h-px
				aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:left-0
				aria-[orientation=horizontal]:after:h-2 aria-[orientation=horizontal]:pointer-coarse:after:h-6 aria-[orientation=horizontal]:after:w-full
				aria-[orientation=horizontal]:after:translate-x-0
				aria-[orientation=horizontal]:after:-translate-y-1/2
				[&[aria-orientation=horizontal]>div]:rotate-90`,
				className,
			)}
			{...props}
		>
			{withHandle && (
				<div className='bg-border z-10 flex h-4 w-3 items-center justify-center rounded-xs border'>
					<GripVerticalIcon className='size-2.5' />
				</div>
			)}
		</ResizablePrimitive.Separator>
	);
}

const { usePanelRef } = ResizablePrimitive;

export { ResizablePanelGroup, ResizablePanel, ResizableHandle, usePanelRef };
