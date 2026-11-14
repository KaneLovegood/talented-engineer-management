import type { Metadata } from 'next';

import { AppearanceConfigView } from '@/features/system-config/components/appearance-config-view';

export const metadata: Metadata = {
  title: 'Tùy chỉnh giao diện | KSTN IUH',
  description: 'Tùy chỉnh màu sắc, font chữ và cỡ chữ cho riêng tài khoản của bạn',
};

export default function AppearanceConfigPage() {
  return <AppearanceConfigView />;
}
