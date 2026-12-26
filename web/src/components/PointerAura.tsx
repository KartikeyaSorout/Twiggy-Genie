import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

/**
 * Smooth spring-interpolated Twiggy Genie logo pointer follower + soft botanical aura.
 */
export function PointerAura() {
  const [visible, setVisible] = useState(false);
  const rawX = useMotionValue(-300);
  const rawY = useMotionValue(-300);

  const glowX = useSpring(rawX, { stiffness: 160, damping: 24, mass: 0.5 });
  const glowY = useSpring(rawY, { stiffness: 160, damping: 24, mass: 0.5 });

  const logoX = useSpring(rawX, { stiffness: 360, damping: 28 });
  const logoY = useSpring(rawY, { stiffness: 360, damping: 28 });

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
      {/* Subtle forest-green ambient spotlight */}
      <motion.div
        style={{
          x: glowX,
          y: glowY,
          translateX: '-50%',
          translateY: '-50%',
          background:
            'radial-gradient(240px circle, rgba(47, 125, 67, 0.08), rgba(22, 68, 41, 0.03) 45%, transparent 72%)',
        }}
        className="w-[460px] h-[460px] rounded-full"
      />

      {/* Smooth trailing Twiggy logo badge */}
      <motion.div
        style={{
          x: logoX,
          y: logoY,
          translateX: '14px',
          translateY: '14px',
        }}
        className="fixed top-0 left-0 w-7 h-7 rounded-full bg-white/95 border border-[#BFD1C4] shadow-md flex items-center justify-center overflow-hidden"
      >
        <img
          src="/logo.jpg"
          alt=""
          className="w-5 h-5 object-contain mix-blend-multiply"
        />
      </motion.div>
    </div>
  );
}
