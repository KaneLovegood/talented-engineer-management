'use client';

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit,
  ExternalLink,
  FileCheck2,
  Lock,
  UserPlus,
} from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import type { ApplicationAllowedAction } from '@/features/achievements/api/achievements.api';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { openEvidenceReviewTab } from '@/features/scoring/utils/evidence-review-tab';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatDateTime } from '@/lib/utils';

interface ApplicationEvaluationOverlayProps {
  appStatus: string;
  canApprove: boolean;
  confirmActionLabel: string;
  decisionReason: string;
  detail: any;
  detailError: unknown;
  hasFailedMandatory: boolean;
  hasUnreviewedMandatory: boolean;
  isErrorDetail: boolean;
  isPendingDetail: boolean;
  isReadOnly: boolean;
  isSavePending: boolean;
  localReviewStatuses: Record<string, string>;
  mandatoryCriteria: any[];
  onAppStatusChange: (value: string) => void;
  onClose: () => void;
  onDecisionReasonChange: (value: string) => void;
  onRequestConfirm: (app: any) => void;
  onRetry: () => void;
  onSave: () => void;
  onStartAdjusting: () => void;
  scoringDetails: { items: any[]; totalScore: number };
  selectedAppSummary: any;
  visibleReviewCriteria: any[];
}

