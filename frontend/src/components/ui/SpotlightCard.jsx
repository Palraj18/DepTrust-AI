import { cn } from '@/utils/cn';

/**
 * Tactile card with subtle cursor-aware spotlight illumination on fine-pointer devices.
 * Respects prefers-reduced-motion via CSS media query.
 */
export function SpotlightCard({ className, glass = false, liquid = false, children, ...props }) {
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
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
