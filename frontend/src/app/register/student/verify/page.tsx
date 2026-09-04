import type { Metadata } from 'next';
import Image from 'next/image';

import { StudentRegistrationVerifyForm } from '@/features/auth/components/student-registration-verify-form';

export const metadata: Metadata = {
  title: 'Xác thực tài khoản',
  robots: {
    index: false,
    follow: false,
  },
};

export default function VerifyStudentRegistrationPage() {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#f7f9fc] px-4 py-8 sm:px-6">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-[#002b6b]/35" />
      <section
        aria-labelledby="verify-title"
        className="relative z-10 w-full max-w-[420px] rounded-xl border border-white/70 bg-white px-6 py-8 shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:px-8 sm:py-10"
      >
        <header className="text-center">
          <h1
            id="verify-title"
            className="font-[family-name:var(--font-hanken)] text-2xl font-semibold tracking-[-0.02em] text-[#002b6b]"
          >
            Xác thực tài khoản
          </h1>
        </header>
        <StudentRegistrationVerifyForm />
      </section>
    </main>
  );
}