export function ApplicationEvaluationOverlay({
  appStatus,
  canApprove,
  confirmActionLabel,
  decisionReason,
  detail,
  detailError,
  hasFailedMandatory,
  hasUnreviewedMandatory,
  isErrorDetail,
  isPendingDetail,
  isReadOnly,
  isSavePending,
  localReviewStatuses,
  mandatoryCriteria,
  onAppStatusChange,
  onClose,
  onDecisionReasonChange,
  onRequestConfirm,
  onRetry,
  onSave,
  onStartAdjusting,
  scoringDetails,
  selectedAppSummary,
  visibleReviewCriteria,
}: ApplicationEvaluationOverlayProps) {
  return (
    <div className="animate-in fade-in bg-bg fixed inset-0 z-50 flex flex-col text-slate-900 duration-150 select-none">
      {/* Top Workspace Header: chỉ thông tin sinh viên */}
      <header className="flex h-16 shrink-0 items-center border-b border-slate-200 bg-white px-6 shadow-2xs">
        <div className="flex min-w-0 items-center gap-4">
          <BackButton onClick={onClose} title="Quay lại danh sách" />
          <div className="h-6 w-px bg-slate-200" />
          <span className="truncate text-base font-bold text-slate-900 sm:text-lg">
            {detail
              ? `${detail.studentName} · MSSV: ${detail.studentCode}`
              : isPendingDetail
                ? 'Đang tải hồ sơ...'
                : 'Lỗi tải hồ sơ'}
          </span>
        </div>
      </header>

      {/* Workspace Body */}
      {isPendingDetail ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Clock className="text-accent size-10 animate-spin" />
            <span className="text-sm font-semibold text-slate-600">
              Đang tải chi tiết hồ sơ và minh chứng sinh viên...
            </span>
          </div>
        </div>
      ) : isErrorDetail || !detail ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-white p-8 shadow-2xs">
            <div className="grid size-12 place-items-center rounded-full bg-rose-50 text-rose-600">
              <AlertCircle className="size-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Không thể tải thông tin hồ sơ</h3>
              <p role="alert" className="text-sm text-slate-600">
                {getApiErrorMessage(detailError, {
                  fallback: 'Không thể tải chi tiết hồ sơ xét tuyển.',
                })}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onRetry}
                className="h-9 cursor-pointer text-xs"
              >
                Thử lại
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                className="h-9 cursor-pointer text-xs"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-4 xl:overflow-hidden">
          {/* Criteria header */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold tracking-wider text-slate-900 uppercase">
                Danh sách tiêu chí & Minh chứng ({visibleReviewCriteria.length}/
                {detail?.criteria?.length || 0})
              </h3>
              {mandatoryCriteria.length > 0 && (
                <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {mandatoryCriteria.length} tiêu chí bắt buộc
                </span>
              )}
            </div>
          </div>

          {visibleReviewCriteria.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-xs text-slate-500">Hồ sơ chưa có tiêu chí nào để thẩm định.</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 scrollbar-thin space-y-3 overflow-y-auto py-0.5 pr-1">
              {visibleReviewCriteria.map((crit: any) => {
                const item = scoringDetails.items.find(
                  (i: any) => i.criterion.code === crit.code,
                );
                const matchedAch = item?.matchedAch;
                const currentStatus =
                  (matchedAch && localReviewStatuses[matchedAch.sourceAchievementId]) ||
                  matchedAch?.reviewStatus ||
                  'PENDING';
                const submittedTitle =
                  matchedAch?.snapshot?.title || matchedAch?.achievementTypeName || '';

                return (
                  <div
                    key={crit.id || crit.code}
                    className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-4 shadow-2xs transition-colors ${
                      crit.isMandatory
                        ? 'border-slate-300 ring-1 ring-rose-100'
                        : 'border-slate-200'
                    }`}
                  >
                    <span
                      className={`rounded-lg p-2 ${
                        crit.isMandatory ? 'bg-rose-50 text-rose-700' : 'bg-accent-soft text-accent'
                      }`}
                    >
                      <FileCheck2 className="size-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{crit.name}</h4>
                        {crit.isMandatory ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                            <span className="size-1.5 animate-pulse rounded-full bg-rose-600" />
                            Bắt buộc
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            Tùy chọn
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        Điểm tối đa: {crit.maxScore}đ
                        {submittedTitle ? ` · Đã nộp: ${submittedTitle}` : ''}
                      </p>
                    </div>

                    {matchedAch ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                          currentStatus === 'APPROVED'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : currentStatus === 'NEEDS_SUPPLEMENT'
                              ? 'border border-amber-200 bg-amber-50 text-amber-700'
                              : currentStatus === 'REJECTED'
                                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                : 'border border-blue-200 bg-blue-50 text-blue-700'
                        }`}
                      >
                        {criterionReviewStatusLabel(currentStatus)}
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                          crit.isMandatory
                            ? 'border border-rose-200 bg-rose-50 font-bold text-rose-700'
                            : 'border border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        {crit.isMandatory ? 'Chưa khai báo (Bắt buộc)' : 'Chưa khai báo'}
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">Điểm:</span>
                      {matchedAch ? (
                        <span className="text-accent font-mono text-sm font-bold">
                          {item?.activeScore.toFixed(2)}đ
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-slate-400 italic">—</span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!matchedAch}
                      onClick={() =>
                        openEvidenceReviewTab({
                          appId: detail.id,
                          sourceAchievementId: matchedAch.sourceAchievementId,
                          criterionCode: crit.code,
                          studentName: detail.studentName,
                          studentCode: detail.studentCode,
                          cycleName: detail.cycleName,
                        })
                      }
                      title={
                        matchedAch
                          ? 'Mở biểu mẫu đã nộp trong tab mới để thẩm định'
                          : 'Chưa có minh chứng để xem'
                      }
                      className="text-accent hover:border-accent/40 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ExternalLink className="size-3.5" />
                      <span>Duyệt</span>
                    </button>
                  </div>
                );
              })}

              <p className="px-1 text-[11px] leading-relaxed text-slate-500">
                Bấm <strong className="text-slate-700">Xem form</strong> để mở biểu mẫu sinh viên
                đã nộp trong tab mới và chốt
                <strong className="text-slate-700"> Đạt / Cần bổ sung</strong>. Quay lại tab này,
                trạng thái từng tiêu chí sẽ tự cập nhật; cuối cùng bấm duyệt ở cuối màn hình để
                hoàn tất.
              </p>
            </div>
          )}

          {/* DECISION BAR: điểm hệ thống + quyết định + lý do + nút lưu chung một nhịp h-10 */}
          <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[auto_minmax(220px,250px)_minmax(0,1fr)_auto]">
              {/* Total Score Summary (compact) */}
              <div>
                <span className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Hệ thống chấm
                </span>
                <div className="bg-accent-soft mt-1.5 flex h-10 items-center gap-2 rounded-lg border border-blue-200 px-3 whitespace-nowrap">
                  <span className="text-accent font-mono text-lg font-extrabold">
                    {scoringDetails.totalScore.toFixed(2)}đ
                  </span>
                </div>
              </div>

              {!isReadOnly ? (
                <>
                  <div>
                    <label className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Quyết định phê duyệt <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={appStatus}
                      onChange={(e) => onAppStatusChange(e.target.value)}
                      className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:outline-none"
                    >
                      <option value="">-- Chọn quyết định --</option>
                      <option value="APPROVED">Đạt</option>
                      <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                      <option value="REJECTED">Không đạt</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Lý do / ghi chú quyết định
                    </label>
                    <input
                      type="text"
                      value={decisionReason}
                      onChange={(e) => onDecisionReasonChange(e.target.value)}
                      placeholder="Nhập lý do phê duyệt hoặc yêu cầu sinh viên bổ sung..."
                      className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none"
                    />
                  </div>

                  <Button
                    type="button"
                    onClick={onSave}
                    disabled={
                      isSavePending ||
                      !appStatus ||
                      (appStatus === 'APPROVED' &&
                        (hasUnreviewedMandatory || hasFailedMandatory))
                    }
                    className="bg-accent hover:bg-accent-strong h-10 w-full cursor-pointer text-xs font-semibold text-nowrap text-white shadow-2xs disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {isSavePending ? 'Đang lưu...' : 'Lưu quyết định phê duyệt'}
                  </Button>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:col-span-2 xl:col-span-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold text-slate-700">
                      <Lock className="size-4 text-slate-500" />
                      <span>Trạng thái phê duyệt:</span>
                    </div>
                    {canApprove && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onStartAdjusting}
                        className="text-accent h-7 border-slate-300 bg-white text-xs font-semibold hover:bg-slate-100"
                      >
                        <Edit className="mr-1 size-3" /> Điều chỉnh
                      </Button>
                    )}
                  </div>
                  <div className="mt-2.5">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                        statusClassNames[detail?.status] || 'bg-slate-100'
                      }`}
                    >
                      {statusDisplayNames[detail?.status] || detail?.status}
                      {detail?.outcomeStatus
                        ? ` · ${statusDisplayNames[detail.outcomeStatus] || detail.outcomeStatus}`
                        : ''}
                    </span>
                    {(detail?.resubmitCount ?? 0) > 0 && (
                      <span
                        title={`Sinh viên đã sửa và nộp lại hồ sơ này ${detail?.resubmitCount} lần${
                          detail?.lastResubmittedAt
                            ? `, lần cuối lúc ${formatDateTime(detail.lastResubmittedAt)}`
                            : ''
                        }.`}
                        className="ml-2 inline-block rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800"
                      >
                        Hồ sơ nộp lại
                        {(detail?.resubmitCount ?? 0) > 1
                          ? ` (lần ${detail?.resubmitCount})`
                          : ''}
                      </span>
                    )}
                  </div>

                  {detail?.status === 'APPROVED' &&
                    canApprove &&
                    (
                      (detail?.allowedActions as ApplicationAllowedAction[] | undefined) ??
                      (['CONFIRM_OUTCOME'] as ApplicationAllowedAction[])
                    ).includes('CONFIRM_OUTCOME') && (
                      <div className="mt-2.5">
                        <Button
                          type="button"
                          onClick={() =>
                            onRequestConfirm(
                              selectedAppSummary ?? {
                                id: detail.id,
                                studentCode: detail.studentCode,
                                studentName: detail.studentName,
                              },
                            )
                          }
                          className="h-9 cursor-pointer bg-emerald-600 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700"
                        >
                          <UserPlus className="mr-1.5 size-4" />
                          {confirmActionLabel}
                        </Button>
                      </div>
                    )}

                  {detail?.decisionEffect && (
                    <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                        <CheckCircle2 className="size-3.5" />
                        <span>Kết quả có hiệu lực ngay:</span>
                      </div>
                      {detail.decisionEffect.classId && (
                        <p className="text-[11px]">
                          <span className="font-semibold">Lớp sinh hoạt:</span>{' '}
                          <span className="font-mono">{detail.decisionEffect.classId}</span>
                        </p>
                      )}
                      {detail.decisionEffect.afterStatus && (
                        <p className="text-[11px]">
                          <span className="font-semibold">Trạng thái học tập:</span>{' '}
                          {detail.decisionEffect.afterStatus}
                        </p>
                      )}
                      {detail.decisionEffect.progressionDecision && (
                        <p className="text-[11px]">
                          <span className="font-semibold">Quyết định:</span>{' '}
                          {detail.decisionEffect.progressionDecision === 'PROMOTED'
                            ? 'Đủ điều kiện duy trì'
                            : detail.decisionEffect.progressionDecision === 'COMPLETED'
                              ? 'Đạt chuẩn hoàn thành'
                              : 'Buộc thôi học / Dừng tham gia'}
                        </p>
                      )}
                      {detail.decisionEffect.appliedAt && (
                        <p className="text-[10px] text-emerald-700">
                          Áp dụng lúc: {formatDateTime(detail.decisionEffect.appliedAt)}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
