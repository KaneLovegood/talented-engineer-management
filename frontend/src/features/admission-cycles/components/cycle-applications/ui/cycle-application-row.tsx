'use client';

import {
  Check,
  CheckCircle2,
  Eye,
  FileCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  Mail,
  MoreVertical,
  PenTool,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  getCriterionScoreValueFor,
  getCriterionSubmissionFor,
  resolveCriterionAttributeText,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { CycleCriterionEvidence } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-evidence';
import { CycleCriterionReview } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-review';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { formatDateTime } from '@/lib/utils';

interface CycleApplicationRowProps {
  app: any;
  canApprove?: boolean;
  canReviewCriterion: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  criterionSubmissionByAppId: Map<string, any>;
  cycleId: string;
  hasUpdatePermission: boolean;
  index: number;
  isCriterionMode: boolean;
  isCycleEnded?: boolean;
  isReadyForClass?: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onOpenLetter: (app: any) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenPlan: (app: any) => void;
  onReceiptConfirm: (app: any) => void;
  onOpenRemindModal?: (app: any) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  isFinishing?: boolean;
  isReopening?: boolean;
  selectedCriterion: any;
  showStatusColumn?: boolean;
}

// Một dòng hồ sơ trong bảng danh sách (không đổi UI).
export function CycleApplicationRow({
  app,
  canApprove = false,
  canReviewCriterion,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  index,
  isCriterionMode,
  isCycleEnded = false,
  isReadyForClass = false,
  loadingDocId,
  onConfirmOutcome,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onReceiptConfirm,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  isFinishing = false,
  isReopening = false,
  selectedCriterion,
  showStatusColumn = true,
}: CycleApplicationRowProps) {
  const router = useRouter();

  const isPaper = app.submissionMethod === 'PAPER';
  const isPaperReceived = Boolean(app.paperReceivedAt);
  const criterionSubmission = isCriterionMode
    ? getCriterionSubmissionFor(criterionSubmissionByAppId, app)
    : null;
  const criterionScoreValue = isCriterionMode
    ? getCriterionScoreValueFor(criterionSubmissionByAppId, app)
    : null;
  const totalScoreValue =
    ((app as any).score !== undefined &&
      (app as any).score !== null &&
      !isNaN(Number((app as any).score))) ||
    ((app as any).totalScore !== undefined &&
      (app as any).totalScore !== null &&
      !isNaN(Number((app as any).totalScore)))
      ? Number((app as any).score ?? (app as any).totalScore).toFixed(2)
      : null;
  const scoreValue = isCriterionMode
    ? criterionScoreValue !== null && criterionScoreValue !== undefined
      ? Number(criterionScoreValue).toFixed(2)
      : null
    : totalScoreValue;

  const isUnsubmitted =
    app.status === 'DRAFT' || !app.submittedAt || (app.status === 'REJECTED' && !app.submittedAt);
  const isClassAssigned = app.outcomeStatus === 'CLASS_ASSIGNED' || app.status === 'CLASS_ASSIGNED';
  const displayStatus = isClassAssigned
    ? 'CLASS_ASSIGNED'
    : isUnsubmitted
      ? 'DRAFT'
      : app.outcomeStatus && statusDisplayNames[app.outcomeStatus]
        ? app.outcomeStatus
        : app.status;

  return (
    <tr className="bg-surface">
      {/* STT */}
      <td className="px-2.5 py-3 text-center font-mono text-xs text-slate-400">{index + 1}</td>

      {/* Sinh viên */}
      <td className="px-3 py-3 text-left">
        <div className="font-semibold text-slate-900">{app.studentName || 'Sinh viên'}</div>
        <div className="font-mono text-xs text-slate-500">
          {app.studentCode && app.studentCode !== '—' ? `MSSV: ${app.studentCode}` : app.studentId}
        </div>
      </td>

      {/* Hình thức nộp */}
      <td className="px-3 py-3 text-center whitespace-nowrap">
        {isPaper ? (
          <div className="inline-flex flex-col items-center gap-0.5">
            <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              Nộp giấy
            </span>
            <span className="text-[10px] text-slate-500">
              {isPaperReceived ? '(Đã nhận)' : '(Chờ nộp)'}
            </span>
          </div>
        ) : (
          <span className="rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
            Trực tuyến
          </span>
        )}
      </td>

      {/* Thời điểm nộp */}
      <td className="px-3 py-3 text-center text-xs whitespace-nowrap text-slate-600">
        {formatDateTime(app.submittedAt)}
      </td>

      {/* Các trường đã nộp của tiêu chí đang lọc */}
      {isCriterionMode && (
        <td className="px-3 py-3 text-center">
          <CycleCriterionEvidence key={selectedCriterion?.code} submission={criterionSubmission} />
        </td>
      )}
      {isCriterionMode &&
        (criterionDisplayFields.length > 0 ? (
          criterionDisplayFields.map((field: any) => {
            const fCode = field?.code || field?.key || '';
            const raw = criterionSubmission?.attributes?.[fCode] ?? null;
            let text = resolveCriterionAttributeText(raw);
            if (text === '—' && criterionSubmission?.attributes) {
              // Fallback không phân biệt hoa/thường cho mã field.
              const lower = String(fCode).trim().toLowerCase();
              for (const [k, v] of Object.entries(criterionSubmission.attributes)) {
                if (k && k.toLowerCase() === lower) {
                  text = resolveCriterionAttributeText(v);
                  break;
                }
              }
            }
            if (
              text === '—' &&
              criterionSubmission?.numericValue !== null &&
              criterionSubmission?.numericValue !== undefined
            ) {
              const num = criterionSubmission.numericValue;
              text = Number.isInteger(num) ? String(num) : Number(num).toFixed(2);
            }
            // Ưu tiên hiển thị label của option (vd: loại chứng chỉ).
            const matchedOption = (field?.options ?? []).find(
              (opt: any) =>
                String(opt?.value ?? '').toLowerCase() === String(raw ?? '').toLowerCase(),
            );
            if (matchedOption?.label) {
              text = matchedOption.label;
            }
            return (
              <td
                key={fCode}
                className="max-w-[220px] min-w-[140px] px-3 py-3 text-center text-xs font-medium text-slate-800"
                title={text}
              >
                <span className="block truncate">{text}</span>
              </td>
            );
          })
        ) : (
          <td className="max-w-[220px] min-w-[140px] px-3 py-3 text-center text-xs text-slate-700">
            <span
              className="block truncate font-medium"
              title={criterionSubmission?.title || 'Đã nộp'}
            >
              {criterionSubmission?.title ||
                ((app as any).criterionAttributes &&
                Object.values((app as any).criterionAttributes)[0]
                  ? String(Object.values((app as any).criterionAttributes)[0])
                  : 'Đã nộp')}
            </span>
            {(app as any).criterionFileCount > 0 ||
            (criterionSubmission?.files?.length ?? 0) > 0 ? (
              <span className="mt-0.5 block text-[10px] text-slate-400">
                {`${
                  (app as any).criterionFileCount ?? criterionSubmission?.files?.length ?? 0
                } tệp minh chứng`}
              </span>
            ) : null}
          </td>
        ))}

      {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
      <td className="px-3 py-3 text-center whitespace-nowrap">
        {scoreValue !== null ? (
          <div className="inline-flex flex-col items-center gap-0.5">
            <span className="text-accent rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold">
              {scoreValue}
            </span>
            {isCriterionMode && (criterionSubmission as any)?.isAutoScored === false && (
              <span className="py-0.2 rounded border border-amber-200/70 bg-amber-50 px-1 text-[9px] font-semibold text-amber-700">
                Tự chấm
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>

      {/* Trạng thái: chỉ hiển thị khi không phải tab Chờ duyệt */}
      {showStatusColumn && (
        <td className="px-3 py-3 text-center whitespace-nowrap">
          {isCriterionMode ? (
            <span
              title={criterionSubmission?.reviewerComment || undefined}
              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${(() => {
                const st =
                  criterionSubmission?.reviewStatus ?? (app as any).criterionStatus ?? 'PENDING';
                if (st === 'APPROVED') {
                  return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
                }
                if (st === 'NEEDS_SUPPLEMENT') {
                  return 'border border-amber-200 bg-amber-50 text-amber-700';
                }
                if (st === 'REJECTED') {
                  return 'border border-rose-200 bg-rose-50 text-rose-700';
                }
                return 'border border-blue-200 bg-blue-50 text-blue-700';
              })()}`}
            >
              {criterionReviewStatusLabel(
                criterionSubmission?.reviewStatus ?? (app as any).criterionStatus ?? 'PENDING',
              )}
            </span>
          ) : (
            <div className="inline-flex flex-col items-center gap-1">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  statusClassNames[displayStatus] ||
                  'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {statusDisplayNames[displayStatus] || displayStatus}
              </span>
              {app.requiresCriteriaResubmission && (
                <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                  Cần nộp lại tiêu chí
                </span>
              )}
            </div>
          )}
        </td>
      )}

      {/* Thao tác: các nút thao tác nhanh dạng đồ họa có chú thích (tooltip) và menu 3 chấm */}
      <td className="px-3 py-3 text-center whitespace-nowrap">
        <div className="flex items-center justify-center gap-1">
          {onOpenRemindModal && !isCycleEnded && isUnsubmitted && (
            <SimpleTooltip content="Gửi email nhắc nhở nộp hồ sơ">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenRemindModal(app);
                }}
                aria-label="Gửi email nhắc nhở nộp hồ sơ"
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-blue-200 bg-blue-50/70 text-blue-700 transition-colors hover:bg-blue-100 hover:text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <Mail className="size-4" />
              </button>
            </SimpleTooltip>
          )}

          {canApprove &&
            isReadyForClass &&
            (app.status === 'PENDING' || app.status === 'SUBMITTED') &&
            onQuickFinish && (
              <SimpleTooltip content={isFinishing ? 'Đang duyệt...' : 'Hoàn tất duyệt hồ sơ'}>
                <button
                  type="button"
                  disabled={isFinishing}
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickFinish(app.id);
                  }}
                  aria-label="Hoàn tất duyệt hồ sơ"
                  className="bg-accent hover:bg-accent-strong grid size-8 cursor-pointer place-items-center rounded-lg text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isFinishing ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                </button>
              </SimpleTooltip>
            )}

          {canApprove && app.status === 'APPROVED' && !isClassAssigned && onQuickReopen && (
            <SimpleTooltip
              content={isReopening ? 'Đang mở lại...' : 'Mở lại hồ sơ để chấm điểm lại'}
            >
              <button
                type="button"
                disabled={isReopening}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickReopen(app.id);
                }}
                aria-label="Mở lại hồ sơ để chấm điểm lại"
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isReopening ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <RotateCcw className="size-4" />
                )}
              </button>
            </SimpleTooltip>
          )}

          {isCriterionMode && (
            <CycleCriterionReview
              key={selectedCriterion?.code}
              applicationId={app.id}
              canReview={canReviewCriterion && app.status === 'PENDING'}
              criterionCode={selectedCriterion?.code}
              criterionName={selectedCriterion?.name || 'Tiêu chí'}
              cycleId={cycleId}
              expectedReviewRevision={app.reviewRevision}
              expectedSubmissionRevision={app.submissionRevision}
              maxScore={selectedCriterion?.maxScore}
              studentName={app.studentName || 'Sinh viên'}
              submission={criterionSubmission}
            />
          )}

          <DropdownMenu>
            <SimpleTooltip content="Thao tác khác">
              <DropdownMenuTrigger
                type="button"
                onClick={(e) => e.stopPropagation()}
                aria-label={`Thao tác với hồ sơ ${app.studentName || ''}`}
                className="text-accent hover:bg-accent/5 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors data-[popup-open]:bg-slate-100 data-[state=open]:bg-slate-100"
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
            </SimpleTooltip>
            <DropdownMenuContent side="bottom" align="end" className="w-56">
              {onOpenRemindModal && !isCycleEnded && isUnsubmitted && (
                <DropdownMenuItem onClick={() => onOpenRemindModal(app)}>
                  <Mail className="size-3.5 text-blue-600" />
                  <span>Gửi email nhắc nộp</span>
                </DropdownMenuItem>
              )}
              {canApprove &&
                isReadyForClass &&
                (app.status === 'PENDING' || app.status === 'SUBMITTED') &&
                onQuickFinish && (
                  <>
                    <DropdownMenuItem onClick={() => onQuickFinish(app.id)}>
                      <CheckCircle2 className="size-3.5 text-emerald-600" />
                      <span>Hoàn tất duyệt (Xong)</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
              {canApprove && app.status === 'APPROVED' && !isClassAssigned && onQuickReopen && (
                <>
                  <DropdownMenuItem onClick={() => onQuickReopen(app.id)}>
                    <RotateCcw className="size-3.5 text-slate-600" />
                    <span>Mở lại để chấm điểm lại</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem
                onClick={() => {
                  router.push(`/dashboard/admission-cycles/${cycleId}/applications/${app.id}`);
                }}
              >
                <Eye className="text-accent size-3.5" />
                <span>Xem chi tiết hồ sơ</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={loadingDocId === app.id}
                onClick={() => void onOpenLetter(app)}
              >
                <FileText className="text-accent size-3.5" />
                <span>Xem đơn xét tuyển</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={loadingDocId === app.id}
                onClick={() => void onOpenPlan(app)}
              >
                <GraduationCap className="size-3.5 text-emerald-600" />
                <span>Xem kế hoạch học tập</span>
              </DropdownMenuItem>

              {canConfirmApp(app) && !isClassAssigned && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onConfirmOutcome(app)}>
                    <UserPlus className="size-3.5 text-emerald-600" />
                    <span>{confirmActionLabel}</span>
                  </DropdownMenuItem>
                </>
              )}

              {isPaper && !isPaperReceived && hasUpdatePermission && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onReceiptConfirm(app)}>
                    <FileCheck className="size-3.5 text-amber-600" />
                    <span>Xác nhận tiếp nhận đơn giấy</span>
                  </DropdownMenuItem>
                </>
              )}

              {app.requiresCriteriaResubmission && hasUpdatePermission && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      onOpenPaperDialog(
                        app.studentCode && app.studentCode !== '—' ? app.studentCode : '',
                      );
                    }}
                  >
                    <PenTool className="size-3.5 text-orange-600" />
                    <span>Cập nhật đơn giấy</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </tr>
  );
}
