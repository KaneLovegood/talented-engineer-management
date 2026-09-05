import { redirect } from 'next/navigation';

export default function LanguageNormalizationPage() {
  redirect('/dashboard/achievements/types');
  redirect('/dashboard/scoring?tab=definitions');
}
