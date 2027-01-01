import { Button } from '@constructive-io/ui/button';
import { CircleArrowUp, X } from 'lucide-react';

const ICON_SIZE = 22;

export type UpdateToastProps = {
  version: string | null;
  onDismiss: () => void;
  onRestart: () => void;
};

export function UpdateToast({ version, onDismiss, onRestart }: UpdateToastProps) {
  return (
    <div
      role="status"
      data-testid="update-toast"
      className="relative grid w-[248px] grid-cols-[32px_1fr] gap-x-2.5 gap-y-2 rounded-[12px] border border-border bg-popover p-3 text-popover-foreground shadow-lg dark:shadow-[0_10px_15px_-3px_rgba(0,0,0,0.4),0_4px_6px_-4px_rgba(0,0,0,0.4)]"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="absolute top-1.5 right-1.5 rounded-lg text-muted-foreground hover:text-foreground"
      >
        <X aria-hidden className="size-4" />
      </Button>
      <span aria-hidden className="flex items-start justify-center text-primary">
        <CircleArrowUp size={ICON_SIZE} strokeWidth={2} className="shrink-0 translate-y-0.5" />
      </span>
      <div className="min-w-0 pr-6">
        <div className="text-base leading-5 font-medium whitespace-nowrap">Update ready</div>
        {version !== null && (
          <div className="text-2xs font-mono whitespace-nowrap text-muted-foreground">
            {version}
          </div>
        )}
      </div>
      <div className="col-span-2 grid grid-cols-2 gap-1.5">
        <Button type="button" variant="ghost" size="xs" onClick={onDismiss} className="w-full">
          Later
        </Button>
        <Button type="button" variant="default" size="xs" onClick={onRestart} className="w-full">
          Restart
        </Button>
      </div>
    </div>
  );
}
