import { useEffect, useRef, useState } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { HelpCircle, Info } from 'lucide-react';
import { cn } from '@/utils/cn';
import { TERMINOLOGY_GUIDE } from '@/utils/terminology';

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

const TONE_SURFACE_CLASSES = {
  default: 'border-cyan-500/35 dark:border-cyan-400/30',
  info: 'border-cyan-500/40 dark:border-cyan-400/35',
  uncertain: 'border-violet-500/45 dark:border-violet-400/40',
  vuln: 'border-rose-500/45 dark:border-rose-400/40',
  absent: 'border-amber-500/45 dark:border-amber-400/40',
  exists: 'border-teal-500/45 dark:border-teal-400/40',
};

const TONE_TITLE_CLASSES = {
  default: 'text-cyan-700 dark:text-cyan-300',
  info: 'text-cyan-700 dark:text-cyan-300',
  uncertain: 'text-violet-700 dark:text-violet-300',
  vuln: 'text-rose-700 dark:text-rose-300',
  absent: 'text-amber-700 dark:text-amber-300',
  exists: 'text-teal-700 dark:text-teal-300',
};

export function TooltipContent({
  className,
  sideOffset = 8,
  collisionPadding = 12,
  tone = 'default',
  children,
  ref,
  ...props
}) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        avoidCollisions
        className={cn(
          'dt-tooltip-content dt-tooltip-glass z-[95] max-w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]',
          'ring-1 ring-inset ring-violet-500/15 dark:ring-cyan-400/10',
          TONE_SURFACE_CLASSES[tone] || TONE_SURFACE_CLASSES.default,
          className
        )}
        {...props}
      >
        <div className="space-y-1.5">{children}</div>
        <TooltipPrimitive.Arrow
          width={11}
          height={6}
          className="fill-[var(--bg-surface)] drop-shadow-[0_1px_1px_rgba(2,6,23,0.35)]"
        />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}

function ConceptBody({ entry }) {
  if (!entry) return null;
  const tone = entry.tone || 'default';
  return (
    <div className="space-y-1.5 text-left">
      <p className={cn('font-display text-[11.5px] font-bold tracking-tight', TONE_TITLE_CLASSES[tone])}>
        {entry.title}
      </p>
      {entry.summary && <p className="text-[11.5px] text-[var(--text-secondary)]">{entry.summary}</p>}
      {entry.paragraphs?.map((paragraph, idx) => (
        <p key={idx} className="text-[11.5px] text-[var(--text-secondary)]">
          {paragraph}
        </p>
      ))}
      {entry.bullets?.length > 0 && (
        <ul className="space-y-0.5 text-[11px] text-[var(--text-secondary)] list-disc pl-3.5">
          {entry.bullets.map((bullet, idx) => (
            <li key={idx}>{bullet}</li>
          ))}
        </ul>
      )}
      {entry.footer && (
        <p className="pt-0.5 text-[11px] font-medium text-[var(--text-primary)]">{entry.footer}</p>
      )}
    </div>
  );
}

/**
 * Shared interactive tooltip trigger supporting desktop hover, keyboard focus, click/tap
 * toggle, outside-tap dismissal, and Escape key dismissal without extra dependencies.
 */
function InteractiveTooltipShell({
  ariaLabel,
  buttonClassName,
  side = 'top',
  tone = 'default',
  triggerContent,
  tooltipBody,
}) {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const triggerRef = useRef(null);
  const contentRef = useRef(null);
  const open = pinnedOpen || hoverOpen;

  useEffect(() => {
    if (!pinnedOpen || typeof document === 'undefined') return undefined;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (triggerRef.current?.contains(target) || contentRef.current?.contains(target)) {
        return;
      }
      setPinnedOpen(false);
      setHoverOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPinnedOpen(false);
        setHoverOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [pinnedOpen]);

  const handleOpenChange = (next) => {
    setHoverOpen(next);
    if (!next && !pinnedOpen) {
      setPinnedOpen(false);
    }
  };

  const handleTogglePin = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setPinnedOpen((prev) => {
      const next = !prev;
      if (!next) setHoverOpen(false);
      return next;
    });
  };

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={handleOpenChange}>
        <TooltipTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            data-tooltip-trigger="true"
            aria-label={ariaLabel}
            aria-expanded={open}
            onClick={handleTogglePin}
            className={cn(
              buttonClassName,
              pinnedOpen && 'text-[var(--accent-primary)] bg-[var(--accent-soft)]'
            )}
          >
            {triggerContent}
          </button>
        </TooltipTrigger>
        <TooltipContent ref={contentRef} side={side} tone={tone}>
          {tooltipBody}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function InfoTooltip({ label, children, side = 'top', tone = 'default' }) {
  return (
    <TooltipProvider delayDuration={160}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side} tone={tone}>
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ConceptTooltip({
  concept,
  label,
  title,
  tone,
  side = 'top',
  ariaLabel,
  className,
  children,
}) {
  const entry = concept ? TERMINOLOGY_GUIDE[concept] : null;
  const resolvedTone = tone || entry?.tone || 'info';
  const resolvedAria = ariaLabel || `Explain ${entry?.title || title || 'this term'}`;

  const body = entry ? (
    <ConceptBody entry={entry} />
  ) : (
    <div className="space-y-1 text-left">
      {title && (
        <p className={cn('font-display text-[11.5px] font-bold tracking-tight', TONE_TITLE_CLASSES[resolvedTone])}>
          {title}
        </p>
      )}
      <div className="text-[11.5px] text-[var(--text-secondary)]">{label}</div>
    </div>
  );

  return (
    <InteractiveTooltipShell
      ariaLabel={resolvedAria}
      side={side}
      tone={resolvedTone}
      buttonClassName={cn(
        'inline-flex items-center justify-center gap-1 rounded-full p-0.5 text-[var(--text-muted)] transition-colors',
        'hover:text-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-help',
        className
      )}
      triggerContent={children || <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      tooltipBody={body}
    />
  );
}

export function TermTooltip({ term, explanation, concept, side = 'top', className }) {
  const entry = concept ? TERMINOLOGY_GUIDE[concept] : null;
  const resolvedTone = entry?.tone || 'default';

  return (
    <InteractiveTooltipShell
      ariaLabel={`About ${term}`}
      side={side}
      tone={resolvedTone}
      buttonClassName={cn(
        'inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[var(--text-muted)] underline decoration-dotted underline-offset-2',
        'hover:text-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-help',
        className
      )}
      triggerContent={
        <>
          <span>{term}</span>
          <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        </>
      }
      tooltipBody={entry ? <ConceptBody entry={entry} /> : explanation}
    />
  );
}
