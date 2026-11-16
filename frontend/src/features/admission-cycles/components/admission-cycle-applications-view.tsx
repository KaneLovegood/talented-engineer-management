'use client';

import { AdmissionCycleDetailView } from '@/features/admission-cycles/components/admission-cycle-detail-view';

// Đường dẫn /applications cũ giữ nguyên tương thích bằng cách hiển thị màn hình gộp mới.
export function AdmissionCycleApplicationsView() {
  return <AdmissionCycleDetailView />;
}
