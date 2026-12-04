import { cn } from '@/utils/cn';

export function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'max-w-full animate-pulse rounded-lg bg-[var(--bg-surface-elevated)]',
        className
      )}
    />
  );
}

export function PageLoader({ label = 'Loading view...' }) {
  return (
    <div className="space-y-4 py-6" role="status" aria-label={label}>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
      <div className="grid gap-4 sm:grid-cols-3 pt-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
