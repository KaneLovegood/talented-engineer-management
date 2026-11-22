'use client';

import { type LucideIcon, Plus } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface DriveAddButtonProps {
  /** Nhãn văn bản hiển thị trên desktop (sm: trở lên) */
  label: string;
  /** Nội dung tooltip hiển thị khi hover hoặc chạm. Mặc định là tooltip || title || label */
  tooltip?: string;
  /** Đường dẫn điều hướng nếu nút đóng vai trò là liên kết (Link) */
  href?: string;
  /** Trình xử lý sự kiện click khi nút đóng vai trò là button */
  onClick?: (event: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
  /** Trạng thái vô hiệu hóa */
  disabled?: boolean;
  /** Icon tùy biến (mặc định là Plus từ lucide-react) */
  icon?: LucideIcon;
  /** Thuộc tính tiêu đề trợ năng title */
  title?: string;
  /** Thuộc tính aria-label trợ năng */
  'aria-label'?: string;
  /** Class CSS tùy biến bổ sung */
  className?: string;
  /** Loại button khi không phải Link (mặc định là 'button') */
  type?: 'button' | 'submit' | 'reset';
  /** Tùy chọn render component tùy biến (truyền xuống Base UI Primitive) */
  render?: React.ReactElement;
}

/**
 * Nút Thêm chuẩn Google Drive M3 (DriveAddButton / SectionActionButton)
 * - Mobile (< sm): Nút tròn kích thước 32x32px gọn gàng, hiển thị icon Plus ở giữa.
 * - Desktop (sm:): Nút dạng viên thuốc (pill) h-9, min-w-[108px] hiển thị icon Plus kèm nhãn chữ.
 * - Tích hợp sẵn SimpleTooltip, hỗ trợ cả onClick lẫn điều hướng Link qua Next.js.
 */
export function DriveAddButton({
  label,
  tooltip,
  href,
  onClick,
  disabled = false,
  icon: Icon = Plus,
  title,
  'aria-label': ariaLabel,
  className,
  type = 'button',
  render,
  ...props
}: DriveAddButtonProps) {
  const effectiveTitle = title ?? tooltip ?? label;
  const effectiveAriaLabel = ariaLabel ?? effectiveTitle;
  const effectiveTooltip = tooltip ?? effectiveTitle;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    if (disabled) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  const resolvedRender = render ?? (href && !disabled ? <Link href={href} /> : undefined);
  const isNonNativeButton = Boolean(resolvedRender && resolvedRender.type !== 'button');

  const buttonElement = (
    <Button
      variant="drive-primary"
      shape="pill"
      type={isNonNativeButton ? undefined : type}
      nativeButton={isNonNativeButton ? false : undefined}
      onClick={handleClick}
      disabled={disabled}
      title={effectiveTitle}
      aria-label={effectiveAriaLabel}
      aria-disabled={disabled}
      render={resolvedRender}
      className={cn(
        // Mobile: tròn hoàn toàn 32x32px, chỉ hiện icon Plus ở giữa
        'flex size-8 shrink-0 items-center justify-center p-0 shadow-xs transition-all',
        // Desktop (sm:): pill mở rộng tự nhiên theo nội dung, chiều cao 36px (h-9), min-width 108px
        'sm:h-9 sm:w-auto sm:min-w-[108px] sm:gap-1.5 sm:px-3.5 sm:text-xs sm:font-semibold',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      {...props}
    >
      <Icon className="size-4 shrink-0" />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );

  if (effectiveTooltip) {
    return (
      <SimpleTooltip content={effectiveTooltip} side="top">
        {disabled ? <span className="inline-flex shrink-0">{buttonElement}</span> : buttonElement}
      </SimpleTooltip>
    );
  }

  return buttonElement;
}

export { DriveAddButton as SectionActionButton };
