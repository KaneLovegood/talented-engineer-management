import Image from 'next/image';

import { StudentRegistrationForm } from '@/features/auth/components/student-registration-form';

export default function StudentRegistrationPage() {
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
        aria-labelledby="register-title"
        className="relative z-10 w-full max-w-[560px] rounded-xl border border-white/70 bg-white px-6 py-8 shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:px-8 sm:py-10"
      >
        <header className="text-center">
          <h1
            id="register-title"
            className="font-[family-name:var(--font-hanken)] text-2xl font-semibold tracking-[-0.02em] text-[#002b6b]"
          >
            Đăng ký tài khoản sinh viên
          </h1>
          <p className="mt-2 text-sm text-[#434651]">Xác thực bằng email sinh viên IUH.</p>
        </header>
        <StudentRegistrationForm />
      </section>
    </main>
  );
}
