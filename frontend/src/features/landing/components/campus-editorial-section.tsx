'use client';

import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

const CAMPUS_PILLARS = [
  'Học sâu cùng giảng viên hướng dẫn',
  'Tham gia nghiên cứu & cuộc thi quốc tế',
  'Gắn kết lớp tinh hoa suốt đại học',
] as const;

export function CampusEditorialSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'center center'],
  });

  const bannerScale = useSpring(useTransform(scrollYProgress, [0, 1], [0.975, 1]), {
    stiffness: 150,
    damping: 26,
  });

  return (
    <section
      id="gioi-thieu"
      ref={sectionRef}
      aria-label="Không gian học tập tại IUH"
      className="mx-auto max-w-[1160px] scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28"
    >
      {/* Full-width uncropped IUH banner at exact 2000x729 aspect ratio */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
        style={
          prefersReducedMotion
            ? { boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)' }
            : {
                scale: bannerScale,
                boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)',
              }
        }
        className="overflow-hidden rounded-[22px] bg-[#0b27c7] sm:rounded-[28px]"
      >
        <Image
          src="/landing/iuh-qs-banner.webp"
          alt="Trường Đại học Công nghiệp TP.HCM (IUH) — Xếp hạng 1401+ Đại học tốt nhất thế giới theo QS World University Rankings 2027"
          width={2000}
          height={729}
          sizes="(max-width: 1160px) 100vw, 1120px"
          style={{ filter: 'var(--lp-photo-filter)' }}
          className="block h-auto w-full transition-[filter] duration-300"
        />
      </motion.div>

      {/* Open Editorial Spread below the banner — Lora italic quote + 3 concise pillars */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
        className="mt-9 grid grid-cols-1 items-start gap-8 lg:mt-11 lg:grid-cols-12 lg:gap-12"
      >
        <div className="lg:col-span-6">
          <blockquote className="font-[family-name:var(--font-editorial-serif),Georgia,serif] text-[25px] leading-[1.34] font-medium tracking-[-0.015em] text-balance text-(--lp-fg) italic sm:text-[30px] lg:text-[32px]">
            “Một môi trường đủ sâu để bạn thử, sai và tạo ra sản phẩm thật.”
          </blockquote>
        </div>

        <div className="lg:col-span-6">
          <ul className="space-y-3.5">
            {CAMPUS_PILLARS.map((pillar, index) => (
              <motion.li
                key={pillar}
                initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.42, delay: 0.1 + index * 0.07, ease: EASE_OUT_EXPO }}
                className="flex items-start gap-3.5 text-[15px] leading-snug font-medium text-(--lp-fg) sm:text-base"
              >
                <span
                  aria-hidden="true"
                  className="mt-2.5 h-[1.5px] w-4 shrink-0 rounded-full bg-(--lp-accent)"
                />
                <span>{pillar}</span>
              </motion.li>
            ))}
          </ul>

          <div className="mt-6">
            <Link
              href="/login"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-(--lp-accent-text) transition-opacity hover:opacity-85"
            >
              Khám phá bên trong cổng KSTN
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
