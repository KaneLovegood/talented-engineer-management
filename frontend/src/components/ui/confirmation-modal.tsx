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
import { createPortal } from 'react-dom';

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
  zIndexClassName?: string;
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
    iconBadgeClass: 'bg-accent-soft text-accent dark:bg-blue-950/60 dark:text-blue-300',
    defaultIcon: <Info aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Xác nhận',
  },
  edit: {
    iconBadgeClass: 'bg-accent-soft text-accent dark:bg-blue-950/60 dark:text-blue-300',
    defaultIcon: <Pencil aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Tạo phiên bản mới',
  },
  danger: {
    iconBadgeClass: 'bg-rose-100/80 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-rose-600 text-white hover:bg-rose-700',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  destructive: {
    iconBadgeClass: 'bg-rose-100/80 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
    defaultIcon: <AlertOctagon aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-rose-600 text-white hover:bg-rose-700',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  warning: {
    iconBadgeClass: 'bg-amber-100/80 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-accent text-accent-on hover:bg-accent-strong',
    defaultConfirmText: 'Tiếp tục',
  },
  success: {
    iconBadgeClass:
      'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
    defaultIcon: <CheckCircle2 aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    defaultConfirmText: 'Đồng ý',
  },
  archive: {
    iconBadgeClass: 'bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200',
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
  zIndexClassName = 'z-[80]',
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

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const config = variantConfig[variant] ?? variantConfig.info;
  const renderedIcon = icon ?? config.defaultIcon;
  const renderedConfirmText = confirmText ?? config.defaultConfirmText;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className={`animate-in fade-in fixed inset-0 ${zIndexClassName} grid place-items-center overflow-y-auto overscroll-contain bg-slate-950/45 p-3 backdrop-blur-xs duration-150 sm:p-4`}
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <section
        className={`relative w-full ${maxWidthClasses[maxWidth]} animate-in zoom-in-95 rounded-2xl bg-white p-5 text-left shadow-2xl ring-1 ring-slate-200/70 duration-150 sm:rounded-[28px] sm:p-7 dark:bg-[#1e1f20] dark:ring-neutral-800`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header chuẩn Google Drive M3: Squircle icon + Tiêu đề */}
        <div className="flex items-start gap-3 sm:items-center sm:gap-3.5">
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-xl sm:size-10 sm:rounded-2xl ${config.iconBadgeClass}`}
          >
            {renderedIcon}
          </span>
          <h2 className="min-w-0 flex-1 pt-1 text-base leading-snug font-bold tracking-tight text-slate-900 sm:pt-0 sm:text-xl dark:text-neutral-100">
            {title}
          </h2>
        </div>

        {/* 2. Nội dung mô tả & container chi tiết */}
        <div className="mt-3.5 space-y-3 sm:mt-4">
          {description ? (
            <div className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-neutral-300">
              {description}
            </div>
          ) : null}

          {note ? (
            <div className="bg-drive-card rounded-2xl p-3.5 text-xs text-slate-600 dark:bg-neutral-800/70 dark:text-neutral-300">
              {note}
            </div>
          ) : null}

          {children ? <div>{children}</div> : null}
        </div>

        {/* 3. Chân hộp thoại: Nút pill Google Drive M3 */}
        <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-2.5">
          {showCancel ? (
            <Button
              type="button"
              variant="ghost"
              shape="pill"
              disabled={isLoading}
              onClick={onClose}
              className="h-10 w-full rounded-full px-4 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:w-auto sm:px-5 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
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
              className={`h-auto min-h-10 w-full rounded-full px-4 py-2 text-center text-sm font-semibold whitespace-normal shadow-xs transition-all sm:h-10 sm:w-auto sm:px-6 sm:py-0 sm:whitespace-nowrap ${config.confirmButtonClass}`}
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
    </div>,
    document.body,
  );
}
