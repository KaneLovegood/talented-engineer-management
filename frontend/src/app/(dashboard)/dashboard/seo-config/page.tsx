import type { Metadata } from 'next';

import { SeoConfigView } from '@/features/system-config/components/seo-config-view';

export const metadata: Metadata = {
  title: 'Cấu hình SEO & Metadata | KSTN IUH',
  description: 'Quản trị thẻ meta tìm kiếm, xem trước Google và chia sẻ mạng xã hội',
};

export default function SeoConfigPage() {
  return <SeoConfigView />;
}
