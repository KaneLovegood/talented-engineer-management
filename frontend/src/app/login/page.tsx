import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';

import { LoginBranding } from '@/features/auth/components/login-branding';
import { LoginForm } from '@/features/auth/components/login-form';
import { isCapacitorMobileUserAgent } from '@/features/auth/mobile-shell';
import {
  getServerSystemConfig,
  toAbsoluteUrl,
} from '@/features/system-config/lib/server-system-config';

export async function generateMetadata(): Promise<Metadata> {
  const config = await getServerSystemConfig();
  const defaultSiteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://kstn.fit.iuh.edu.vn').replace(
    /\/$/,
    '',
  );
  const siteUrl = config.canonicalUrl?.replace(/\/$/, '') || defaultSiteUrl;
  const fullOgImageUrl = toAbsoluteUrl(config.ogImageUrl, defaultSiteUrl, '/login/logo.webp');

  const systemLabel = config.shortName ?? 'KSTN IUH';
  const titleText = `Đăng nhập | ${systemLabel}`;
  const ogTitleText = config.ogTitle ?? config.metaTitle ?? titleText;
  const ogDescText =
    config.ogDescription ??
    config.metaDescription ??
    'Đăng nhập vào Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).';

  return {
    title: { absolute: titleText },
    description: config.metaDescription ?? ogDescText,
    alternates: {
      canonical: '/login',
    },
    openGraph: {
      title: ogTitleText,
      description: ogDescText,
      url: `${siteUrl}/login`,
      siteName: config.systemName || 'Hệ Thống KSTN IUH',
      locale: 'vi_VN',
      type: 'website',
      images: [
        {
          url: fullOgImageUrl,
          width: 1200,
          height: 630,
          alt: ogTitleText,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitleText,
      description: ogDescText,
      images: [fullOgImageUrl],
    },
  };
}

export default async function LoginPage() {
  const requestHeaders = await headers();
  const isMobileApp = isCapacitorMobileUserAgent(requestHeaders.get('user-agent'));
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || '0x4AAAAAAGKch0HFuc0GTc7p';

  return (
    <main className="login-theme bg-bg relative grid min-h-dvh place-items-center overflow-hidden px-4 py-8 sm:px-6">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        preload
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="bg-accent/35 absolute inset-0" />

      <div className="relative z-10 w-full max-w-[420px]">
        {!isMobileApp ? (
          <div data-hide-on-capacitor-native className="mb-3 flex justify-start">
            <Link
              href="/"
              className="focus-visible:ring-accent inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur-sm transition-colors hover:bg-white hover:text-[#0b57d0] focus-visible:ring-2 focus-visible:outline-none"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Trang giới thiệu
            </Link>
          </div>
        ) : null}

        <section
          aria-labelledby="login-title"
          className="w-full rounded-xl border border-white/70 bg-white px-6 py-8 shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:px-8 sm:py-10"
        >
          <header className="text-center">
            <LoginBranding />
            <h1
              id="login-title"
              className="text-accent mt-5 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold tracking-[-0.02em]"
            >
              Đăng nhập
            </h1>
          </header>

          <LoginForm turnstileSiteKey={turnstileSiteKey} />
        </section>
      </div>
    </main>
  );
}
