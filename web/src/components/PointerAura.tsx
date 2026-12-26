import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

/**
 * Subtle warm cursor spotlight & trailing ring that follows the pointer smoothly
 * on non-touch screens without blocking clicks.
 */
export function PointerAura() {
  const [visible, setVisible] = useState(false);
  const rawX = useMotionValue(-300);
  const rawY = useMotionValue(-300);

  const glowX = useSpring(rawX, { stiffness: 180, damping: 26, mass: 0.5 });
  const glowY = useSpring(rawY, { stiffness: 180, damping: 26, mass: 0.5 });

  const dotX = useSpring(rawX, { stiffness: 500, damping: 32 });
  const dotY = useSpring(rawY, { stiffness: 500, damping: 32 });

  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const onMove = (e: MouseEvent) => {
      setVisible(true);
      rawX.set(e.clientX);
      rawY.set(e.clientY);
    };
    const onLeave = () => setVisible(false);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [rawX, rawY]);

  if (!visible) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden hidden lg:block">
      {/* Soft warm ambient spotlight */}
      <motion.div
        style={{
          x: glowX,
          y: glowY,
          translateX: '-50%',
          translateY: '-50%',
          background:
            'radial-gradient(240px circle, rgba(200, 75, 36, 0.08), rgba(242, 182, 61, 0.03) 45%, transparent 72%)',
        }}
        className="w-[480px] h-[480px] rounded-full"
      />
      {/* Delicate pointer follower ring */}
      <motion.div
        style={{
          x: dotX,
          y: dotY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        className="fixed top-0 left-0 w-5 h-5 rounded-full border border-[#C84B24]/35 bg-[#C84B24]/5"
      />
    </div>
  );
}
