'use client';

import { LoaderCircle } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

import type { EffectiveClassItem } from '../hooks/use-program-create';

interface ProgramCreateConfirmModalProps {
  code: string;
  description?: string;
  effectiveClasses: EffectiveClassItem[];
  entryCohortNumber: string;
  facultyCode?: string;
  facultyName?: string;
  isLoading?: boolean;
  isOpen: boolean;
  majorCode?: string;
  majorName?: string;
  name: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  talentedEngineerYear: string;
  totalCapacity: number;
}

// Modal xác nhận khởi tạo chương trình theo chuẩn Google Drive / Material 3 Dialog
export function ProgramCreateConfirmModal({
  code,
  description,
  effectiveClasses,
  entryCohortNumber,
  facultyCode,
  facultyName,
  isLoading = false,
  isOpen,
  majorCode,
  majorName,
  name,
  onClose,
  onConfirm,
  talentedEngineerYear,
  totalCapacity,
}: ProgramCreateConfirmModalProps) {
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
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLoading, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const cleanedFacultyName = facultyName?.replace(/^Khoa\s+/i, '') || facultyName || '—';
  const displayCohort = entryCohortNumber ? `K${entryCohortNumber}` : '—';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-create-dialog-title"
      className="animate-in fade-in fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-xs duration-150"
      onClick={() => {
        if (!isLoading) {
          onClose();
        }
      }}
    >
      <div
        className="animate-in zoom-in-95 relative w-full max-w-[540px] rounded-[28px] border border-slate-200/90 bg-white p-6 shadow-2xl duration-150 sm:p-7 dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tiêu đề chuẩn Google Drive M3: Typography rõ nét, không dùng icon rườm rà */}
        <h2
          id="confirm-create-dialog-title"
          className="text-2xl font-normal tracking-tight text-slate-900 sm:text-[26px] dark:text-slate-100"
        >
          Tạo chương trình?
        </h2>

        {/* Đoạn mô tả ngữ cảnh ngắn gọn */}
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Chương trình mới sẽ được khởi tạo trong hệ thống với các thông tin thiết lập sau:
        </p>

        {/* Khối thông tin chi tiết của chương trình để người dùng tiện dò lại */}
        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 text-xs sm:p-5 dark:border-slate-800 dark:bg-slate-950/40">
          {/* Header Row: Tên chương trình + Chip Năm KSTN */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-3 dark:border-slate-800/80">
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Tên chương trình
              </span>
              <p className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {name || 'Chương trình Kỹ Sư Tài Năng'}
              </p>
            </div>
            <span className="text-drive-blue inline-flex shrink-0 items-center rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-xs font-semibold dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-300">
              Năm {talentedEngineerYear || '1'}
            </span>
          </div>

          {/* Lưới thông tin 2 cột (Khoa, Ngành, Khóa, Mã) */}
          <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 sm:gap-x-6 sm:gap-y-3.5">
            {/* Khoa */}
            <div>
              <span className="text-slate-500 dark:text-slate-400">Khoa</span>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                {cleanedFacultyName}
              </p>
              {facultyCode && (
                <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  {facultyCode}
                </p>
              )}
            </div>

            {/* Ngành */}
            <div>
              <span className="text-slate-500 dark:text-slate-400">Ngành</span>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                {majorName || '—'}
              </p>
              {majorCode && (
                <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  {majorCode}
                </p>
              )}
            </div>

            {/* Khóa tuyển sinh */}
            <div>
              <span className="text-slate-500 dark:text-slate-400">Khóa tuyển sinh</span>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                {displayCohort}
              </p>
            </div>

            {/* Mã chương trình */}
            <div>
              <span className="text-slate-500 dark:text-slate-400">Mã chương trình</span>
              <p className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {code || '—'}
              </p>
            </div>
          </div>

          {/* Đường kẻ phân cách */}
          <div className="my-3.5 border-t border-slate-200/70 dark:border-slate-800/80" />

          {/* Kế hoạch lớp học & chỉ tiêu */}
          <div>
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
              <span className="text-slate-500 dark:text-slate-400">
                Kế hoạch lớp học ({effectiveClasses.length} lớp)
              </span>
              <span className="text-drive-blue font-semibold">
                Tổng chỉ tiêu: {totalCapacity} SV
              </span>
            </div>

            {effectiveClasses.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {effectiveClasses.map((cls, idx) => (
                  <span
                    key={cls.code || idx}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2 py-1 text-[11px] text-slate-700 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <strong className="font-semibold text-slate-900 dark:text-slate-100">
                      {cls.code}
                    </strong>
                    <span className="text-slate-300 dark:text-slate-600">•</span>
                    <span className="text-drive-blue font-semibold">{cls.capacity} SV</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Mô tả (nếu có) */}
          {description?.trim() ? (
            <>
              <div className="my-3 border-t border-slate-200/70 dark:border-slate-800/80" />
              <div>
                <span className="text-slate-500 dark:text-slate-400">Mô tả</span>
                <p className="mt-0.5 line-clamp-2 leading-relaxed text-slate-700 dark:text-slate-300">
                  {description.trim()}
                </p>
              </div>
            </>
          ) : null}
        </div>

        {/* Nút hành động chuẩn Google Drive M3: Căn phải, nút Huỷ dạng text button xanh, nút Xác nhận dạng pill */}
        <div className="mt-6 flex items-center justify-end gap-2 sm:mt-7 sm:gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="text-drive-blue focus-visible:ring-drive-blue/20 h-10 rounded-full px-4 text-sm font-semibold transition-colors hover:bg-blue-50/80 focus-visible:ring-2 focus-visible:outline-none dark:text-blue-400 dark:hover:bg-blue-950/50"
          >
            Huỷ
          </button>

          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            disabled={isLoading}
            onClick={() => void onConfirm()}
            className="h-10 min-w-[140px] rounded-full px-6 text-sm font-semibold shadow-xs"
          >
            {isLoading ? (
              <>
                <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                Đang tạo...
              </>
            ) : (
              'Xác nhận tạo'
            )}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
