import { DeclareAchievementView } from '@/features/achievements/components/declare-achievement-view';
import { Suspense } from 'react';

export default function DeclareAchievementPage() {
  return (
    <Suspense fallback={<div>Đang tải form khai báo...</div>}>
      <DeclareAchievementView />
    </Suspense>
  );
}
