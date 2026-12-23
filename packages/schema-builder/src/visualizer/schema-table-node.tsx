import { memo } from 'react';
import { Ellipsis, Table2 } from 'lucide-react';
import { Handle, Position, type NodeProps } from '@xyflow/react';

import { cn } from '@/lib/utils';
import { Button } from '@constructive-io/ui/button';
import { NodeIconTile } from '@constructive-io/ui/workspace-kit';
import { TooltipProvider } from '@constructive-io/ui/tooltip';
import { type TableField, type TableNode as TableNodeType } from '@/blocks/schema/schema-builder-core/lib/schema';
import { FieldConstraintIcons, NullableIndicator } from './field-constraint-icons';
import { InlineEditableName } from './inline-editable-name';

// Empty set for fallback when no connections are provided
const EMPTY_SET = new Set<string>();

function TableNodeComponent({ id, data }: NodeProps<TableNodeType>) {
  // Use pre-computed connections from parent (injected via node data)
  // This avoids calling useEdges() which would cause cascade re-renders
  const sourceConnections = data.connections?.source ?? EMPTY_SET;
  const targetConnections = data.connections?.target ?? EMPTY_SET;

  return (
    <TooltipProvider delayDuration={200}>
      {/* The kit's canvas node (NodeShell): a quiet bezel around a raised card, concentric 14/10px corners. */}
      <div
        data-selected={data.selected || undefined}
        className={cn(
          'border-foreground/[0.07] bg-muted/80 w-72 rounded-[14px] border p-[3px] font-mono',
          'transition-[border-color,box-shadow] duration-(--duration-moderate) ease-out motion-reduce:transition-none',
          data.selected && 'border-primary/50 shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_16%,transparent)]',
        )}
      >
       <div className='bg-card shadow-card rounded-[10px]'>
        <div className='flex items-center gap-2 border-b border-dashed border-foreground/10 py-2 ps-2.5 pe-1.5'>
          <NodeIconTile icon={Table2} />
          <div className='min-w-0 flex-1 truncate text-[13px] font-medium'>
            <InlineEditableName tableId={id} tableName={data.label} />
          </div>
          <Button
            size='icon-sm'
            variant='ghost'
            className='text-muted-foreground hover:text-foreground'
            aria-label='Open edit menu'
            onClick={(event) => {
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              event.currentTarget.dispatchEvent(
                new MouseEvent('contextmenu', {
                  bubbles: true,
                  cancelable: true,
                  clientX: rect.left,
                  clientY: rect.bottom,
                }),
              );
            }}
          >
            <Ellipsis className='size-3.5' aria-hidden='true' />
          </Button>
        </div>
        <div className='py-2 text-xs'>
          {data.fields.map((field: TableField) => {
            // Check if this field is involved in any edge connection
            // Source = this field is the origin of an edge (FK field pointing to another table)
            // Target = this field is the destination of an edge (PK field being referenced)
            const isSource = sourceConnections.has(field.name);
            const isTarget = targetConnections.has(field.name);

            // Show handles for all fields to enable drag-to-connect
            // Connected fields get solid handles, unconnected get transparent handles that show on hover
            const showSourceHandle = isSource || !isTarget; // Show source handle on right for non-target fields
            const showTargetHandle = isTarget || !isSource; // Show target handle on left for non-source fields

            return (
              <div key={field.name} className='group/field relative px-4'>
                <div className='flex items-center gap-1.5 border-dashed py-2 group-not-last:border-b'>
                  {/* Target handle: left side for incoming connections */}
                  {showTargetHandle && (
                    <Handle
                      type='target'
                      position={Position.Left}
                      id={field.name}
                      className={cn(
                        'size-2.5 rounded-full border-2 transition-[opacity,background-color,border-color] duration-(--duration-fast)',
                        isTarget
                          ? 'bg-foreground! border-background'
                          : 'border-border bg-background opacity-0 group-hover/field:opacity-100 hover:bg-primary hover:border-primary',
                      )}
                    />
                  )}

                  {/* Constraint icons (PK, FK, Unique) */}
                  <FieldConstraintIcons field={field} />

                  {/* Field name */}
                  <span className='truncate font-medium min-w-0 flex-1'>{field.name}</span>

                  {/* Nullable indicator */}
                  <NullableIndicator field={field} />

                  {/* Type badge */}
                  <span className='text-muted-foreground/60 shrink-0 text-right'>{field.type}</span>

                  {/* Source handle: right side for outgoing connections */}
                  {showSourceHandle && (
                    <Handle
                      type='source'
                      position={Position.Right}
                      id={field.name}
                      className={cn(
                        'size-2.5 rounded-full border-2 transition-[opacity,background-color,border-color] duration-(--duration-fast)',
                        isSource
                          ? 'bg-foreground! border-background'
                          : 'border-border bg-background opacity-0 group-hover/field:opacity-100 hover:bg-primary hover:border-primary',
                      )}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
       </div>
      </div>
    </TooltipProvider>
  );
}

export const TableNode = memo(TableNodeComponent);
