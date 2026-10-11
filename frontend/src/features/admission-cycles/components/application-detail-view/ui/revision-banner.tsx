'use client';

import { Button } from '@/components/ui/button';

interface RevisionBannerProps {
  onReload: () => void;
  visible: boolean;
}

export function RevisionBanner({ onReload, visible }: RevisionBannerProps) {
  if (!visible) {
    return null;
  }
  return (
    <div
      role="alert"
      className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="font-medium">Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.</p>
      <Button
        type="button"
        onClick={() => void onReload()}
        className="shrink-0 cursor-pointer bg-amber-600 font-semibold text-white hover:bg-amber-700"
      >
        Tải bản mới
      </Button>
    </div>
  );
}
