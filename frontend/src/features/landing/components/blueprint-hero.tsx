'use client';

import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import Link from 'next/link';
import { useRef } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { HeroOrbitalSculpture, HeroPrismSculpture } from './hero-ornaments';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
const PARALLAX_SPRING = { stiffness: 110, damping: 24, mass: 0.55 } as const;
const HOVER_SPRING = { type: 'spring', stiffness: 320, damping: 24 } as const;

export function BlueprintHero() {
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const leftCardY = useSpring(useTransform(scrollYProgress, [0, 1], [0, -34]), PARALLAX_SPRING);
  const rightCardY = useSpring(useTransform(scrollYProgress, [0, 1], [0, 38]), PARALLAX_SPRING);

  return (
    <section
      ref={heroRef}
      aria-labelledby="landing-hero-title"
      className="relative mx-auto max-w-[1440px] px-4 pt-12 pb-12 sm:px-6 sm:pt-16 sm:pb-14 lg:px-8 lg:pt-20 lg:pb-16"
    >
      <div className="relative mx-auto max-w-[1180px]">
        {/* Left decorative Framer glass prism stack (desktop) */}
        <motion.div
          style={prefersReducedMotion ? undefined : { y: leftCardY }}
          className="absolute top-6 left-0 hidden xl:block"
        >
          <HeroPrismSculpture />
        </motion.div>

        {/* Right decorative Framer kinetic orbital sculpture (desktop) */}
        <motion.div
          style={prefersReducedMotion ? undefined : { y: rightCardY }}
          className="absolute top-4 right-2 hidden xl:block"
        >
          <HeroOrbitalSculpture />
        </motion.div>

        {/* Centered Focal Copy with Flowing Dashboard-Clock Gradient Title */}
        <div className="mx-auto max-w-[660px] text-center">
          <motion.h1
            id="landing-hero-title"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="landing-title-gradient inline-block py-1.5 font-[family-name:var(--font-hanken)] text-[38px] leading-[1.18] font-extrabold tracking-[-0.03em] text-balance sm:text-[54px] lg:text-[62px]"
          >
            Kỹ Sư Tài Năng IUH
          </motion.h1>

          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="mx-auto mt-4 max-w-[56ch] text-base leading-relaxed font-medium text-balance text-(--lp-fg-muted) sm:text-lg"
          >
            Tiên phong đổi mới – Bứt phá sáng tạo – Kiến tạo tương lai.
          </motion.p>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={HOVER_SPRING}
            >
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: 'pill', shape: 'pill' }),
                  'group h-12 border-transparent bg-(--lp-accent) px-7 text-sm font-semibold text-white shadow-[0_10px_26px_rgba(11,87,208,0.24)] hover:bg-(--lp-accent-hover)',
                )}
              >
                Đăng nhập
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </motion.div>

            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={HOVER_SPRING}
            >
              <Link
                href="/register/student"
                style={{ boxShadow: '0 4px 16px rgba(2, 6, 23, 0.06), 0 0 0 1px var(--lp-ring)' }}
                className={cn(
                  buttonVariants({ size: 'pill', shape: 'pill' }),
                  'h-12 border-transparent bg-(--lp-surface-item) px-7 text-sm font-semibold text-(--lp-fg) hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text)',
                )}
              >
                Mở tài khoản sinh viên
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
