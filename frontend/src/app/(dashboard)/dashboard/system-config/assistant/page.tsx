import type { Metadata } from 'next';

import { AssistantConfigView } from '@/features/system-config/components/assistant-config-view';

export const metadata: Metadata = {
  description: 'Quản trị danh tính, chỉ đạo nghiệp vụ và kho tri thức động cho Trợ lý ảo hệ thống',
  title: 'Cấu hình & Huấn luyện Trợ lý ảo | KSTN IUH',
};

export default function AssistantConfigPage() {
  return <AssistantConfigView />;
}
