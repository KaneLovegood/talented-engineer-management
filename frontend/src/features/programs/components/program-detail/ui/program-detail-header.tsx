'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { BackButton } from '@/components/ui/back-button';

interface ProgramDetailHeaderProps {
  isEditing: boolean;
}

// Header trang chuẩn Google Material 3 / Google Workspace
export function ProgramDetailHeader({ isEditing }: ProgramDetailHeaderProps) {
  return (
    <div className="flex items-center gap-3">
      <BackButton
        fallbackUrl="/dashboard/programs"
        title="Quay lại danh sách chương trình"
        className="size-10 rounded-full text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200"
      />
      <nav
        aria-label="Breadcrumb"
        className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:flex"
      >
        <Link
          href="/dashboard/programs"
          className="rounded-sm px-1 py-0.5 transition-colors hover:text-[#0B57D0]"
        >
          Chương trình
        </Link>
        <ChevronRight className="size-3 text-slate-400" />
        <span className="px-1 py-0.5 font-semibold text-slate-800">
          {isEditing ? 'Chỉnh sửa' : 'Chi tiết'}
        </span>
      </nav>
    </div>
  );
}
