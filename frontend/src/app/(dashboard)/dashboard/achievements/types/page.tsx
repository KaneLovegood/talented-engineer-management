import { AchievementTypesManagement } from '@/features/achievements/components/achievement-types-management';
import { redirect } from 'next/navigation';

export default function AchievementTypesPage() {
  return <AchievementTypesManagement />;
  redirect('/dashboard/scoring?tab=definitions');
}
