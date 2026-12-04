'use client';

import { CheckCircle2, GraduationCap, LoaderCircle, Plus } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

interface ProgramCreateSuccessModalProps {
  isLoading?: boolean;
  isOpen: boolean;
  onCreateCycle: () => void;
  onGoToDetail: () => void;
}

export function ProgramCreateSuccessModal({
  isLoading = false,
  isOpen,
  onCreateCycle,
  onGoToDetail,
}: ProgramCreateSuccessModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        onGoToDetail();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLoading, onGoToDetail]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-dialog-title"
      className="animate-in fade-in fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-xs duration-150"
    >
      <div
        className="animate-in zoom-in-95 relative w-full max-w-[500px] rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xl duration-150 sm:rounded-[28px] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header với Icon Checkmark xanh lá + Tiêu đề */}
        <div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
            <h2
              id="success-dialog-title"
              className="text-lg font-bold text-slate-900 sm:text-[19px]"
            >
              Tạo chương trình thành công!
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Chương trình đã được lưu. Bạn có thể tạo đợt xét tuyển đầu tiên để bắt đầu tiếp nhận hồ
            sơ sinh viên.
          </p>
        </div>

        {/* Khối giới thiệu Đợt xét tuyển đầu tiên (Container M3) */}
        <div className="bg-drive-bg mt-5 rounded-2xl border border-slate-200/80 p-4.5 shadow-2xs sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="text-drive-blue flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/60 bg-white shadow-2xs">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Đợt xét tuyển đầu tiên</h3>
              <p className="mt-1 text-xs leading-normal text-slate-600">
                Thiết lập thời gian, điều kiện và chỉ tiêu xét tuyển cho chương trình.
              </p>
            </div>
          </div>
        </div>

        {/* Các nút hành động */}
        <div className="mt-6 flex flex-col items-center gap-3">
          <Button
            variant="drive-primary"
            shape="pill"
            type="button"
            disabled={isLoading}
            onClick={onCreateCycle}
            className="h-10 w-full px-5 text-xs font-semibold shadow-xs sm:text-sm"
          >
            {isLoading ? (
              <>
                <LoaderCircle className="mr-2 size-4 animate-spin" />
                Đang khởi tạo đợt xét tuyển...
              </>
            ) : (
              <>
                <Plus className="mr-1.5 size-4" />
                Tạo đợt xét tuyển đầu tiên
              </>
            )}
          </Button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onGoToDetail}
            className="py-1 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-50 sm:text-sm"
          >
            Để sau, xem chi tiết chương trình
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
