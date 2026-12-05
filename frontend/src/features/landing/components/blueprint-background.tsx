'use client';

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { type PointerEvent, type ReactNode, useCallback } from 'react';

interface BlueprintBackgroundProps {
  children: ReactNode;
}

const POINTER_SPRING = { stiffness: 220, damping: 32, mass: 0.45 } as const;

export function BlueprintBackground({ children }: BlueprintBackgroundProps) {
  const prefersReducedMotion = useReducedMotion();
  const pointerX = useMotionValue(-600);
  const pointerY = useMotionValue(-600);
  const spotlightOpacity = useMotionValue(0);

  const smoothX = useSpring(pointerX, POINTER_SPRING);
  const smoothY = useSpring(pointerY, POINTER_SPRING);
  const smoothOpacity = useSpring(spotlightOpacity, { stiffness: 180, damping: 28 });

  const spotlightMask = useMotionTemplate`radial-gradient(380px circle at ${smoothX}px ${smoothY}px, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.3) 48%, transparent 76%)`;

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || event.pointerType !== 'mouse') {
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      pointerX.set(event.clientX - rect.left);
      pointerY.set(event.clientY - rect.top);
      spotlightOpacity.set(1);
    },
    [pointerX, pointerY, prefersReducedMotion, spotlightOpacity],
  );

  const handlePointerLeave = useCallback(() => {
    spotlightOpacity.set(0);
  }, [spotlightOpacity]);

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative overflow-x-clip bg-(--lp-bg)"
    >
      {/* Soft top ambient wash (adapts to light & dark) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
        style={{ background: 'var(--lp-wash)' }}
      />

      {/* Soft architectural blueprint base grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            'linear-gradient(to right, var(--lp-grid-minor) 1px, transparent 1px)',
            'linear-gradient(to bottom, var(--lp-grid-minor) 1px, transparent 1px)',
          ].join(','),
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse 82% 68% at 50% 22%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.38) 54%, transparent 90%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 82% 68% at 50% 22%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.38) 54%, transparent 90%)',
        }}
      />

      {/* Soft major coordinate lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          backgroundImage: [
            'linear-gradient(to right, var(--lp-grid-major) 1px, transparent 1px)',
            'linear-gradient(to bottom, var(--lp-grid-major) 1px, transparent 1px)',
          ].join(','),
          backgroundSize: '176px 176px',
          maskImage:
            'radial-gradient(ellipse 70% 56% at 50% 22%, rgba(0,0,0,0.85) 0%, transparent 84%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 70% 56% at 50% 22%, rgba(0,0,0,0.85) 0%, transparent 84%)',
        }}
      />

      {/* Cursor-reactive Framer blueprint spotlight reveal */}
      {!prefersReducedMotion ? (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden md:block"
          style={{
            opacity: smoothOpacity,
            backgroundImage: [
              'linear-gradient(to right, var(--lp-grid-spot) 1px, transparent 1px)',
              'linear-gradient(to bottom, var(--lp-grid-spot) 1px, transparent 1px)',
              'radial-gradient(circle at 0 0, var(--lp-grid-dot) 1.5px, transparent 1.5px)',
            ].join(','),
            backgroundSize: '44px 44px, 44px 44px, 176px 176px',
            maskImage: spotlightMask,
            WebkitMaskImage: spotlightMask,
          }}
        />
      ) : null}

      <div className="relative z-10">{children}</div>
    </div>
  );
}
