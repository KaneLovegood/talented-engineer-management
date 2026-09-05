import { redirect } from 'next/navigation';

export default function AchievementTypesPage() {
  redirect('/dashboard/scoring?tab=definitions');
}
