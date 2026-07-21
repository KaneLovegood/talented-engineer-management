import Image from "next/image";

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh overflow-hidden bg-[#e7eff0] px-4 py-8 sm:px-6 lg:px-8">
      <Image
        src="/login/background.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1140px] items-start justify-center lg:justify-end lg:pt-12">
        <section
          aria-labelledby="login-title"
          className="w-full max-w-[352px] overflow-hidden rounded-md bg-white/75 shadow-[0_8px_30px_rgba(26,66,138,0.12)] backdrop-blur-[2px]"
        >
          <header className="px-5 pb-4 pt-4 text-center">
            <Image
              src="/login/logo.png"
              alt="Hệ thống Quản lý Kỹ sư tài năng"
              width={301}
              height={76}
              priority
              className="mx-auto h-auto w-[301px] max-w-full"
            />
            <h1
              id="login-title"
              className="mt-3 font-sans text-[19px] font-bold leading-7 text-[#095f90]"
            >
              ĐĂNG NHẬP HỆ THỐNG
            </h1>
          </header>

          <form className="border-t border-white/40 px-5 pb-5 pt-3" method="post">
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
    </main>
  );
}
