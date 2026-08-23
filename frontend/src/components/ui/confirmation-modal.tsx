'use client';

import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Info,
  LoaderCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from './button';

export type ConfirmationModalVariant =
  | 'info'
  | 'edit'
  | 'danger'
  | 'destructive'
  | 'warning'
  | 'success'
  | 'archive';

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
    iconBadgeClass: string;
    defaultIcon: React.ReactNode;
    confirmButtonClass: string;
    defaultConfirmText: string;
    borderClass: string;
  }
> = {
  info: {
    iconBadgeClass: 'bg-[#e9efff] text-[#002b6b]',
    defaultIcon: <Info aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Xác nhận',
    borderClass: 'border-slate-100',
  },
  edit: {
    iconBadgeClass: 'bg-[#e9efff] text-[#002b6b]',
    defaultIcon: <Pencil aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Tạo phiên bản mới',
    borderClass: 'border-slate-100',
  },
  danger: {
    iconBadgeClass: 'bg-[#ffdad6] text-[#ba1a1a] ring-4 ring-[#ffdad6]/60 shadow-xs',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-6 stroke-[2.2]" />,
    confirmButtonClass: 'bg-[#ba1a1a] text-white hover:bg-[#93000a]',
    defaultConfirmText: 'Xóa vĩnh viễn',
    borderClass: 'border-red-200/80 shadow-red-500/10',
  },
  destructive: {
    iconBadgeClass: 'bg-[#ffdad6] text-[#ba1a1a] ring-4 ring-[#ffdad6]/60 shadow-xs',
    defaultIcon: <AlertOctagon aria-hidden="true" className="size-6 stroke-[2.2]" />,
    confirmButtonClass: 'bg-[#ba1a1a] text-white hover:bg-[#93000a]',
    defaultConfirmText: 'Xóa vĩnh viễn',
    borderClass: 'border-red-200/80 shadow-red-500/10',
  },
  warning: {
    iconBadgeClass: 'bg-[#fff3e0] text-[#b25900] ring-4 ring-[#ffe8cc]/70 shadow-xs',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-6 stroke-[2.2]" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Tiếp tục',
    borderClass: 'border-amber-200/80 shadow-amber-500/10',
  },
  success: {
    iconBadgeClass: 'bg-[#d1f2d9] text-[#006e33]',
    defaultIcon: <CheckCircle2 aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#006e33] text-white hover:bg-[#005325]',
    defaultConfirmText: 'Đồng ý',
    borderClass: 'border-emerald-100',
  },
  archive: {
    iconBadgeClass: 'bg-[#d9e2ff] text-[#002b6b]',
    defaultIcon: <Archive aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-[#002b6b] text-white hover:bg-[#1a428a]',
    defaultConfirmText: 'Lưu trữ',
    borderClass: 'border-slate-100',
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
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const config = variantConfig[variant] ?? variantConfig.info;
  const renderedIcon = icon ?? config.defaultIcon;
  const renderedConfirmText = confirmText ?? config.defaultConfirmText;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <section
        className={`relative w-full ${maxWidthClasses[maxWidth]} rounded-[26px] bg-white p-6 sm:p-7 shadow-2xl border ${config.borderClass} animate-in zoom-in-95 duration-150`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header ở trên: Icon bo góc + Tiêu đề */}
        <div className="flex items-center gap-3.5">
          <span
            className={`grid size-12 shrink-0 place-items-center rounded-2xl ${config.iconBadgeClass}`}
          >
            {renderedIcon}
          </span>
          <h2 className="text-lg font-bold text-[#191c1e] sm:text-[19px]">
            {title}
          </h2>
        </div>

        {/* 2. Giữa là text để đọc (nội dung trải dài rõ ràng) */}
        <div className="mt-4 space-y-3">
          {description ? (
            <div className="text-[14px] leading-relaxed text-[#434651]">
              {description}
            </div>
          ) : null}

          {children ? <div>{children}</div> : null}
        </div>

        {/* 3. Cuối cùng là nút bấm */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
          {showCancel ? (
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={onClose}
              className="h-11 w-full sm:w-auto rounded-2xl border-slate-200 px-5 text-sm font-bold text-[#434651] hover:bg-slate-50 hover:text-slate-900 shadow-3xs transition-colors"
            >
              {cancelText}
            </Button>
          ) : null}
          {onConfirm ? (
            <Button
              type="button"
              disabled={isLoading}
              onClick={() => void onConfirm()}
              className={`h-11 w-full sm:w-auto rounded-2xl px-6 text-sm font-bold shadow-3xs transition-all ${config.confirmButtonClass}`}
            >
              {isLoading ? (
                <>
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin mr-2" />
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
