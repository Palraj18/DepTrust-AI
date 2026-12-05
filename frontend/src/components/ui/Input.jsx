import { forwardRef, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

const controlClasses =
  'w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/55 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] transition-all duration-200 hover:border-[var(--accent-primary)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/45 focus-visible:border-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-50';

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-[var(--density-control-h)] px-3.5 py-1.5',
        controlClasses,
        className
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex px-3.5 py-2.5 leading-relaxed',
        controlClasses,
        className
      )}
      {...props}
    />
  );
});

export const CodeEditorSurface = forwardRef(function CodeEditorSurface(
  { className, value = '', onChange, languageLabel, ...props },
  ref
) {
  const lineCount = useMemo(() => {
    const lines = String(value || '').split('\n').length;
    return Math.max(lines, 8);
  }, [value]);

  return (
    <div
      className={cn(
        'group relative flex overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-obsidian)]/95 shadow-inner transition-colors focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]/35',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="select-none border-r border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-2.5 py-3 text-right font-mono text-[11px] leading-[1.6] text-[var(--text-muted)]"
      >
        {Array.from({ length: lineCount }).map((_, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        {languageLabel && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2 z-10 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]"
          >
            {languageLabel}
          </span>
        )}
        <textarea
          ref={ref}
          value={value}
          onChange={onChange}
          spellCheck={false}
          className="h-full w-full resize-y bg-transparent px-3.5 py-3 font-mono text-xs leading-[1.6] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
      </div>
    </div>
  );
});

export const NativeSelect = forwardRef(function NativeSelect({ className, children, ...props }, ref) {
  return (
    <div className="relative w-full">
      <select
        ref={ref}
        className={cn(
          'flex h-[var(--density-control-h)] appearance-none pl-3.5 pr-8 py-1.5 cursor-pointer',
          controlClasses,
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
        aria-hidden="true"
      />
    </div>
  );
});
