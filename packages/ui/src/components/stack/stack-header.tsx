'use client';

import * as React from 'react';
import { ChevronRight } from 'lucide-react';

import { cn } from '../../lib/utils';

import type { CardSpec } from './stack.types';

// =============================================================================
// Size Variants
// =============================================================================

type HeaderSize = 'sm' | 'md' | 'lg';

const sizeStyles = {
  sm: {
    title: 'text-sm font-semibold',
    description: 'text-xs',
    height: 'h-12',
    heightWithDesc: 'h-14',
  },
  md: {
    title: 'text-base font-semibold',
    description: 'text-sm',
    height: 'h-14',
    heightWithDesc: 'h-18',
  },
  lg: {
    title: 'text-lg font-semibold',
    description: 'text-sm',
    height: 'h-16',
    heightWithDesc: 'h-20',
  },
} satisfies Record<HeaderSize, { title: string; description: string; height: string; heightWithDesc: string }>;

// =============================================================================
// Component
// =============================================================================

export type StackHeaderProps = {
  /** The card spec */
  card: CardSpec;
  /** Close handler */
  onClose: () => void;
  /** Additional class names */
  className?: string;
  /** Custom title renderer */
  renderTitle?: (card: CardSpec) => React.ReactNode;
};

export function StackHeader({ card, onClose, className, renderTitle }: StackHeaderProps) {
  const title = renderTitle ? renderTitle(card) : card.title;
  const hasDescription = !!card.description;
  const size = card.headerSize ?? 'md';
  const styles = sizeStyles[size];

  return (
    <div
      data-slot="stack-header"
      className={cn(
        'flex shrink-0 items-center justify-between gap-3',
        'border-b border-border',
        size === 'lg' ? 'px-6' : 'px-4',
        hasDescription ? styles.heightWithDesc : styles.height,
        className
      )}
    >
      {/* Leading Icon + Title & Description */}
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        {card.icon && (
          <div
            data-slot="stack-header-icon"
            className={cn(
              'flex shrink-0 items-center justify-center rounded-xl bg-muted/80 text-foreground ring-1 ring-border/60',
              size === 'sm' ? 'size-8' : 'size-10',
            )}
            aria-hidden="true"
          >
            {card.icon}
          </div>
        )}
        <div className="flex-1 min-w-0">
          {title && (
            <h2 className={cn('text-foreground truncate', styles.title)} title={typeof title === 'string' ? title : undefined}>
              {title}
            </h2>
          )}
          {card.description && (
            <p className={cn('text-muted-foreground truncate', styles.description)} title={card.description}>
              {card.description}
            </p>
          )}
        </div>
      </div>

      {/* Close button */}
      {card.dismissable !== false && (
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center',
            'rounded-lg border border-border',
            'text-muted-foreground hover:text-foreground',
            'hover:bg-muted/50',
            'transition-[color,background-color,border-color,text-decoration-color,fill,stroke,box-shadow]',
            'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
          )}
          aria-label="Close"
        >
          <ChevronRight className="size-4.5" />
        </button>
      )}
    </div>
  );
}

export type StackHeaderSlotProps = {
  /** Additional class names */
  className?: string;
  children: React.ReactNode;
};

/** Slot for custom header content */
export function StackHeaderSlot({ className, children }: StackHeaderSlotProps) {
  return (
    <div
      data-slot="stack-header-slot"
      className={cn('flex h-12 shrink-0 items-center', 'border-b border-border', 'px-4', className)}
    >
      {children}
    </div>
  );
}
