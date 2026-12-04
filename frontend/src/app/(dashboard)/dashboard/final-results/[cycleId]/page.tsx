import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ProposalDocumentDetailView } from '@/features/final-results/components/proposal-document-detail-view';

export const metadata: Metadata = {
  description: 'Biểu mẫu Phụ lục 2 danh sách sinh viên trình duyệt và phê duyệt KSTN.',
  title: 'Chi tiết phê duyệt | IUH KSTN',
};

export default function ProposalDetailPage() {
  return (
    <Suspense fallback={null}>
      <ProposalDocumentDetailView />
    </Suspense>
  );
}
