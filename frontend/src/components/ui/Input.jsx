import { forwardRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

const controlClasses =
  'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-150 hover:border-[var(--accent-primary)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:border-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-50';

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-[var(--density-control-h)] px-3 py-1.5',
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
        'flex px-3 py-2.5 leading-relaxed',
        controlClasses,
        className
      )}
      {...props}
    />
  );
});

export const NativeSelect = forwardRef(function NativeSelect({ className, children, ...props }, ref) {
  return (
    <div className="relative w-full">
      <select
        ref={ref}
        className={cn(
          'flex h-[var(--density-control-h)] appearance-none pl-3 pr-8 py-1.5 cursor-pointer',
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
