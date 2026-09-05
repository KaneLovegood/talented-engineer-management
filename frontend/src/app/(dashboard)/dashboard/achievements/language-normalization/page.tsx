import { redirect } from 'next/navigation';

export default function LanguageNormalizationPage() {
  redirect('/dashboard/scoring?tab=definitions');
}
