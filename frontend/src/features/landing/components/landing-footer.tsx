'use client';

import { ArrowRight, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { IUH_OFFICIAL_FANPAGE_URL, TECHNICAL_SUPPORT_PHONE } from '../data/iuh-profile';
import type { LandingSystemInfo } from '../types/landing.types';

interface LandingFooterProps {
  systemInfo: LandingSystemInfo;
}

export function LandingFooter({ systemInfo }: LandingFooterProps) {
  const externalResources = [
    { href: systemInfo.admissionHandbookUrl, label: 'Cẩm nang' },
    { href: systemInfo.admissionFanpageUrl || IUH_OFFICIAL_FANPAGE_URL, label: 'Fanpage' },
    { href: systemInfo.admissionZaloGroupUrl, label: 'Nhóm Zalo' },
  ].filter((item): item is { href: string; label: string } => Boolean(item.href));
  const showTechnicalSupportPhone =
    systemInfo.contactPhone.replace(/\D/g, '') !== TECHNICAL_SUPPORT_PHONE;

  return (
    <footer className="mx-auto max-w-[1160px] px-4 pb-12 sm:px-6 lg:px-8 lg:pb-16">
      <div
        style={{
          background: 'var(--lp-closing-bg)',
          boxShadow: 'var(--lp-card-shadow), 0 0 0 1px var(--lp-ring)',
        }}
        className="rounded-[28px] px-6 py-8 sm:px-10 sm:py-10"
      >
        {/* Unified Closing Invitation */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-[-0.025em] text-(--lp-fg) sm:text-3xl">
              Sẵn sàng bắt đầu tại IUH?
            </h2>
            <p className="mt-1.5 text-sm text-(--lp-fg-muted) sm:text-base">
              Đăng nhập ngay hoặc mở tài khoản mới bằng hộp thư sinh viên của bạn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: 'pill', shape: 'pill' }),
                'h-11 border-transparent bg-(--lp-accent) px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(11,87,208,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-(--lp-accent-hover)',
              )}
            >
              Đăng nhập
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/register/student"
              style={{ boxShadow: '0 0 0 1px var(--lp-ring)' }}
              className={cn(
                buttonVariants({ size: 'pill', shape: 'pill' }),
                'h-11 border-transparent bg-(--lp-window-sheet) px-6 text-sm font-semibold text-(--lp-fg) transition-all duration-200 hover:-translate-y-0.5 hover:bg-(--lp-surface-hover) hover:text-(--lp-accent-text)',
              )}
            >
              Mở tài khoản sinh viên
            </Link>
          </div>
        </div>

        {/* Hairline Divider + Minimal Institutional Footer */}
        <div
          style={{ borderColor: 'var(--lp-divider)' }}
          className="mt-8 flex flex-col justify-between gap-5 border-t pt-6 md:flex-row md:items-center"
        >
          <div>
            <p className="font-[family-name:var(--font-hanken)] text-sm font-bold text-(--lp-fg)">
              {systemInfo.institutionName}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-(--lp-fg-muted)">
              {systemInfo.address ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin
                    className="size-3.5 shrink-0 text-(--lp-accent-text)"
                    aria-hidden="true"
                  />
                  {systemInfo.address}
                </span>
              ) : null}
              {systemInfo.contactEmail ? (
                <a
                  href={`mailto:${systemInfo.contactEmail}`}
                  className="inline-flex items-center gap-1.5 hover:text-(--lp-accent-text) hover:underline"
                >
                  <Mail className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
                  {systemInfo.contactEmail}
                </a>
              ) : null}
              {systemInfo.contactPhone ? (
                <a
                  href={`tel:${systemInfo.contactPhone}`}
                  className="inline-flex items-center gap-1.5 hover:text-(--lp-accent-text) hover:underline"
                >
                  <Phone className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
                  {systemInfo.contactPhone}
                </a>
              ) : null}
              {showTechnicalSupportPhone ? (
                <a
                  href={`tel:${TECHNICAL_SUPPORT_PHONE}`}
                  className="inline-flex items-center gap-1.5 rounded-sm hover:text-(--lp-accent-text) hover:underline focus-visible:ring-2 focus-visible:ring-(--lp-accent) focus-visible:outline-none"
                >
                  <Phone className="size-3.5 shrink-0 text-(--lp-accent-text)" aria-hidden="true" />
                  <span>Hỗ trợ kỹ thuật: {TECHNICAL_SUPPORT_PHONE}</span>
                </a>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Link href="/login" className="font-semibold text-(--lp-accent-text) hover:underline">
              Đăng nhập
            </Link>
            <Link
              href="/register/student"
              className="font-medium text-(--lp-fg-muted) hover:text-(--lp-accent-text)"
            >
              Đăng ký
            </Link>
            <Link
              href="/forgot-password"
              className="font-medium text-(--lp-fg-muted) hover:text-(--lp-accent-text)"
            >
              Quên mật khẩu
            </Link>
            {externalResources.map((resource) => (
              <a
                key={resource.label}
                href={resource.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-(--lp-fg-muted) hover:text-(--lp-accent-text)"
              >
                {resource.label}
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
