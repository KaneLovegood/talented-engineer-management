'use client';

import { motion, useReducedMotion } from 'motion/react';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const SPRING_SOFT = { type: 'spring', stiffness: 240, damping: 22 } as const;

/**
 * Left hero sculpture: 3 translucent layered Framer glass planes with an
 * engineering signal curve and a faceted blue-gold IUH prism crest.
 * Fans gently apart on hover with spring physics.
 */
export function HeroPrismSculpture() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReducedMotion ? false : { opacity: 0, x: -24, rotate: -6 }}
      animate={
        prefersReducedMotion
          ? { opacity: 1, x: 0, rotate: -4 }
          : {
              opacity: 1,
              x: 0,
              rotate: -4,
              y: [0, -7, 0],
            }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0.4 }
          : {
              opacity: { duration: 0.7, delay: 0.14, ease: EASE_OUT_EXPO },
              x: { duration: 0.7, delay: 0.14, ease: EASE_OUT_EXPO },
              rotate: { duration: 0.7, delay: 0.14, ease: EASE_OUT_EXPO },
              y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut' },
            }
      }
      whileHover={prefersReducedMotion ? undefined : 'hovered'}
      className="relative h-[168px] w-[198px] select-none"
    >
      {/* Back soft cobalt shadow plane */}
      <motion.div
        variants={{ hovered: { x: -8, y: 10, rotate: -5 } }}
        transition={SPRING_SOFT}
        className="absolute inset-x-3 top-5 bottom-1 rounded-[28px] bg-(--lp-accent)/14 blur-[1px]"
      />

      {/* Middle frosted glass layer with precision blueprint curve */}
      <motion.div
        variants={{ hovered: { x: -3, y: 4, rotate: -2 } }}
        transition={SPRING_SOFT}
        style={{
          backgroundColor: 'var(--lp-surface-float)',
          boxShadow: 'var(--lp-float-shadow), 0 0 0 1px var(--lp-ring)',
        }}
        className="absolute inset-x-1.5 top-2.5 bottom-3 overflow-hidden rounded-[26px] backdrop-blur-md"
      >
        <svg viewBox="0 0 190 144" fill="none" className="size-full">
          <defs>
            <linearGradient
              id="heroWaveStroke"
              x1="12"
              y1="98"
              x2="176"
              y2="34"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0b57d0" stopOpacity="0.3" />
              <stop offset="48%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient
              id="heroWaveFill"
              x1="95"
              y1="36"
              x2="95"
              y2="136"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle internal drafting lines */}
          <line x1="20" y1="42" x2="170" y2="42" stroke="var(--lp-divider)" strokeDasharray="3 4" />
          <line x1="20" y1="80" x2="170" y2="80" stroke="var(--lp-divider)" strokeDasharray="3 4" />
          <line
            x1="20"
            y1="116"
            x2="170"
            y2="116"
            stroke="var(--lp-divider)"
            strokeDasharray="3 4"
          />

          {/* Area fill beneath signal curve */}
          <path
            d="M16 106 C 48 106, 56 64, 92 68 C 122 71, 134 36, 174 34 L 174 136 L 16 136 Z"
            fill="url(#heroWaveFill)"
          />

          {/* Smooth animated engineering curve */}
          <motion.path
            d="M16 106 C 48 106, 56 64, 92 68 C 122 71, 134 36, 174 34"
            stroke="url(#heroWaveStroke)"
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={prefersReducedMotion ? false : { pathLength: 0.2, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.25, delay: 0.25, ease: EASE_OUT_EXPO }}
          />

          {/* Luminous precision waypoints */}
          <circle
            cx="92"
            cy="68"
            r="4"
            fill="var(--lp-window-sheet)"
            stroke="#3b82f6"
            strokeWidth="2.2"
          />
          <circle cx="152" cy="40" r="3.5" fill="#f5b81d" />
          <circle cx="152" cy="40" r="7.5" fill="#f5b81d" fillOpacity="0.22" />
        </svg>
      </motion.div>

      {/* Floating top-left faceted IUH blue-gold diamond prism badge */}
      <motion.div
        variants={{ hovered: { x: 6, y: -7, rotate: 6, scale: 1.06 } }}
        transition={SPRING_SOFT}
        style={{
          backgroundColor: 'var(--lp-window-sheet)',
          boxShadow: 'var(--lp-float-shadow), 0 0 0 1px var(--lp-ring)',
        }}
        className="absolute -top-2 -left-2 flex size-13 items-center justify-center rounded-2xl"
      >
        <svg viewBox="0 0 36 36" fill="none" className="size-8">
          <path d="M18 3L30 13.5L18 33L6 13.5L18 3Z" fill="#0b57d0" fillOpacity="0.16" />
          <path d="M18 3L30 13.5H18V3Z" fill="#3b82f6" />
          <path d="M18 3L6 13.5H18V3Z" fill="#f5b81d" />
          <path d="M18 33L30 13.5H18V33Z" fill="#0b57d0" />
          <path d="M18 33L6 13.5H18V33Z" fill="#1d4ed8" />
        </svg>
      </motion.div>

      {/* Small floating specular pill accent at bottom-right */}
      <motion.div
        variants={{ hovered: { x: 7, y: 5, scale: 1.08 } }}
        transition={SPRING_SOFT}
        style={{
          backgroundColor: 'var(--lp-window-sheet)',
          boxShadow: 'var(--lp-item-shadow), 0 0 0 1px var(--lp-ring)',
        }}
        className="absolute -right-2 bottom-1 flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
      >
        <span className="size-2 rounded-full bg-[#3b82f6]" />
        <span className="size-2 rounded-full bg-[#38bdf8]" />
        <span className="size-2 rounded-full bg-[#f5b81d]" />
      </motion.div>
    </motion.div>
  );
}

