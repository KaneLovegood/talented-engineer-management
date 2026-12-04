import { Suspense } from 'react';

import { AchievementDetailView } from '@/features/achievements/components/achievement-detail-view';

export default function AchievementDetailPage() {
  return (
    <Suspense fallback={null}>
      <AchievementDetailView />
    </Suspense>
  );
}
