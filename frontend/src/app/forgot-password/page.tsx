import type { Metadata } from 'next';
import Image from 'next/image';

import { ForgotPasswordFlow } from '@/features/auth/components/forgot-password-flow';

export const metadata: Metadata = {
  title: 'Quên mật khẩu - Chương trình Kỹ sư Tài năng',
  description:
    'Khôi phục mật khẩu tài khoản sinh viên tham gia Chương trình Kỹ sư Tài năng - Trường Đại học Công nghiệp TP.HCM (IUH).',
  alternates: {
    canonical: '/forgot-password',
  },
};

export default function ForgotPasswordPage() {
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY || '0x4AAAAAAGKch0HFuc0GTc7p';

  return (
    <main className="login-theme bg-bg relative grid min-h-dvh place-items-center overflow-hidden px-4 py-8 sm:px-6">
      <Image
        src="/login/1784728029839_7024192204240244586_7024192204240244586_4b9dcec72d8343b90f2fdbbe9b650d38.webp"
        alt=""
        fill
        preload
        sizes="100vw"
        className="object-cover"
      />
      <div aria-hidden="true" className="bg-accent/35 absolute inset-0" />

      <section
        aria-labelledby="forgot-password-title"
        className="relative z-10 w-full max-w-[440px] rounded-xl border border-white/70 bg-white px-6 py-8 shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:px-8 sm:py-10"
      >
        <header className="text-center">
          <Image
            src="/login/logo.webp"
            alt="Hệ thống Quản lý Kỹ sư Tài năng"
            width={301}
            height={76}
            preload
            className="mx-auto h-auto w-[260px] max-w-full"
          />
          <h1
            id="forgot-password-title"
            className="text-accent mt-5 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold tracking-[-0.02em]"
          >
            Quên mật khẩu
          </h1>
        </header>

        <ForgotPasswordFlow turnstileSiteKey={turnstileSiteKey} />
      </section>
    </main>
  );
}
