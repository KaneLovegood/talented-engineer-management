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
    iconBadgeClass: 'bg-accent-soft text-accent',
    defaultIcon: <Info aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-white hover:bg-accent-strong',
    defaultConfirmText: 'Xác nhận',
  },
  edit: {
    iconBadgeClass: 'bg-accent-soft text-accent',
    defaultIcon: <Pencil aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-white hover:bg-accent-strong',
    defaultConfirmText: 'Tạo phiên bản mới',
  },
  danger: {
    iconBadgeClass: 'bg-danger-soft text-danger border border-danger/20',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-danger text-white hover:bg-danger/90',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  destructive: {
    iconBadgeClass: 'bg-danger-soft text-danger border border-danger/20',
    defaultIcon: <AlertOctagon aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-danger text-white hover:bg-danger/90',
    defaultConfirmText: 'Xóa vĩnh viễn',
  },
  warning: {
    iconBadgeClass: 'bg-warn-soft text-warn border border-warn/20',
    defaultIcon: <AlertTriangle aria-hidden="true" className="size-5.5 stroke-[2]" />,
    confirmButtonClass: 'bg-accent text-white hover:bg-accent-strong',
    defaultConfirmText: 'Tiếp tục',
  },
  success: {
    iconBadgeClass: 'bg-ok-soft text-ok border border-ok/20',
    defaultIcon: <CheckCircle2 aria-hidden="true" className="size-5 stroke-[2]" />,
    confirmButtonClass: 'bg-ok text-white hover:bg-ok/90',
    defaultConfirmText: 'Đồng ý',
  },
  archive: {
    iconBadgeClass: 'bg-surface-2 text-fg border border-line',
    defaultIcon: <Archive aria-hidden="true" className="size-5" />,
    confirmButtonClass: 'bg-accent text-white hover:bg-accent-strong',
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
      className="animate-in fade-in bg-fg/45 fixed inset-0 z-50 grid place-items-center p-4 backdrop-blur-xs duration-150"
      onClick={closeOnBackdropClick ? onClose : undefined}
    >
      <section
        className={`relative w-full ${maxWidthClasses[maxWidth]} animate-in zoom-in-95 border-line bg-surface rounded-[26px] border p-6 text-left shadow-2xl duration-150 sm:p-7`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header ở trên: Icon bo góc + Tiêu đề */}
        <div className="flex items-center gap-3.5">
          <span
            className={`grid size-12 shrink-0 place-items-center rounded-2xl ${config.iconBadgeClass}`}
          >
            {renderedIcon}
          </span>
          <h2 className="text-fg text-lg font-bold sm:text-[19px]">{title}</h2>
        </div>

        {/* 2. Giữa là text để đọc (nội dung trải dài rõ ràng) */}
        <div className="mt-4 space-y-3">
          {description ? (
            <div className="text-fg-muted text-[14px] leading-relaxed">{description}</div>
          ) : null}

          {note ? (
            <div className="border-line bg-surface-2 text-fg-muted rounded-xl border p-3 text-xs">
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
              className="shadow-3xs text-fg-muted border-line hover:bg-surface-2 hover:text-fg h-11 w-full rounded-2xl px-5 text-sm font-bold transition-colors sm:w-auto"
            >
              {cancelText}
            </Button>
          ) : null}
          {onConfirm ? (
            <Button
              type="button"
              disabled={isLoading || confirmDisabled}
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
