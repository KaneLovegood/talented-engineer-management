import { redirect } from 'next/navigation';

export default function SeoConfigPage() {
  redirect('/dashboard/system-config?tab=portal');
}
