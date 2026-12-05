import { cn } from '@/utils/cn';

export function Card({ className, glass = false, liquid = false, beam = false, children, ...props }) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-2xl transition-colors duration-200',
        liquid ? 'surface-liquid' : glass ? 'surface-glass' : 'surface-card',
        beam && 'border-beam',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div
      className={cn('flex flex-col space-y-1 p-[var(--density-card-p)] pb-3', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }) {
  return (
    <h3
      className={cn(
        'font-display text-sm sm:text-[15px] font-semibold tracking-tight text-[var(--text-primary)]',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }) {
  return (
    <p className={cn('text-xs text-[var(--text-secondary)] leading-relaxed', className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }) {
  return (
    <div className={cn('p-[var(--density-card-p)] pt-2', className)} {...props}>
      {children}
    </div>
  );
}
