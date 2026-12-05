import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useId } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DrawerContent({ open, onOpenChange, className, title, description, children, ...props }) {
  const descriptionId = useId();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md transition-opacity duration-200" />
        <DialogPrimitive.Content
          aria-describedby={description ? descriptionId : undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-xl focus:outline-none',
            className
          )}
          {...props}
        >
          <MotionDiv
            initial={{ x: 24, opacity: 0.92 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="relative flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 px-5 sm:px-6 py-4">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[var(--accent-primary)]/45 to-transparent" aria-hidden="true" />
              <div className="min-w-0">
                <DialogPrimitive.Title className="font-display break-words text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)] [overflow-wrap:anywhere]">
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
                className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-transparent p-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto break-words px-4 py-5 [overflow-wrap:anywhere] sm:px-6">
              {children}
            </div>
          </MotionDiv>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
