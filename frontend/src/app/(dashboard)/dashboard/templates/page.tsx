import type { Metadata } from 'next';

import { TemplateLibraryView } from '@/features/template-library/components/template-library-view';

export const metadata: Metadata = {
  description: 'Tạo, sao chép và quản lý các mẫu theo phạm vi khoa, ngành và toàn trường',
  title: 'Thư viện mẫu | KSTN IUH',
};

export default function TemplatesPage() {
  return <TemplateLibraryView />;
}
