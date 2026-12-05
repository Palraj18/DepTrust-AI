import { motion } from 'motion/react';

const MotionDiv = motion.div;

export function PageTransition({ children, className }) {
  return (
    <MotionDiv
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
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
        initial={{ opacity: 0.92, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </MotionDiv>
    );
  }
  return (
    <MotionDiv
      initial={{ opacity: 0.92, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.24, delay, ease: [0.22, 1, 0.36, 1] }}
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
        visible: { transition: { staggerChildren: 0.045 } },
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
        hidden: { opacity: 0, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } },
      }}
      className={className}
    >
      {children}
    </MotionDiv>
  );
}
