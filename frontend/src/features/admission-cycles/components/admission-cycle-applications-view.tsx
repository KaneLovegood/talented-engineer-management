'use client';

import { AdmissionCycleDetailView } from '@/features/admission-cycles/components/admission-cycle-detail-view';

// Đường dẫn /applications cũ giữ nguyên tương thích bằng cách mở thẳng tab Hồ sơ xét tuyển.
export function AdmissionCycleApplicationsView() {
  return <AdmissionCycleDetailView initialStage="applications" />;
}
