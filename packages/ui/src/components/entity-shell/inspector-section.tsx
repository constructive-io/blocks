import { cn } from '../../lib/utils';

export interface InspectorSectionProps {
	label: string;
	count?: number | string | null;
	actions?: React.ReactNode;
	className?: string;
	children: React.ReactNode;
}

export function InspectorSection({ label, count, actions, className, children }: InspectorSectionProps) {
	return (
		<section className={cn('overflow-hidden rounded-lg border', className)}>
			<header className='bg-muted/40 flex items-center gap-2 border-b px-3 py-1.5'>
				<span className='text-muted-foreground text-[10px] font-medium tracking-wider uppercase'>{label}</span>
				{count != null && <span className='text-muted-foreground/60 text-[10px] tabular-nums'>{count}</span>}
				{actions && <div className='ml-auto flex items-center gap-1.5'>{actions}</div>}
			</header>
			{children}
		</section>
	);
}
