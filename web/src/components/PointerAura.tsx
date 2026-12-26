import { useEffect, useRef } from 'react';

/**
 * Zero-latency hardware-accelerated Twiggy logo pointer follower + soft ambient glow.
 * Uses direct DOM transform via requestAnimationFrame to eliminate spring lag.
 */
export function PointerAura() {
  const glowRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let rafId = 0;
    let latestX = -300;
    let latestY = -300;
    let isVisible = false;

    const updatePositions = () => {
      rafId = 0;
      if (badgeRef.current) {
        badgeRef.current.style.opacity = isVisible ? '1' : '0';
        badgeRef.current.style.transform = `translate3d(${latestX + 14}px, ${latestY + 14}px, 0)`;
      }
      if (glowRef.current) {
        glowRef.current.style.opacity = isVisible ? '1' : '0';
        glowRef.current.style.transform = `translate3d(${latestX - 220}px, ${latestY - 220}px, 0)`;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      latestX = e.clientX;
      latestY = e.clientY;
      isVisible = true;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updatePositions);
      }
    };

    const onLeave = () => {
      isVisible = false;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updatePositions);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden hidden lg:block">
      <div
        ref={glowRef}
        style={{
          opacity: 0,
          willChange: 'transform',
          background:
            'radial-gradient(220px circle, rgba(47, 125, 67, 0.08), rgba(22, 68, 41, 0.025) 45%, transparent 72%)',
        }}
        className="fixed top-0 left-0 w-[440px] h-[440px] rounded-full transition-opacity duration-150"
      />

      <div
        ref={badgeRef}
        style={{
          opacity: 0,
          willChange: 'transform',
        }}
        className="fixed top-0 left-0 w-7 h-7 rounded-full bg-white/95 border border-[#BFD1C4] shadow-md flex items-center justify-center overflow-hidden transition-opacity duration-150"
      >
        <img
          src="/logo.jpg"
          alt=""
          className="w-5 h-5 object-contain mix-blend-multiply"
        />
      </div>
    </div>
  );
}
