'use client';

import { Building2, ChevronRight, Globe, Layers, ShieldCheck, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { AuthUser, RoleCode } from '@/features/auth/types/auth.types';
import type { MajorOption, ProgramSummary } from '@/features/programs/types/programs.types';
import {
  SegmentedGroup,
  SegmentedRow,
} from '@/features/users/components/profile/segmented-list';
import { getMajorDisplayName } from '@/features/users/lib/major-display';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';

interface StaffProfileSectionsProps {
  assignedPrograms: ProgramSummary[];
  creationOptionsLoading?: boolean;
  facultyMap: Map<string, string>;
  majorMap: Map<string, { name?: string }>;
  majorsList?: MajorOption[];
  onRetryPrograms?: () => void;
  programsError?: boolean;
  programsLoading?: boolean;
  roleCode: RoleCode;
  user: AuthUser;
}

export function StaffProfileSections({
  assignedPrograms,
  creationOptionsLoading = false,
  facultyMap,
  majorMap,
  majorsList,
  onRetryPrograms,
  programsError = false,
  programsLoading = false,
  roleCode,
  user,
}: StaffProfileSectionsProps) {
  const hasProgramAssignments = (user.programIds?.length ?? 0) > 0;
  const permissionCount = user.permissions?.length ?? 0;

  return (
    <div className="space-y-8">
      {/* 1. Management Scope & Permissions */}
      <SegmentedGroup
        ariaLabel="Phạm vi công tác và phân quyền"
        title="Phạm vi công tác & Phân quyền"
        subtitle="Khoa, ngành phụ trách và thẩm quyền điều phối hồ sơ KSTN"
      >
        {creationOptionsLoading ? (
          <>
            <Skeleton className="h-[68px] rounded-t-[20px] rounded-b-[4px]" />
            <Skeleton className="h-[68px] rounded-[4px]" />
            <Skeleton className="h-[68px] rounded-t-[4px] rounded-b-[20px]" />
          </>
        ) : (
          <>
            <SegmentedRow
              icon={<Building2 className="size-5" />}
              label="Khoa trực thuộc"
              value={
                user.facultyCodes && user.facultyCodes.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {user.facultyCodes.map((code) => {
                      const fullName = facultyMap.get(code);
                      return (
                        <span
                          key={code}
                          className="border-accent/25 bg-accent-soft/50 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs"
                        >
                          <span className="text-accent font-mono font-bold">{code}</span>
                          {fullName && <span className="text-fg font-medium">{fullName}</span>}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="text-accent size-4" aria-hidden="true" />
                    <span>Toàn trường / Toàn quyền theo phân cấp</span>
                  </span>
                )
              }
            />

            <SegmentedRow
              icon={<Layers className="size-5" />}
              label="Ngành quản lý"
              value={
                user.majorCodes && user.majorCodes.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {user.majorCodes.map((code) => {
                      const majorName =
                        majorMap.get(code)?.name || getMajorDisplayName(code, majorsList);
                      return (
                        <span
                          key={code}
                          className="border-line bg-surface inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs"
                        >
                          <span className="text-accent font-mono font-bold">{code}</span>
                          {majorName && majorName !== code && (
                            <span className="text-fg font-medium">{majorName}</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span>Tất cả các ngành đào tạo</span>
                )
              }
            />

            <SegmentedRow
              icon={<ShieldCheck className="size-5" />}
              label="Thẩm quyền hệ thống"
              value={`${ROLE_LABELS[roleCode] ?? roleCode}${permissionCount > 0 ? ` (${permissionCount} quyền hiệu lực)` : ''}`}
            />
          </>
        )}
      </SegmentedGroup>

      {/* 2. Assigned KSTN Programs */}
      {hasProgramAssignments && (
        <SegmentedGroup
          ariaLabel="Chương trình Kỹ sư tài năng phụ trách"
          title="Chương trình Kỹ sư tài năng phụ trách"
          subtitle="Nhấp vào chương trình để mở trang quản lý chi tiết"
          action={
            !programsLoading ? (
              <span className="bg-accent-soft text-accent inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold">
                {assignedPrograms.length} chương trình
              </span>
            ) : undefined
          }
        >
          {programsError ? (
            <div
              role="alert"
              className="border-danger/30 bg-danger-soft text-danger flex flex-wrap items-center justify-between gap-3 rounded-[20px] border p-4 text-xs font-medium"
            >
              <span>Không thể tải danh sách chương trình phụ trách.</span>
              {onRetryPrograms && (
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  onClick={onRetryPrograms}
                >
                  Thử lại
                </Button>
              )}
            </div>
          ) : programsLoading ? (
            <>
              <Skeleton className="h-[72px] rounded-t-[20px] rounded-b-[4px]" />
              <Skeleton className="h-[72px] rounded-t-[4px] rounded-b-[20px]" />
            </>
          ) : assignedPrograms.length === 0 ? (
            <SegmentedRow
              icon={<Sparkles className="size-5" />}
              label="Chương trình được phân công"
              value="Không tìm thấy thông tin chi tiết cho các chương trình được phân công."
            />
          ) : (
            assignedPrograms.map((program) => (
              <SegmentedRow
                key={program.id}
                href={`/dashboard/programs/${program.id}`}
                icon={<Sparkles className="size-5" />}
                label={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="text-accent font-mono font-bold">{program.code}</span>
                    {program.entryCohortCode && (
                      <span className="text-fg-subtle">• {program.entryCohortCode}</span>
                    )}
                    <span>• Năm {program.talentedEngineerYear ?? 1}</span>
                  </span>
                }
                value={program.name}
                sublabel={
                  [program.majorName || program.majorCode, program.facultyName]
                    .filter(Boolean)
                    .join(' • ') || undefined
                }
                right={<ChevronRight className="text-fg-subtle size-5" aria-hidden="true" />}
              />
            ))
          )}
        </SegmentedGroup>
      )}
    </div>
  );
}
