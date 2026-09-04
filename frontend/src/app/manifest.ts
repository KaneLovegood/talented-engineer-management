import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hệ thống Quản lý Chương trình Kỹ sư Tài năng IUH',
    short_name: 'KSTN IUH',
    description:
      'Hệ thống Quản lý và Xét tuyển Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#002b6b',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
