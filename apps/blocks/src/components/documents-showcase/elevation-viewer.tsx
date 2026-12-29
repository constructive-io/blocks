'use client';

import type { MimeRendererContext } from '@constructive-io/blocks-ui';

export default function ElevationViewer({ resolvedContent, slot }: MimeRendererContext) {
  const levels = typeof resolvedContent === 'string' && resolvedContent.trim()
    ? resolvedContent.trim().split(/\s+/).map(Number)
    : [];
  if (levels.length < 2 || levels.some((level) => !Number.isFinite(level))) {
    return <p className="text-sm text-muted-foreground">No elevation samples to display.</p>;
  }

  const min = Math.min(...levels);
  const max = Math.max(...levels);
  const points = levels.map((level, index) => {
    const x = 12 + (index / (levels.length - 1)) * 296;
    const y = 106 - ((level - min) / (max - min || 1)) * 88;
    return `${x},${y}`;
  }).join(' ');

  return (
    <figure className="space-y-2 rounded-md border border-border bg-background p-3">
      <svg aria-label="Elevation profile" className="w-full rounded bg-muted text-foreground" role="img" viewBox="0 0 320 120">
        <path d="M12 106H308 M12 62H308 M12 18H308" fill="none" opacity=".2" stroke="currentColor" />
        <polyline fill="none" points={points} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Lazy elevation viewer{slot === 'full' ? ` · ${levels.length} samples · ${min}–${max} m` : ''}
      </figcaption>
    </figure>
  );
}
