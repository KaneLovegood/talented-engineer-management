import { Suspense } from 'react';

import { EditAchievementView } from '@/features/achievements/components/edit-achievement-view';

export default function EditAchievementPage() {
  return (
    <Suspense fallback={null}>
      <EditAchievementView />
    </Suspense>
  );
}
