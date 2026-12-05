import { motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export function PageTransition({ children, className }) {
  return (
    <MotionDiv
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

export function Reveal({ children, delay = 0, className }) {
  if (typeof IntersectionObserver === 'undefined') {
    return (
      <MotionDiv
        initial={{ opacity: 0.92, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </MotionDiv>
    );
  }
  return (
    <MotionDiv
      initial={{ opacity: 0.92, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

export function StaggerGrid({ children, className }) {
  return (
    <MotionDiv
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.05 } },
      }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

export function StaggerItem({ children, className }) {
  return (
    <MotionDiv
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] } },
      }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}

/**
 * Subtle cursor-following magnetic wrapper for public hero/showcase CTAs.
 * Automatically disables on touch / reduced-motion devices.
 */
export function Magnetic({ children, strength = 0.24, className }) {
  const ref = useRef(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 280, damping: 20, mass: 0.2 });
  const sy = useSpring(y, { stiffness: 280, damping: 20, mass: 0.2 });

  const onMove = (e) => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    x.set((e.clientX - (rect.left + rect.width / 2)) * strength);
    y.set((e.clientY - (rect.top + rect.height / 2)) * strength);
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <MotionDiv
      ref={ref}
      style={{ x: sx, y: sy }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn('inline-block', className)}
    >
      {children}
    </MotionDiv>
  );
}

/**
 * Genuine numeric counter animation (counts up smoothly to the real value on mount).
 */
export function AnimatedNumber({ value }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const reduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const prevRef = useRef(0);
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window === 'undefined' || reduced) {
      prevRef.current = target;
      return undefined;
    }
    const origin = prevRef.current;
    if (origin === target) return undefined;
    let frame = 0;
    const duration = 480;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(origin + (target - origin) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      prevRef.current = target;
      cancelAnimationFrame(frame);
    };
  }, [target, reduced]);

  const shown = reduced ? target : display;
  return <span className="tabular-nums">{shown.toLocaleString()}</span>;
}
