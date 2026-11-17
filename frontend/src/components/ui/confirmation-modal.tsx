'use client';

import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Info,
  LoaderCircle,
  Pencil,
} from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from './button';

export type ConfirmationModalVariant =
  'info' | 'edit' | 'danger' | 'destructive' | 'warning' | 'success' | 'archive';

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void | Promise<void>;
  variant?: ConfirmationModalVariant;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  note?: React.ReactNode;
  children?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  isLoading?: boolean;
  confirmDisabled?: boolean;
  closeOnBackdropClick?: boolean;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

const variantConfig: Record<
  ConfirmationModalVariant,
  {
    confirmButtonClass: string;
    defaultConfirmText: string;
    defaultIcon: React.ReactNode;
    iconBadgeClass: string;
  }
> = {
  info: {
    iconBadgeClass:
      'bg-accent-soft/70 text-accent border border-blue-200/60 dark:border-blue-900/50',
    defaultIcon: <Info aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Xác nhận',
  },
  edit: {
    iconBadgeClass:
      'bg-accent-soft/70 text-accent border border-blue-200/60 dark:border-blue-900/50',
    defaultIcon: <Pencil aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Tạo phiên bản mới',
  },
  danger: {
    iconBadgeClass:
      'border border-rose-200/80 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-rose-600 text-white hover:bg-rose-700',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  destructive: {
    iconBadgeClass:
      'border border-rose-200/80 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400',
    defaultIcon: <AlertOctagon aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-rose-600 text-white hover:bg-rose-700',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  warning: {
    iconBadgeClass:
      'border border-amber-200/80 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Tiếp tục',
  },
  success: {
    iconBadgeClass:
      'border border-emerald-200/80 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400',
    defaultIcon: <CheckCircle2 aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    defaultConfirmText: 'Đồng ý',
  },
  archive: {
    iconBadgeClass:
      'border border-slate-200/80 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
    defaultIcon: <Archive aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Lưu trữ',
  },
};

const maxWidthClasses = {
  sm: 'max-w-sm',
  md: 'max-w-[520px]',
  lg: 'max-w-xl',
  xl: 'max-w-3xl',
};

export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  variant = 'info',
  icon,
  title,
  description,
  note,
  children,
  confirmText,
  cancelText = 'Hủy',
  showCancel = true,
  isLoading = false,
  confirmDisabled = false,
  closeOnBackdropClick = false,
  maxWidth = 'md',
}: ConfirmationModalProps) {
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

  if (!isOpen) {
    return null;
  }

  const config = variantConfig[variant] ?? variantConfig.info;
  const renderedIcon = icon ?? config.defaultIcon;
  const renderedConfirmText = confirmText ?? config.defaultConfirmText;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="animate-in fade-in fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-xs duration-150"
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <section
        className={`relative w-full ${maxWidthClasses[maxWidth]} animate-in zoom-in-95 rounded-[28px] border border-slate-200/90 bg-white p-6 text-left shadow-2xl duration-150 sm:p-7 dark:border-neutral-800 dark:bg-neutral-900`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header chuẩn Google Drive M3: Squircle icon + Tiêu đề */}
        <div className="flex items-center gap-3.5">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl shadow-2xs ${config.iconBadgeClass}`}
          >
            {renderedIcon}
          </span>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
            {title}
          </h2>
        </div>

        {/* 2. Nội dung mô tả & container chi tiết */}
        <div className="mt-4 space-y-3">
          {description ? (
            <div className="text-sm leading-relaxed text-slate-600 dark:text-neutral-300">
              {description}
            </div>
          ) : null}

          {note ? (
            <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-3.5 text-xs text-slate-600 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300">
              {note}
            </div>
          ) : null}

          {children ? <div>{children}</div> : null}
        </div>

        {/* 3. Chân hộp thoại: Nút pill Google Drive M3 */}
        <div className="mt-6 flex flex-col-reverse items-stretch justify-end gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          {showCancel ? (
            <Button
              type="button"
              variant="outline"
              shape="pill"
              disabled={isLoading}
              onClick={onClose}
              className="h-10 w-full rounded-full border border-slate-300/80 bg-white px-5 text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-100/80 hover:text-slate-900 sm:w-auto dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              {cancelText}
            </Button>
          ) : null}
          {onConfirm ? (
            <Button
              type="button"
              shape="pill"
              disabled={isLoading || confirmDisabled}
              onClick={() => void onConfirm()}
              className={`h-10 w-full rounded-full px-6 text-sm font-semibold shadow-xs transition-all sm:w-auto ${config.confirmButtonClass}`}
            >
              {isLoading ? (
                <>
                  <LoaderCircle aria-hidden="true" className="mr-2 size-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                renderedConfirmText
              )}
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
