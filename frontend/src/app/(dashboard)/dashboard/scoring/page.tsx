import { Suspense } from 'react';

import { TableSkeleton } from '@/components/ui/skeleton';
import { ScoringCriteriaView } from '@/features/scoring/components/scoring-criteria/views/scoring-criteria-view';

export default function ScoringCriteriaPage() {
  return <ScoringCriteriaView />;
  return (
    <Suspense fallback={<TableSkeleton rows={4} label="Đang tải tiêu chí đánh giá..." />}>
      <ScoringCriteriaView />
    </Suspense>
  );
}
