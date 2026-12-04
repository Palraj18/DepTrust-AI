import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useId } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DrawerContent({ open, onOpenChange, className, title, description, children, ...props }) {
  const descriptionId = useId();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs" />
        <DialogPrimitive.Content
          aria-describedby={description ? descriptionId : undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl focus:outline-none',
            className
          )}
          {...props}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="break-words text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description id={descriptionId} className="mt-1 text-xs text-[var(--text-secondary)]">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close panel"
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto break-words px-4 py-5 [overflow-wrap:anywhere] sm:px-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
