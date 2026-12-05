import type { Metadata } from 'next';

import { KstnLandingPage } from '@/features/landing/components/kstn-landing-page';
import { getServerLandingData } from '@/features/landing/lib/server-landing-data';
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

  const titleText = config.metaTitle ?? config.systemName ?? 'KSTN IUH';
  const ogTitleText = config.ogTitle ?? config.metaTitle ?? titleText;
  const ogDescText =
    config.ogDescription ??
    config.metaDescription ??
    'Cổng thông tin Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).';

  return {
    title: { absolute: titleText },
    description: config.metaDescription ?? ogDescText,
    alternates: {
      canonical: config.canonicalUrl || '/',
    },
    openGraph: {
      title: ogTitleText,
      description: ogDescText,
      url: siteUrl,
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

export default async function HomePage() {
  const { activeCycles, systemInfo } = await getServerLandingData();

  return <KstnLandingPage activeCycles={activeCycles} systemInfo={systemInfo} />;
}
