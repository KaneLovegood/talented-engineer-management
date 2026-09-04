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
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#f7f9fc] p-4">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-[#002b6b]/35" />
      <section
        aria-labelledby="register-title"
        className="relative z-10 w-full max-w-[560px] rounded-2xl border border-white/80 bg-white/95 px-6 py-6 shadow-2xl backdrop-blur-md sm:px-8 sm:py-6"
      >
        <header className="text-center">
          <h1
            id="register-title"
            className="font-[family-name:var(--font-hanken)] text-xl font-bold tracking-[-0.02em] text-[#002b6b] sm:text-2xl"
          >
            Đăng ký tài khoản sinh viên
          </h1>
          <p className="mt-1 text-xs text-[#434651]">Xác thực bằng email sinh viên IUH.</p>
        </header>
        <StudentRegistrationForm />
      </section>
    </main>
  );
}
