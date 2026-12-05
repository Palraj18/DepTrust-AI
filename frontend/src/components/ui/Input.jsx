import { forwardRef, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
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
  const gutterRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const lineCount = useMemo(() => {
    const lines = String(value || '').split('\n').length;
    return Math.max(lines, 8);
  }, [value]);

  const handleCopy = async () => {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] dark:bg-[var(--bg-obsidian)]/95 shadow-inner transition-colors focus-within:border-[var(--accent-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]/35',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/65 px-3 py-1.5 text-[10.5px] font-mono text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]/70" aria-hidden="true" />
          <span className="uppercase tracking-wider">{languageLabel || 'PLAIN TEXT'}</span>
          <span>· {lineCount} ln</span>
        </div>
        {String(value || '').length > 0 && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-teal-500" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>

      <div className="relative flex flex-1 min-h-0">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/40 px-2.5 py-3 text-right font-mono text-[11px] leading-[1.6] text-[var(--text-muted)]"
        >
          {Array.from({ length: lineCount }).map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          ref={ref}
          value={value}
          onChange={onChange}
          onScroll={(e) => {
            if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
          }}
          spellCheck={false}
          className="h-full min-h-[170px] w-full resize-y bg-transparent px-3.5 py-3 font-mono text-xs leading-[1.6] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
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
