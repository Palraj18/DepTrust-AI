import { cn } from '@/utils/cn';

export function Progress({ value = 0, max = 100, label, className }) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(value, safeMax));
  const pct = (clamped / safeMax) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamped}
      className={cn(
        'h-2 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]',
        className
      )}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-violet-600 via-indigo-500 to-sky-400 dark:from-violet-400 dark:via-indigo-400 dark:to-cyan-300 transition-[width] duration-300 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
