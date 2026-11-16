'use client';

import { CalendarDays, Camera, IdCard, Mail, Shield, User } from 'lucide-react';

import { CopyButton } from '@/components/ui/copy-button';
import type { AuthUser, RoleCode } from '@/features/auth/types/auth.types';
import {
  SegmentedGroup,
  SegmentedRow,
} from '@/features/users/components/profile/segmented-list';
import { ProfileAvatar } from '@/features/users/components/profile-avatar';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';

interface ProfileBasicInfoSectionProps {
  roleCode: RoleCode;
  roleStyle: { bg: string; border: string; text: string };
  user: AuthUser;
}

function formatMemberSince(isoDate?: string | null): string | null {
  if (!isoDate) {
    return null;
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function ProfileBasicInfoSection({
  roleCode,
  roleStyle,
  user,
}: ProfileBasicInfoSectionProps) {
  const memberSince = formatMemberSince(user.createdAt);
  const codeLabel = roleCode === 'STUDENT' ? 'Mã sinh viên' : 'Mã cán bộ / SSO';

  return (
    <SegmentedGroup
      ariaLabel="Thông tin cơ bản"
      title="Thông tin cơ bản"
      subtitle="Một số thông tin cơ bản giúp nhận diện tài khoản của bạn trên hệ thống KSTN"
    >
      <SegmentedRow
        icon={<Camera className="size-5" />}
        label="Ảnh hồ sơ"
        sublabel="Nhấp vào ảnh để xem hoặc cập nhật ảnh đại diện mới"
        right={<ProfileAvatar user={user} size="md" />}
      />

      <SegmentedRow
        icon={<User className="size-5" />}
        label="Tên"
        value={user.name}
        right={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Hoạt động
          </span>
        }
      />

      <SegmentedRow
        icon={<IdCard className="size-5" />}
        label={codeLabel}
        value={<span className="font-mono">{user.institutionalCode}</span>}
        right={<CopyButton value={user.institutionalCode} label="Sao chép mã định danh" />}
      />

      <SegmentedRow
        icon={<Mail className="size-5" />}
        label="Email trường"
        value={<span className="break-all">{user.email}</span>}
        right={<CopyButton value={user.email} label="Sao chép email" />}
      />

      <SegmentedRow
        icon={<Shield className="size-5" />}
        label="Vai trò hệ thống"
        value={
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleStyle.bg} ${roleStyle.border} ${roleStyle.text}`}
            >
              {ROLE_LABELS[roleCode] ?? roleCode}
            </span>
          </div>
        }
        right={
          memberSince ? (
            <span className="text-fg-subtle inline-flex items-center gap-1.5 text-xs">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              <span>Từ {memberSince}</span>
            </span>
          ) : undefined
        }
      />
    </SegmentedGroup>
  );
}