/**
 * Right hero sculpture: Kinetic precision orbital astrolabe medallion
 * with slowly rotating concentric rings, orbiting blue & gold sparks,
 * and a faceted 4-point star echoing StartHubGreeting.
 */
export function HeroOrbitalSculpture() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={prefersReducedMotion ? false : { opacity: 0, x: 24, scale: 0.92 }}
      animate={
        prefersReducedMotion
          ? { opacity: 1, x: 0, scale: 1 }
          : {
              opacity: 1,
              x: 0,
              scale: 1,
              y: [0, 7, 0],
            }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0.4 }
          : {
              opacity: { duration: 0.7, delay: 0.2, ease: EASE_OUT_EXPO },
              x: { duration: 0.7, delay: 0.2, ease: EASE_OUT_EXPO },
              scale: { duration: 0.7, delay: 0.2, ease: EASE_OUT_EXPO },
              y: { duration: 7.2, repeat: Infinity, ease: 'easeInOut' },
            }
      }
      whileHover={prefersReducedMotion ? undefined : { scale: 1.05, rotate: 6 }}
      style={{
        backgroundColor: 'var(--lp-surface-float)',
        boxShadow: 'var(--lp-float-shadow), 0 0 0 1px var(--lp-ring)',
      }}
      className="relative flex size-[174px] items-center justify-center rounded-full backdrop-blur-md select-none"
    >
      {/* Subtle luminous radial core */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 38% 35%, rgba(59, 130, 246, 0.16) 0%, rgba(245, 184, 29, 0.08) 48%, transparent 72%)',
        }}
      />

      <svg viewBox="0 0 180 180" fill="none" className="relative z-10 size-[154px]">
        <defs>
          <linearGradient
            id="orbitalRingGrad"
            x1="20"
            y1="20"
            x2="160"
            y2="160"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#f5b81d" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient
            id="centerStarGrad"
            x1="70"
            y1="68"
            x2="112"
            y2="112"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0b57d0" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>

        {/* Outer slow-rotating degree tick ring */}
        <motion.g
          style={{ transformBox: 'view-box', transformOrigin: '90px 90px' }}
          animate={prefersReducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="90"
            cy="90"
            r="70"
            stroke="var(--lp-divider)"
            strokeWidth="1.25"
            strokeDasharray="3 6"
          />
          <circle cx="90" cy="20" r="3" fill="#3b82f6" />
          <circle cx="160" cy="90" r="2.2" fill="var(--lp-fg-subtle)" fillOpacity="0.55" />
          <circle cx="90" cy="160" r="2.2" fill="var(--lp-fg-subtle)" fillOpacity="0.55" />
          <circle cx="20" cy="90" r="2.2" fill="var(--lp-fg-subtle)" fillOpacity="0.55" />
        </motion.g>

        {/* Counter-rotating gradient orbital ring + golden satellite */}
        <motion.g
          style={{ transformBox: 'view-box', transformOrigin: '90px 90px' }}
          animate={prefersReducedMotion ? undefined : { rotate: -360 }}
          transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
        >
          <ellipse
            cx="90"
            cy="90"
            rx="54"
            ry="34"
            transform="rotate(-24 90 90)"
            stroke="url(#orbitalRingGrad)"
            strokeWidth="1.8"
          />
          <circle cx="139" cy="68" r="4.5" fill="#f5b81d" />
          <circle cx="139" cy="68" r="9.5" fill="#f5b81d" fillOpacity="0.22" />
        </motion.g>

        {/* Secondary tilted harmonic orbit */}
        <motion.g
          style={{ transformBox: 'view-box', transformOrigin: '90px 90px' }}
          animate={prefersReducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        >
          <ellipse
            cx="90"
            cy="90"
            rx="54"
            ry="28"
            transform="rotate(36 90 90)"
            stroke="var(--lp-accent)"
            strokeOpacity="0.32"
            strokeWidth="1.3"
          />
          <circle cx="46" cy="59" r="3.5" fill="#38bdf8" />
        </motion.g>

        {/* Center glowing glass disc + faceted 4-point star */}
        <circle
          cx="90"
          cy="90"
          r="24"
          fill="var(--lp-window-sheet)"
          stroke="var(--lp-divider)"
          strokeWidth="1.2"
        />
        <path
          d="M90 73 L94.2 85.8 L107 90 L94.2 94.2 L90 107 L85.8 94.2 L73 90 L85.8 85.8 Z"
          fill="url(#centerStarGrad)"
        />
      </svg>
    </motion.div>
  );
}
