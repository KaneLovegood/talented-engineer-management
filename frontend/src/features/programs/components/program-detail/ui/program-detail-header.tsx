'use client';

import { BackButton } from '@/components/ui/back-button';

interface ProgramDetailHeaderProps {
  isEditing: boolean;
}

// Header trang chuẩn Google Material 3 / Google Workspace
export function ProgramDetailHeader({ isEditing }: ProgramDetailHeaderProps) {
  if (isEditing) {
    return <div />;
  }

  return (
    <div className="flex items-center gap-3">
      <BackButton
        fallbackUrl="/dashboard/programs"
        title="Quay lại danh sách chương trình"
        className="text-drive-text-muted size-10 rounded-full transition-colors hover:bg-black/5 active:bg-black/10"
      />
    </div>
  );
}
