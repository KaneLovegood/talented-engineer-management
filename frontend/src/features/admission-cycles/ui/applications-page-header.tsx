'use client';

import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck,
  MoreHorizontal,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type {
  AppListTab,
  CycleWorkspaceTab,
} from '@/features/admission-cycles/hooks/use-applications-filters';

interface ApplicationsPageHeaderProps {
  activeCycleTab: CycleWorkspaceTab;
  appListTab: AppListTab;
  canApprove: boolean;
  cycle: any;
  decidedCount: number;
  hasUpdatePermission: boolean;
  isPublishPending: boolean;
  onOpenCycleDetail: () => void;
  onOpenPaperDialog: () => void;
  onPublish: () => void;
  onSelectAppTab: (tab: AppListTab) => void;
  onSelectCriteriaTab: () => void;
  pendingCount: number;
  proposalDetail: any;
  proposalStatus: string;
}

export function ApplicationsPageHeader({
  activeCycleTab,
  appListTab,
  canApprove,
  cycle,
  decidedCount,
  hasUpdatePermission,
  isPublishPending,
  onOpenCycleDetail,
  onOpenPaperDialog,
  onPublish,
  onSelectAppTab,
  onSelectCriteriaTab,
  pendingCount,
  proposalDetail,
  proposalStatus,
}: ApplicationsPageHeaderProps) {
  return (
    <>
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
            <Users className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
              Hồ sơ xét tuyển
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{cycle.name}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Workflow: Trình Phòng Đào tạo / Trạng thái duyệt / Công bố */}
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

          {proposalStatus === 'APPROVED_BY_RECTOR' && !proposalDetail?.proposal?.publishedAt && (
            <div className="flex items-center gap-2">
              {proposalDetail?.proposal?.rectorDecisionNo && (
                <span className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:inline-flex">
                  <ShieldCheck className="size-3.5 text-emerald-600" />
                  BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
                </span>
              )}
              {canApprove && (
                <Button
                  size="sm"
                  onClick={onPublish}
                  disabled={isPublishPending}
                  className="bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                >
                  <Award className="mr-1.5 size-4" />
                  {isPublishPending ? 'Đang công bố...' : 'Công bố kết quả trúng tuyển'}
                </Button>
              )}
            </div>
          )}

          {proposalDetail?.proposal?.publishedAt && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              Đã công bố trúng tuyển
            </span>
          )}

          <BackButton fallbackUrl="/dashboard/admission-cycles" />

          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Menu thao tác"
              title="Menu thao tác"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none"
            >
              <MoreHorizontal className="size-3.5 text-slate-500" />
              <span>Thao tác</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="min-w-[220px]">
              <DropdownMenuItem onClick={onOpenCycleDetail}>
                <Eye className="size-4" aria-hidden="true" />
                <span>Chi tiết đợt</span>
              </DropdownMenuItem>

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

      {/* Banner thông báo BGH đã duyệt khi chưa công bố */}
      {proposalStatus === 'APPROVED_BY_RECTOR' && !proposalDetail?.proposal?.publishedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="size-5 shrink-0 text-emerald-700" />
            <div>
              <strong>Ban Giám hiệu đã phê duyệt danh sách trúng tuyển:</strong> Số Quyết định{' '}
              <span className="font-mono font-bold text-emerald-800">
                {proposalDetail?.proposal?.rectorDecisionNo || '—'}
              </span>
              {proposalDetail?.proposal?.rectorNotes && (
                <span className="mt-0.5 block text-emerald-800 italic">
                  &quot;{proposalDetail.proposal.rectorNotes}&quot;
                </span>
              )}
            </div>
          </div>
          {canApprove && (
            <Button
              size="sm"
              onClick={onPublish}
              disabled={isPublishPending}
              className="bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <Award className="mr-1.5 size-4" />
              {isPublishPending ? 'Đang công bố...' : 'Công bố kết quả trúng tuyển'}
            </Button>
          )}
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
              onClick={() => onSelectAppTab(key)}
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
          onClick={onSelectCriteriaTab}
          className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
            activeCycleTab === 'CRITERIA_APPRAISAL'
              ? 'border-accent text-accent'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="size-4" />
          <span>Duyệt theo tiêu chí</span>
          <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
            Bảng điểm
          </span>
        </button>
      </div>
    </>
  );
}
