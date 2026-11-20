import type { Metadata } from 'next';
import Image from 'next/image';

import { StudentRegistrationForm } from '@/features/auth/components/student-registration-form';

export const metadata: Metadata = {
  title: 'Đăng ký tài khoản sinh viên - Tuyển sinh KSTN',
  description:
    'Đăng ký tài khoản sinh viên tham gia ứng tuyển Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).',
  alternates: {
    canonical: '/register/student',
  },
};

export default function StudentRegistrationPage() {
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || '0x4AAAAAAGKch0HFuc0GTc7p';

  return (
    <main className="login-theme bg-bg relative grid min-h-dvh place-items-center overflow-hidden p-4">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="bg-accent/35 absolute inset-0" />
      <section
        aria-labelledby="register-title"
        className="relative z-10 w-full max-w-[660px] rounded-2xl border border-white/80 bg-white/95 px-6 py-6 shadow-2xl backdrop-blur-md sm:px-8 sm:py-7"
      >
        <header className="text-center">
          <h1
            id="register-title"
            className="text-accent font-[family-name:var(--font-hanken)] text-xl font-bold tracking-[-0.02em] sm:text-2xl"
          >
            Đăng ký tài khoản sinh viên
          </h1>
          <p className="text-fg-muted mt-1 text-xs">Xác thực bằng email sinh viên IUH.</p>
        </header>
        <StudentRegistrationForm turnstileSiteKey={turnstileSiteKey} />
      </section>
    </main>
  );
}
