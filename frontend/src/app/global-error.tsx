'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global App Error:', error);
  }, [error]);

  return (
    <html lang="vi">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-slate-800">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
          <h2 className="text-xl font-bold text-rose-600">Đã xảy ra sự cố hệ thống</h2>
          <p className="mt-2 text-sm text-slate-600">
            Đã có lỗi không mong muốn xảy ra trong quá trình tải trang. Vui lòng tải lại trang.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-accent hover:bg-accent-strong mt-6 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white"
          >
            Tải lại trang
          </button>
        </div>
      </body>
    </html>
  );
}
