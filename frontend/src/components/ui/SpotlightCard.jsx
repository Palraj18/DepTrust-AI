import { cn } from '@/utils/cn';

/**
 * Tactile architectural card with subtle cursor-aware spotlight illumination.
 */
export function SpotlightCard({ className, glass = false, liquid = false, beam = false, children, ...props }) {
  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      className={cn(
        'spotlight-card min-w-0 rounded-2xl transition-all duration-200 hover:border-[var(--border-strong)]',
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
