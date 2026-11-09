'use client';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';

interface ProgramDetailHeaderProps {
  isEditing: boolean;
}

// Header trang chuẩn Google Material 3 / Google Workspace
export function ProgramDetailHeader({ isEditing }: ProgramDetailHeaderProps) {
  return (
    <BreadcrumbBack
      href="/dashboard/programs"
      parentLabel="Chương trình"
      currentLabel={isEditing ? 'Chỉnh sửa' : 'Chi tiết'}
      backLabel="Quay lại danh sách chương trình"
    />
  );
}
