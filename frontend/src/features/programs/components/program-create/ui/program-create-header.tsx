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
    <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-4 sm:pb-5">
      {/* Breadcrumb & Back button */}
      <BreadcrumbBack
        href="/dashboard/programs"
        parentLabel="Chương trình"
        currentLabel="Tạo chương trình mới"
        backLabel="Quay lại danh sách chương trình"
      />

      {/* Action Buttons */}
      <div className="flex shrink-0 items-center justify-end gap-2">
        {onCancel ? (
          <Button
            variant="drive-outline"
            shape="pill"
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            size="pill-sm"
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
              size="pill-sm"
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
          size="pill-sm"
          className="px-5"
        >
          {isSubmitting && <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />}
          Xác nhận
        </Button>
      </div>
    </div>
  );
}
