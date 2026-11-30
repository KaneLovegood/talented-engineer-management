'use client';

import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { MaterialCloseIcon } from '@/components/ui/material-icons';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';

export interface CanvasFullscreenStatusModalProps {
  errorMessages?: string[];
  errorTitle?: string;
  isLoading?: boolean;
  isRetrying?: boolean;
  loadingLabel?: string;
  onClose: () => void;
  onRetry?: () => void;
  title?: string;
}

/**
 * Khung chờ tải / báo lỗi đồng nhất với `CanvasFullscreenPreviewModal`, tự theo chế độ
 * sáng/tối của người dùng và chuyển thẳng vào khung toàn màn hình không chớp nền trung gian.
 */
export function CanvasFullscreenStatusModal({
  errorMessages = [],
  errorTitle = 'Không thể tải mẫu đơn xét tuyển',
  isLoading = false,
  isRetrying = false,
  loadingLabel = 'Đang tải mẫu đơn xét tuyển...',
  onClose,
  onRetry,
  title = 'Mẫu đơn xét tuyển',
}: CanvasFullscreenStatusModalProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isCompanionFullViewOverlayOpen()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-canvas-fullscreen-root="true"
      data-companion-full-view=""
      className="bg-surface-2 text-fg dark:bg-drive-bg fixed inset-0 z-[130] flex flex-col"
    >
      <header className="border-line/70 bg-drive-surface text-fg flex h-14 shrink-0 items-center gap-2.5 border-b px-3 sm:px-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng và quay lại"
          title="Đóng (Esc)"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <MaterialCloseIcon className="size-5" />
        </button>
        <h2 className="text-fg truncate text-sm font-semibold">{title}</h2>
      </header>

      <div className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-6">
        {isLoading ? (
          <div className="border-line/70 bg-drive-surface text-fg flex flex-col items-center gap-3 rounded-2xl border px-8 py-7 text-center shadow-md">
            <LoaderCircle className="text-drive-blue size-7 animate-spin" aria-hidden="true" />
            <p className="text-sm font-medium">{loadingLabel}</p>
          </div>
        ) : (
          <div
            role="alert"
            className="border-danger/35 bg-drive-surface text-fg flex w-full max-w-lg flex-col gap-4 rounded-2xl border p-6 shadow-md"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="text-danger mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-fg text-sm font-semibold">{errorTitle}</p>
                {errorMessages.map((msg) => (
                  <p key={msg} className="text-fg-muted text-xs leading-relaxed">
                    {msg}
                  </p>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="border-line bg-surface-2 text-fg hover:bg-surface-3/80 inline-flex h-8.5 cursor-pointer items-center rounded-full border px-4 text-xs font-medium transition-colors"
              >
                Quay lại
              </button>
              {onRetry ? (
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={onRetry}
                  className="bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
                >
                  <RefreshCw
                    className={isRetrying ? 'size-3.5 animate-spin' : 'size-3.5'}
                    aria-hidden="true"
                  />
                  <span>{isRetrying ? 'Đang thử lại...' : 'Thử lại'}</span>
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
