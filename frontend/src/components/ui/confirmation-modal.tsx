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
    iconBadgeClass: 'bg-[#e9efff] text-[#002b6b]',
    defaultIcon: <Info aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Xác nhận',
  },
  edit: {
    iconBadgeClass: 'bg-[#e9efff] text-[#002b6b]',
    defaultIcon: <Pencil aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Tạo phiên bản mới',
  },
  danger: {
    iconBadgeClass: 'bg-rose-50 text-rose-600 border border-rose-100',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-[#ba1a1a] text-white hover:bg-[#93000a]',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  destructive: {
    iconBadgeClass: 'bg-rose-50 text-rose-600 border border-rose-100',
    defaultIcon: <AlertOctagon aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-[#ba1a1a] text-white hover:bg-[#93000a]',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  warning: {
    iconBadgeClass: 'bg-amber-50 text-amber-700 border border-amber-200/60',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Tiếp tục',
  },
  success: {
    iconBadgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
    defaultIcon: <CheckCircle2 aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-[#006e33] text-white hover:bg-[#005325]',
    defaultConfirmText: 'Đồng ý',
  },
  archive: {
    iconBadgeClass: 'bg-slate-100 text-slate-700 border border-slate-200/80',
    defaultIcon: <Archive aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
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
  closeOnBackdropClick = false,
  maxWidth = 'md',
}: ConfirmationModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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
      className="animate-in fade-in fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4 backdrop-blur-xs duration-150"
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <section
        className={`relative w-full ${maxWidthClasses[maxWidth]} animate-in zoom-in-95 rounded-[26px] border border-slate-200/90 bg-white p-6 shadow-2xl duration-150 sm:p-7`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header ở trên: Icon bo góc + Tiêu đề */}
        <div className="flex items-center gap-3.5">
          <span
            className={`grid size-12 shrink-0 place-items-center rounded-2xl ${config.iconBadgeClass}`}
          >
            {renderedIcon}
          </span>
          <h2 className="text-lg font-bold text-[#191c1e] sm:text-[19px]">{title}</h2>
        </div>

        {/* 2. Giữa là text để đọc (nội dung trải dài rõ ràng) */}
        <div className="mt-4 space-y-3">
          {description ? (
            <div className="text-[14px] leading-relaxed text-[#434651]">{description}</div>
          ) : null}

          {note ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs text-slate-600">
              {note}
            </div>
          ) : null}

          {children ? <div>{children}</div> : null}
        </div>

        {/* 3. Cuối cùng là nút bấm */}
        <div className="mt-6 flex flex-col-reverse items-stretch justify-end gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          {showCancel ? (
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={onClose}
              className="shadow-3xs h-11 w-full rounded-2xl border-slate-200 px-5 text-sm font-bold text-[#434651] transition-colors hover:bg-slate-50 hover:text-slate-900 sm:w-auto"
            >
              {cancelText}
            </Button>
          ) : null}
          {onConfirm ? (
            <Button
              type="button"
              disabled={isLoading}
              onClick={() => void onConfirm()}
              className={`shadow-3xs h-11 w-full rounded-2xl px-6 text-sm font-bold transition-all sm:w-auto ${config.confirmButtonClass}`}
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
