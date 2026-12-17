import './globals.css';

import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Geist_Mono, Lora } from 'next/font/google';

import { CapacitorNativeBridge } from '@/components/capacitor-native-bridge';
import { DynamicHeadManager } from '@/components/dynamic-head-manager';
import { NativeValidationViSync } from '@/components/native-validation-vi-sync';
import { Toaster } from '@/components/ui/sonner';
import { clientEnv } from '@/config/env';
import { AppearanceThemeRouteSync } from '@/features/system-config/components/appearance-theme-route-sync';
import {
  appearanceThemeToCssVariables,
  DEFAULT_APPEARANCE_THEME,
  isDarkAppearanceTheme,
} from '@/features/system-config/lib/appearance-theme';
import {
  getServerSystemConfig,
  toAbsoluteUrl,
} from '@/features/system-config/lib/server-system-config';

const appFont = Be_Vietnam_Pro({
  variable: '--font-app',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  display: 'swap',
});

const editorialSerif = Lora({
  variable: '--font-editorial-serif',
  subsets: ['latin', 'vietnamese'],
  weight: ['500'],
  style: ['italic'],
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export async function generateMetadata(): Promise<Metadata> {
  const config = await getServerSystemConfig();
  const defaultSiteUrl = (clientEnv.NEXT_PUBLIC_APP_URL ?? 'https://kstn.fit.iuh.edu.vn').replace(
    /\/$/,
    '',
  );
  const siteUrl = config.canonicalUrl?.replace(/\/$/, '') ?? defaultSiteUrl;

  const fullOgImageUrl = toAbsoluteUrl(config.ogImageUrl, defaultSiteUrl, '/login/logo.webp');
  const fullFaviconUrl = toAbsoluteUrl(config.faviconUrl, defaultSiteUrl, '/favicon.ico');

  const titleText = config.metaTitle ?? config.systemName ?? 'KSTN IUH';
  const descText =
    config.metaDescription ??
    config.description ??
    'Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).';
  const ogTitleText = config.ogTitle ?? titleText;
  const ogDescText = config.ogDescription ?? descText;

  const isIndexingAllowed =
    config.robotsIndexing === true ||
    (config.robotsIndexing as unknown) === 'INDEX_FOLLOW' ||
    (config.robotsIndexing as unknown) === 'true';

  const keywords = (config.metaKeywords ?? '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  return {
    metadataBase: new URL(defaultSiteUrl),
    alternates: {
      canonical: config.canonicalUrl ?? defaultSiteUrl,
    },
    title: {
      default: titleText,
      template: `%s | ${config.shortName ?? 'KSTN IUH'}`,
    },
    description: descText,
    applicationName: config.shortName ?? 'KSTN IUH',
    authors: [
      {
        name: config.institutionName ?? 'Trường Đại học Công nghiệp TP.HCM - IUH',
        url: 'https://iuh.edu.vn',
      },
    ],
    generator: 'Next.js',
    keywords: keywords.length > 0 ? keywords : undefined,
    creator: config.institutionName ?? 'Trường Đại học Công nghiệp TP.HCM (IUH)',
    publisher: config.shortName ?? 'KSTN IUH',
    category: 'Education',
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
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
    robots: {
      index: isIndexingAllowed,
      follow: isIndexingAllowed,
      googleBot: {
        index: isIndexingAllowed,
        follow: isIndexingAllowed,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    icons: {
      icon: fullFaviconUrl,
      shortcut: fullFaviconUrl,
      apple: fullFaviconUrl,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDark = isDarkAppearanceTheme(DEFAULT_APPEARANCE_THEME);

  return (
    <html
      lang="vi"
      className={`${appFont.variable} ${geistMono.variable} ${editorialSerif.variable} ${isDark ? 'dark' : ''} h-full antialiased`}
      style={{
        ...(appearanceThemeToCssVariables(DEFAULT_APPEARANCE_THEME) as React.CSSProperties),
        colorScheme: isDark ? 'dark' : 'light',
      }}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <DynamicHeadManager />
        <NativeValidationViSync />
        <AppearanceThemeRouteSync defaultTheme={DEFAULT_APPEARANCE_THEME} />
        <CapacitorNativeBridge />
        {children}
        <Toaster closeButton position="top-right" richColors visibleToasts={4} />
      </body>
    </html>
  );
}
