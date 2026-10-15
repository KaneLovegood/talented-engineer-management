import type { Metadata } from 'next';

import { SystemConfigView } from '@/features/system-config/components/system-config-view';

export const metadata: Metadata = {
  title: 'Thông tin hệ thống | KSTN IUH',
  description: 'Quản trị thông tin trường, hệ thống và tài liệu hướng dẫn sử dụng',
};

export default function SystemConfigPage() {
  return <SystemConfigView />;
}
