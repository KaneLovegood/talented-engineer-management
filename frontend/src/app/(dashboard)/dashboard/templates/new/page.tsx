import type { Metadata } from 'next';

import { TemplateBuilderView } from '@/features/template-library/components/template-builder-view';

export const metadata: Metadata = {
  title: 'Tạo mẫu | KSTN IUH',
};

export default function NewTemplatePage() {
  return <TemplateBuilderView />;
}
