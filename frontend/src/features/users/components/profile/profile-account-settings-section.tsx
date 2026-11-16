'use client';

import { ChevronRight, KeyRound, Palette } from 'lucide-react';

import {
  SegmentedGroup,
  SegmentedRow,
} from '@/features/users/components/profile/segmented-list';

interface ProfileAccountSettingsSectionProps {
  onOpenChangePassword: () => void;
}

export function ProfileAccountSettingsSection({
  onOpenChangePassword,
}: ProfileAccountSettingsSectionProps) {
  return (
    <SegmentedGroup
      ariaLabel="Bảo mật và tùy chọn cá nhân"
      title="Bảo mật & Tùy chọn cá nhân"
      subtitle="Quản lý mật khẩu đăng nhập và tùy chỉnh hiển thị giao diện theo tài khoản"
    >
      <SegmentedRow
        onClick={onOpenChangePassword}
        icon={<KeyRound className="size-5" />}
        label="Mật khẩu tài khoản"
        value="••••••••••••"
        sublabel="Nhấp để thay đổi mật khẩu đăng nhập (tối thiểu 8 ký tự)"
        right={<ChevronRight className="text-fg-subtle size-5" aria-hidden="true" />}
      />

      <SegmentedRow
        href="/dashboard/system-config/appearance"
        icon={<Palette className="size-5" />}
        label="Giao diện & Bảng màu cá nhân"
        value="Tùy chỉnh Sáng/Tối, màu sắc và cỡ chữ"
        sublabel="Áp dụng riêng cho tài khoản của bạn trên mọi màn hình"
        right={<ChevronRight className="text-fg-subtle size-5" aria-hidden="true" />}
      />
    </SegmentedGroup>
  );
}
