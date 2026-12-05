import { cn } from '@/utils/cn';
import { getToneStyles } from '@/utils/classification';

export function Badge({ tone = 'unsupported', className, children, title }) {
  return (
    <span
      title={title}
      style={getToneStyles(tone)}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight whitespace-normal [overflow-wrap:anywhere]',
        className
      )}
    >
      {children}
    </span>
  );
}

export function NeutralPill({ className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]',
        className
      )}
    >
      {children}
    </span>
  );
}
