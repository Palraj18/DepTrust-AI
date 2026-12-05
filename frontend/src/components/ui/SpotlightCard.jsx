import { cn } from '@/utils/cn';

/**
 * Tactile architectural card with subtle cursor-aware spotlight illumination and optional micro-tilt.
 */
export function SpotlightCard({
  className,
  glass = false,
  liquid = false,
  beam = false,
  tilt = false,
  children,
  ...props
}) {
  const handlePointerMove = (e) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mouse-x', `${x}px`);
    el.style.setProperty('--mouse-y', `${y}px`);
    if (tilt && rect.width > 0 && rect.height > 0) {
      const rx = ((0.5 - y / rect.height) * 4.2).toFixed(2);
      const ry = ((x / rect.width - 0.5) * 4.2).toFixed(2);
      el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(0)`;
    }
  };

  const handlePointerLeave = (e) => {
    if (tilt) {
      e.currentTarget.style.transform = '';
    }
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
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
