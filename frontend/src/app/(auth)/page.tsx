import type { Metadata } from 'next';
import Image from 'next/image';

import { LoginForm } from '@/features/auth/components/login-form';

export const metadata: Metadata = {
  title: 'Đăng nhập - Chương trình Kỹ sư Tài năng',
  description:
    'Đăng nhập vào Hệ thống Quản lý Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH). Tra cứu kết quả và nộp hồ sơ xét tuyển.',
  alternates: {
    canonical: '/',
  },
};

export default function LoginPage() {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#f7f9fc] px-4 py-8 sm:px-6">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        preload
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-[#002b6b]/35" />

      <section
        aria-labelledby="login-title"
        className="relative z-10 w-full max-w-[420px] rounded-xl border border-white/70 bg-white px-6 py-8 shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:px-8 sm:py-10"
      >
        <header className="text-center">
          <Image
            src="/login/logo.webp"
            alt="Hệ thống Quản lý Kỹ sư Tài năng"
            width={301}
            height={76}
            preload
            className="mx-auto h-auto w-[280px] max-w-full"
          />
          <h1
            id="login-title"
            className="mt-5 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold tracking-[-0.02em] text-[#002b6b]"
          >
            Đăng nhập
          </h1>
          {/* <p className="mt-2 text-sm leading-5 text-[#434651]">
            Quản lý chương trình Kỹ sư Tài năng
          </p> */}
        </header>

        <LoginForm />
      </section>
    </main>
  );
}
