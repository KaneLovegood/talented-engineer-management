'use client';

import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileCheck,
  GraduationCap,
  Menu,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';

export type CycleTab = 'APPLICATIONS' | 'CRITERIA_APPRAISAL';

interface CycleApplicationsHeaderProps {
  activeCycleTab: CycleTab;
  appListTab: AppListTab;
  cycle: any;
  cycleId: string;
  decidedCount: number;
  hasUpdatePermission: boolean;
  onActiveCycleTabChange: (tab: CycleTab) => void;
  onAppListTabChange: (tab: AppListTab) => void;
  onOpenPaperDialog: () => void;
  pendingCount: number;
  primaryClass?: { id: string; name?: string } | null;
  program?: { name?: string } | null;
  proposalDetail: any;
  proposalStatus: string;
}

// Header trang + tab Chờ duyệt/Đã duyệt/Duyệt theo tiêu chí, tách từ
// admission-cycle-applications-view.tsx (không đổi UI).
export function CycleApplicationsHeader({
  activeCycleTab,
  appListTab,
  cycle,
  cycleId,
  decidedCount,
  hasUpdatePermission,
  onActiveCycleTabChange,
  onAppListTabChange,
  onOpenPaperDialog,
  pendingCount,
  primaryClass,
  program,
  proposalDetail,
  proposalStatus,
}: CycleApplicationsHeaderProps) {
  const router = useRouter();

  return (
    <>
      {/* Page Header */}
      <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <BackButton
            fallbackUrl="/dashboard/admission-cycles"
            title="Quay lại danh sách đợt xét tuyển"
          />
          <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
            <Users className="size-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 sm:text-lg">Hồ sơ xét tuyển</h1>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span>{cycle.name}</span>
              {cycle.programId && (
                <>
                  <span className="text-slate-300">•</span>
                  <Link
                    href={`/dashboard/programs/${cycle.programId}`}
                    className="text-accent hover:text-accent-strong inline-flex items-center gap-1 font-semibold hover:underline"
                  >
                    <GraduationCap className="size-3.5" />
                    <span>
                      {program?.name ? `Chương trình ${program.name}` : 'Xem chương trình KSTN'}
                    </span>
                    <ExternalLink className="size-3" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Workflow: Trình Phòng Đào tạo / Trạng thái duyệt */}
          {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              <Clock className="size-3.5 text-amber-600" />
              Đã trình P. Đào tạo
            </span>
          )}

          {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800">
              <Clock className="size-3.5 text-indigo-600" />
              Đã trình BGH
            </span>
          )}

          {proposalStatus === 'APPROVED_BY_RECTOR' &&
            !proposalDetail?.proposal?.publishedAt &&
            proposalDetail?.proposal?.rectorDecisionNo && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="size-3.5 text-emerald-600" />
                BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
              </span>
            )}

          {proposalDetail?.proposal?.publishedAt && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              Đã công bố trúng tuyển
            </span>
          )}

          {primaryClass && cycle?.programId && (
            <Link href={`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`}>
              <Button
                variant="outline"
                size="sm"
                className="h-8 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <GraduationCap className="mr-1.5 size-3.5 text-slate-600" />
                <span>Đi đến lớp học</span>
              </Button>
            </Link>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Menu thao tác"
              title="Menu thao tác"
              className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 focus-visible:ring-ring grid size-9 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors outline-none focus-visible:ring-1"
            >
              <Menu className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="min-w-[220px]">
              <DropdownMenuItem
                onClick={() => router.push(`/dashboard/admission-cycles/${cycleId}`)}
              >
                <Eye className="size-4" aria-hidden="true" />
                <span>Chi tiết đợt</span>
              </DropdownMenuItem>

              {primaryClass && cycle?.programId && (
                <DropdownMenuItem
                  onClick={() =>
                    router.push(`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`)
                  }
                >
                  <GraduationCap className="size-4" aria-hidden="true" />
                  <span>Đi đến lớp học</span>
                </DropdownMenuItem>
              )}

              {cycle.programId && (
                <DropdownMenuItem
                  onClick={() => router.push(`/dashboard/programs/${cycle.programId}`)}
                >
                  <GraduationCap className="size-4" aria-hidden="true" />
                  <span>Xem chương trình KSTN</span>
                </DropdownMenuItem>
              )}

              {cycle.allowPaperSubmission && hasUpdatePermission && (
                <DropdownMenuItem onClick={onOpenPaperDialog}>
                  <UserPlus className="size-4" aria-hidden="true" />
                  <span>Tiếp nhận hồ sơ giấy</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Banner chỉ đạo điều chỉnh của BGH khi bị từ chối */}
      {proposalStatus === 'REJECTED' && proposalDetail?.proposal?.rectorNotes && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
          <AlertCircle className="size-4 shrink-0 text-rose-600" />
          <div>
            <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
            <span>&quot;{proposalDetail.proposal.rectorNotes}&quot;</span>
          </div>
        </div>
      )}

      {/* Tab Selection */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200">
        {(
          [
            {
              key: 'PENDING',
              label: 'Chờ duyệt',
              Icon: Users,
              count: pendingCount,
            },
            {
              key: 'DECIDED',
              label: 'Đã duyệt',
              Icon: FileCheck,
              count: decidedCount,
            },
          ] as const
        ).map(({ key, label, Icon, count }) => {
          const isActive = activeCycleTab === 'APPLICATIONS' && appListTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                onActiveCycleTabChange('APPLICATIONS');
                onAppListTabChange(key);
              }}
              className={`flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                isActive
                  ? 'border-accent text-accent'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="size-4" />
              <span>{label}</span>
              <span
                className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isActive ? 'bg-accent/10 text-accent' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onActiveCycleTabChange('CRITERIA_APPRAISAL')}
          className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
            activeCycleTab === 'CRITERIA_APPRAISAL'
              ? 'border-accent text-accent'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="size-4" />
          <span>Duyệt theo tiêu chí</span>
        </button>
      </div>
    </>
  );
}
