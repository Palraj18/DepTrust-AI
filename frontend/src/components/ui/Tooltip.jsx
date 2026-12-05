import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/utils/cn';

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({ className, sideOffset = 6, collisionPadding = 12, children, ...props }) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions
        className={cn(
          'z-[85] max-w-xs rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/96 px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] shadow-xl backdrop-blur-md',
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="fill-[var(--bg-surface)]" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

export function InfoTooltip({ label, children, side = 'top' }) {
  return (
    <TooltipProvider delayDuration={180}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side}>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function TermTooltip({ term, explanation, side = 'top', className }) {
  return (
    <InfoTooltip label={explanation} side={side}>
      <button
        type="button"
        aria-label={`About ${term}`}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[var(--text-muted)] underline decoration-dotted underline-offset-2 hover:text-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-help',
          className
        )}
      >
        <span>{term}</span>
        <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      </button>
    </InfoTooltip>
  );
}
