import { cn } from '@/utils/cn';

export function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'max-w-full rounded-xl border border-[var(--border-subtle)]/60 skeleton-shimmer',
        className
      )}
    />
  );
}

export function PageLoader({ label = 'Loading view...' }) {
  return (
    <div className="space-y-5 py-6" role="status" aria-label={label}>
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3 pt-1">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
