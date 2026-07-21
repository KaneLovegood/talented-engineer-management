import Image from "next/image";

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh bg-[#f7f9fc] lg:grid-cols-2">
      <section
        aria-hidden="true"
        className="relative hidden overflow-hidden lg:block"
      >
        <Image
          src="/login/creative-flat-lay-photo-workspace-desk.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 55vw, 100vw"
          unoptimized
          className="object-cover object-left"
        />
        <div className="absolute inset-0 bg-[#002b6b]/5" />
      </section>

      <section className="flex min-h-dvh items-center justify-center bg-white px-4 py-8 sm:px-6 lg:px-10">
        <div className="w-full max-w-[480px]">
          <section
            aria-labelledby="login-title"
            className="flex min-h-[calc(100dvh-4rem)] w-full flex-col overflow-hidden rounded-xl bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)]"
          >
            <header className="px-8 pb-8 pt-10 text-center">
              <Image
                src="/login/logo.webp"
                alt="Hệ thống Quản lý Kỹ sư tài năng"
                width={301}
                height={76}
                priority
                className="mx-auto h-auto w-[320px] max-w-full"
              />
              <h1
                id="login-title"
                className="mt-3 font-sans text-[19px] font-bold leading-7 text-[#095f90]"
              >
                ĐĂNG NHẬP HỆ THỐNG
              </h1>
            </header>

            <form
              className="flex flex-1 flex-col justify-center border-t border-white/40 px-8 py-10"
              method="post"
            >
              <div className="space-y-3">
                <div>
                  <label htmlFor="username" className="sr-only">
                    Tên đăng nhập
                  </label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Nhập tên đăng nhập"
                    required
                    className="h-10 w-full rounded border border-[#dee2e6] bg-white px-3 text-base text-[#212529] outline-none placeholder:text-[#212529]/75 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20"
                  />
                </div>
                <div>
                  <label htmlFor="password" className="sr-only">
                    Mật khẩu
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    required
                    className="h-10 w-full rounded border border-[#dee2e6] bg-white px-3 text-base text-[#212529] outline-none placeholder:text-[#212529]/75 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-8 flex h-11 w-full items-center justify-center rounded bg-[#1a428a] px-4 text-sm font-medium text-white transition-colors hover:bg-[#002b6b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002b6b] active:bg-[#001f4e]"
              >
                Đăng nhập
              </button>

              <div className="mt-4 flex items-end justify-between gap-4">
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
        </div>
      </section>
    </main>
  );
}
