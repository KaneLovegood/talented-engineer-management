import type { Metadata } from 'next';
import { Suspense } from 'react';

import { FinalResultsView } from '@/features/final-results/components/final-results-view';

export const metadata: Metadata = {
  description:
    'Xem xét, phê duyệt danh sách sinh viên trúng tuyển theo Phụ lục 2 (Quy định Điều 10)',
  title: 'Phê duyệt kết quả trúng tuyển | IUH KSTN',
};

export default function FinalResultsPage() {
  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <Suspense fallback={null}>
          <FinalResultsView />
        </Suspense>
      </div>
    </main>
  );
}
