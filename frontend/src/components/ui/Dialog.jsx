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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm transition-opacity duration-200" />
        <DialogPrimitive.Content
          aria-describedby={description ? descriptionId : undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl focus:outline-none transition-transform duration-200',
            className
          )}
          {...props}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/45 px-5 sm:px-6 py-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-display break-words text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description id={descriptionId} className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close panel"
              className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border border-transparent p-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto break-words px-4 py-5 [overflow-wrap:anywhere] sm:px-6">
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
