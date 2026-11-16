'use client';

import { useEffect } from 'react';

export default function ErrorBoundary({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App Router Error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">Đã xảy ra lỗi</h2>
        <p className="mt-2 text-xs text-slate-500">
          Không thể hiển thị nội dung trang này. Vui lòng tải lại trang.
        </p>
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-accent hover:bg-accent-strong cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            Tải lại trang
          </button>
        </div>
      </div>
    </div>
  );
}
