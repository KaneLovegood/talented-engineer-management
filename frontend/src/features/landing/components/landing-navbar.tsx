'use client';

import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { LandingSystemInfo } from '../types/landing.types';

interface LandingNavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  systemInfo: LandingSystemInfo;
}

const NAV_LINKS = [
  { href: '#ban-tin', label: 'Xét tuyển' },
  { href: '#gioi-thieu', label: 'Khám phá' },
  { href: '#ve-iuh', label: 'Về IUH' },
];

export function LandingNavbar({ isDark, onToggleTheme, systemInfo }: LandingNavbarProps) {
  const [logoError, setLogoError] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const { scrollY, scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 20;
    if (nextScrolled !== isScrolled) {
      setIsScrolled(nextScrolled);
    }
  });

  const logoSrc = !logoError && systemInfo.logoUrl ? systemInfo.logoUrl : '/login/logo.webp';

  return (
    <header
      style={{
        backgroundColor: isScrolled ? 'var(--lp-nav-bg-scrolled)' : 'var(--lp-nav-bg)',
      }}
      className={cn(
        'sticky top-0 z-40 w-full backdrop-blur-xl transition-shadow duration-300',
        isScrolled ? 'shadow-(--lp-item-shadow)' : '',
      )}
    >
      <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center rounded-xl py-1 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
        >
          <img
            src={logoSrc}
            alt={systemInfo.systemName}
            onError={() => setLogoError(true)}
            style={{ filter: 'var(--lp-logo-filter)' }}
            className="h-9 w-auto max-w-[185px] object-contain transition-[filter] duration-200 max-[380px]:max-w-24 sm:h-10"
          />
        </Link>

        <nav
          aria-label="Điều hướng chính"
          style={{
            backgroundColor: 'var(--lp-nav-pill-bg)',
            boxShadow: '0 2px 12px rgba(2, 6, 23, 0.06), 0 0 0 1px var(--lp-ring)',
          }}
          className="hidden items-center gap-1 rounded-full p-1 backdrop-blur-md lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-1.5 text-sm font-medium text-(--lp-fg-muted) transition-all duration-200 hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text) focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            title={isDark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            style={{ boxShadow: '0 0 0 1px var(--lp-ring)' }}
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-(--lp-surface-item) text-(--lp-fg-muted) transition-all duration-200 hover:-translate-y-0.5 hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text) focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          <Link
            href="/register/student"
            className="rounded-full px-4 py-2 text-sm font-semibold text-(--lp-fg-muted) transition-all duration-200 hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text) focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
          >
            Đăng ký
          </Link>

          <Link
            href="/login"
            className={cn(
              buttonVariants({ size: 'pill', shape: 'pill' }),
              'h-10 border-transparent bg-(--lp-accent) px-5 text-white shadow-[0_6px_18px_rgba(11,87,208,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-(--lp-accent-hover)',
            )}
          >
            Đăng nhập
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            style={{ boxShadow: '0 0 0 1px var(--lp-ring)' }}
            className="inline-flex size-9 items-center justify-center rounded-full bg-(--lp-surface-item) text-(--lp-fg-muted) focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          <Link
            href="/login"
            className={cn(
              buttonVariants({ size: 'pill-sm', shape: 'pill' }),
              'border-transparent bg-(--lp-accent) text-white hover:bg-(--lp-accent-hover) max-[380px]:px-2',
            )}
          >
            Đăng nhập
          </Link>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-expanded={isMobileMenuOpen}
            aria-controls="landing-mobile-nav"
            aria-label={isMobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
            style={{ boxShadow: '0 0 0 1px var(--lp-ring)' }}
            className="inline-flex size-9 items-center justify-center rounded-full bg-(--lp-surface-item) text-(--lp-fg) focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
          >
            {isMobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Soft scroll-linked Framer reading progress bar */}
      <div className="h-[2px] w-full bg-(--lp-ring)/35">
        <motion.div
          aria-hidden="true"
          className="h-full origin-left rounded-r-full bg-(--lp-accent)"
          style={{ scaleX: smoothProgress }}
        />
      </div>

      <AnimatePresence>
        {isMobileMenuOpen ? (
          <motion.nav
            id="landing-mobile-nav"
            aria-label="Điều hướng di động"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-full overflow-hidden bg-(--lp-surface) shadow-(--lp-card-shadow) backdrop-blur-xl lg:hidden"
          >
            <div className="flex flex-col gap-1.5 px-4 py-3.5">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="rounded-2xl px-4 py-2.5 text-sm font-medium text-(--lp-fg) transition-colors hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text)"
                >
                  {item.label}
                </a>
              ))}
              <Link
                href="/register/student"
                onClick={() => setIsMobileMenuOpen(false)}
                className="mt-1 rounded-full bg-(--lp-accent-soft) px-4 py-2.5 text-center text-sm font-semibold text-(--lp-accent-soft-fg) transition-opacity hover:opacity-90"
              >
                Mở tài khoản sinh viên
              </Link>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
