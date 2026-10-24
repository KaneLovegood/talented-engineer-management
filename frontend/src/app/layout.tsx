import './globals.css';

import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Geist_Mono } from 'next/font/google';

import { DynamicHeadManager } from '@/components/dynamic-head-manager';
import { Toaster } from '@/components/ui/sonner';
import { clientEnv } from '@/config/env';

const appFont = Be_Vietnam_Pro({
  variable: '--font-app',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const siteUrl = clientEnv.NEXT_PUBLIC_APP_URL;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: './',
  },
  title: {
    default: 'KSTN IUH - Hệ Thống Quản Lý Chương Trình Kỹ Sư Tài Năng',
    template: '%s | KSTN IUH',
  },
  description:
    'Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).',
  applicationName: 'KSTN IUH',
  authors: [{ name: 'Trường Đại học Công nghiệp TP.HCM - IUH', url: 'https://iuh.edu.vn' }],
  generator: 'Next.js',
  keywords: [
    'KSTN',
    'KSTN IUH',
    'Kỹ sư tài năng',
    'Kỹ sư tài năng IUH',
    'Đại học Công nghiệp TP.HCM',
    'IUH',
    'Xét tuyển kỹ sư tài năng',
    'Chương trình đào tạo nâng cao',
    'Công nghệ thông tin IUH',
    'Đăng ký KSTN',
    'IUH Kỹ sư tài năng',
    'Hệ thống KSTN IUH',
    'Hệ Thống Quản Lý Chương Trình Kỹ Sư Tài Năng',
    'Hệ Thống KSTN IUH',
  ],
  creator: 'Trường Đại học Công nghiệp TP.HCM (IUH)',
  publisher: 'KSTN IUH',
  category: 'Education',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    title: 'KSTN IUH - Hệ Thống Quản Lý Chương Trình Kỹ Sư Tài Năng',
    description:
      'Cổng thông tin và xét duyệt hồ sơ Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).',
    url: siteUrl,
    siteName: 'Hệ Thống KSTN IUH',
    locale: 'vi_VN',
    type: 'website',
    images: [
      {
        url: `${siteUrl}/logo.svg`,
        width: 301,
        height: 76,
        type: 'image/svg+xml',
        alt: 'Logo Hệ Thống Quản Lý Kỹ Sư Tài Năng IUH',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'KSTN IUH - Hệ Thống Quản Lý Chương Trình Kỹ Sư Tài Năng',
    description:
      'Cổng thông tin và xét duyệt hồ sơ Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).',
    images: [`${siteUrl}/logo.svg`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${appFont.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <DynamicHeadManager />
        {children}
        <Toaster closeButton position="top-right" richColors visibleToasts={4} />
      </body>
    </html>
  );
}
