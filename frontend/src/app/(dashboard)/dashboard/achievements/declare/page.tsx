import { Suspense } from 'react';

import { DeclareAchievementView } from '@/features/achievements/components/declare-achievement-view';

export default function DeclareAchievementPage() {
  return (
    <Suspense fallback={<div>Đang tải form khai báo...</div>}>
      <DeclareAchievementView />
    </Suspense>
  );
}
