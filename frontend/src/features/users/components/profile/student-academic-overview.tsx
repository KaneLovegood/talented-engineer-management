'use client';

import { BookOpen, ChevronRight, GraduationCap, Layers, Sparkles, UsersRound } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { MyClassInfo, StudentProfile } from '@/features/programs/types/programs.types';
import { SegmentedGroup, SegmentedRow } from '@/features/users/components/profile/segmented-list';

interface StudentAcademicOverviewProps {
  isError?: boolean;
  isLoading: boolean;
  myClassInfo?: MyClassInfo | null;
  onRetry?: () => void;
  studentProfile?: StudentProfile | null;
}

export function StudentAcademicOverview({
  isError,
  isLoading,
  myClassInfo,
  onRetry,
  studentProfile,
}: StudentAcademicOverviewProps) {
  const kstnYear = studentProfile?.currentKstnYear ?? myClassInfo?.currentKstnYear;
  const cohort = studentProfile?.cohort || myClassInfo?.program?.entryCohortCode;
  const program = myClassInfo?.program;
  const kstnClass = myClassInfo?.class;
  const specialization = studentProfile?.specialization;

  return (
    <SegmentedGroup
      ariaLabel="Học vụ Kỹ sư Tài năng"
      title="Học vụ Kỹ sư Tài năng"
      subtitle="Chương trình, lớp sinh hoạt và tiến trình đào tạo KSTN của bạn"
      action={
        kstnYear ? (
          <span className="border-accent/25 bg-accent-soft/70 text-accent inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold">
            Năm thứ {kstnYear}
          </span>
        ) : undefined
      }
    >
      {isError ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger flex flex-wrap items-center justify-between gap-3 rounded-[20px] border p-4 text-xs font-medium"
        >
          <span>Không thể tải đầy đủ thông tin học vụ. Vui lòng thử lại.</span>
          {onRetry && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onRetry}
            >
              Thử lại
            </Button>
          )}
        </div>
      ) : isLoading ? (
        <>
          <Skeleton className="h-[68px] rounded-t-[20px] rounded-b-[4px]" />
          <Skeleton className="h-[68px] rounded-[4px]" />
          <Skeleton className="h-[68px] rounded-t-[4px] rounded-b-[20px]" />
        </>
      ) : (
        <>
          <SegmentedRow
            icon={<Sparkles className="size-5" />}
            label="Chương trình KSTN"
            value={program?.name || 'Chưa tham gia chương trình'}
            sublabel={
              program?.code ? `Mã chương trình: ${program.code}` : 'Đang chờ xét tuyển hoặc xếp lớp'
            }
          />

          <SegmentedRow
            icon={<UsersRound className="size-5" />}
            label="Lớp sinh hoạt KSTN"
            value={kstnClass?.name || 'Chưa được xếp lớp'}
            sublabel={
              kstnClass?.code
                ? `Mã lớp: ${kstnClass.code}`
                : program
                  ? 'Chờ phân lớp từ Khoa'
                  : undefined
            }
            href={kstnClass ? '/dashboard/my-class' : undefined}
            right={
              kstnClass ? (
                <ChevronRight className="text-fg-subtle size-5" aria-hidden="true" />
              ) : undefined
            }
          />

          <SegmentedRow
            icon={<Layers className="size-5" />}
            label="Khóa tuyển & Tiến trình"
            value={
              cohort
                ? `${cohort}${kstnYear ? ` • Năm thứ ${kstnYear}` : ''}`
                : kstnYear
                  ? `Năm thứ ${kstnYear}`
                  : 'Chưa cập nhật'
            }
          />

          <SegmentedRow
            icon={
              specialization ? (
                <BookOpen className="size-5" />
              ) : (
                <GraduationCap className="size-5" />
              )
            }
            label="Chuyên ngành / Lớp học phần"
            value={specialization || studentProfile?.className || 'Chưa cập nhật'}
          />
        </>
      )}
    </SegmentedGroup>
  );
}
