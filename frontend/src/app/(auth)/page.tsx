import Image from "next/image";

import { Button } from "@/components/ui/button";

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
            className="mt-5 font-[family-name:var(--font-hanken)] text-[24px] font-semibold leading-8 tracking-[-0.02em] text-[#002b6b]"
          >
            Đăng nhập
          </h1>
          {/* <p className="mt-2 text-sm leading-5 text-[#434651]">
            Quản lý chương trình Kỹ sư Tài năng
          </p> */}
        </header>

        <form className="mt-8 space-y-5" method="post">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="mb-1.5 block text-xs font-semibold tracking-[0.05em] text-[#434651]"
              >
                Tên đăng nhập
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                placeholder="Nhập tên đăng nhập"
                required
                className="h-10 w-full rounded border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none placeholder:text-[#434651]/70 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold tracking-[0.05em] text-[#434651]"
              >
                Mật khẩu
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                required
                className="h-10 w-full rounded border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none placeholder:text-[#434651]/70 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20"
              />
            </div>
          </div>

          <Button
            type="submit"
            className="h-10 w-full rounded bg-[#1a428a] px-4 text-sm font-medium text-white hover:bg-[#002b6b] focus-visible:border-[#002b6b] focus-visible:ring-[#1a428a]/30 active:bg-[#001f4e]"
          >
            Đăng nhập
          </Button>

          <div className="flex items-end justify-between gap-4">
            <a
              href="#forgot-password"
              className="text-[13px] leading-5 text-[#0055b1] underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a428a]"
            >
              Quên mật khẩu?
            </a>
            <span className="text-right text-[10px] leading-4 text-[#434651]">
              ver: 20260708
            </span>
          </div>
        </form>
      </section>
    </main>
  );
}
