import type { Metadata } from 'next';

import { SeoConfigView } from '@/features/system-config/components/seo-config-view';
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
  const siteUrl = config.canonicalUrl?.replace(/\/$/, '') ?? defaultSiteUrl;
  const fullOgImageUrl = toAbsoluteUrl(config.ogImageUrl, defaultSiteUrl, '/login/logo.webp');

  const ogTitleText = config.ogTitle ?? config.metaTitle ?? 'Cấu hình SEO & Metadata | KSTN IUH';
  const ogDescText =
    config.ogDescription ??
    config.metaDescription ??
    'Quản trị thẻ meta tìm kiếm, xem trước Google và chia sẻ mạng xã hội';

  return {
    title: 'Cấu hình SEO & Metadata | KSTN IUH',
    description: ogDescText,
    openGraph: {
      title: ogTitleText,
      description: ogDescText,
      url: `${siteUrl}/dashboard/seo-config`,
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

export default function SeoConfigPage() {
  return <SeoConfigView />;
}
