'use client';

import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';

interface ProgramCreateHeaderProps {
  isSubmitting: boolean;
  onCancel?: () => void;
  onSubmit: () => void;
}

export function ProgramCreateHeader({
  isSubmitting,
  onCancel,
  onSubmit,
}: ProgramCreateHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-4 sm:gap-3 sm:pb-5 dark:border-neutral-800">
      {/* Breadcrumb & Back button */}
      <BreadcrumbBack
        href="/dashboard/programs"
        parentLabel="Chương trình"
        currentLabel="Tạo chương trình mới"
        backLabel="Quay lại danh sách chương trình"
      />

      {/* Action Buttons */}
      <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2.5">
        {onCancel ? (
          <Button
            variant="drive-outline"
            shape="pill"
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
          >
            Hủy
          </Button>
        ) : (
          <Link href="/dashboard/programs">
            <Button
              variant="drive-outline"
              shape="pill"
              type="button"
              disabled={isSubmitting}
              className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
            >
              Hủy
            </Button>
          </Link>
        )}

        <Button
          variant="drive-primary"
          shape="pill"
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="h-9 px-3.5 text-xs font-medium shadow-xs sm:h-10 sm:px-6 sm:text-sm"
        >
          {isSubmitting && (
            <LoaderCircle className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />
          )}
          Xác nhận
        </Button>
      </div>
    </div>
  );
}
