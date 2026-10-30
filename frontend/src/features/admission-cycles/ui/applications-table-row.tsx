'use client';

import {
  Eye,
  FileCheck,
  FileText,
  GraduationCap,
  MoreVertical,
  PenTool,
  UserPlus,
} from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  resolveCriterionAttributeText,
  statusClassNames,
  statusDisplayNames,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { formatDateTime } from '@/lib/utils';

export interface ApplicationsTableRowProps {
  app: any;
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  getCriterionScoreValue: (app: any) => number | null;
  getCriterionSubmission: (app: any) => any;
  hasUpdatePermission: boolean;
  index: number;
  isCriterionMode: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onConfirmPaperReceipt: (app: any) => void;
  onOpenDetail: (app: any) => void;
  onOpenLetter: (app: any) => void;
  onOpenPlan: (app: any) => void;
  onUpdatePaperApp: (app: any) => void;
  showStatusColumn?: boolean;
}

export function ApplicationsTableRow({
  app,
  canApprove,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  getCriterionScoreValue,
  getCriterionSubmission,
  hasUpdatePermission,
  index,
  isCriterionMode,
  loadingDocId,
  onConfirmOutcome,
  onConfirmPaperReceipt,
  onOpenDetail,
  onOpenLetter,
  onOpenPlan,
  onUpdatePaperApp,
  showStatusColumn = true,
}: ApplicationsTableRowProps) {
  const isPaper = Boolean(app.isPaperSubmission);
  const isPaperReceived = Boolean(app.paperReceivedAt);
  const criterionSubmission = isCriterionMode ? getCriterionSubmission(app) : null;
  const criterionScoreValue = isCriterionMode ? getCriterionScoreValue(app) : null;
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

  return (
    <tr
      key={app.id}
      onClick={() => onOpenDetail(app)}
      title={`Mở trang chấm chi tiết của ${app.studentName || 'sinh viên'}`}
      className="bg-surface cursor-pointer transition-colors hover:bg-slate-50"
    >
      {/* STT */}
      <td className="px-3 py-3.5 text-center font-mono text-xs text-slate-400">{index + 1}</td>

      {/* Sinh viên (bấm tên để mở trang chấm chi tiết) */}
      <td className="px-4 py-3.5 text-left">
        <button
          type="button"
          onClick={() => onOpenDetail(app)}
          title={`Mở trang chấm chi tiết của ${app.studentName || 'sinh viên'}`}
          className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 transition-colors hover:underline"
        >
          {app.studentName || 'Sinh viên'}
        </button>
        <div className="font-mono text-xs text-slate-500">
          {app.studentCode && app.studentCode !== '—' ? `MSSV: ${app.studentCode}` : app.studentId}
        </div>
      </td>

      {/* Hình thức nộp */}
      <td className="px-4 py-3.5 text-center whitespace-nowrap">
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
      <td className="px-4 py-3.5 text-center text-xs whitespace-nowrap text-slate-600">
        {formatDateTime(app.submittedAt)}
      </td>

      {/* Các trường đã nộp của tiêu chí đang lọc */}
      {isCriterionMode &&
        (criterionDisplayFields.length > 0 ? (
          criterionDisplayFields.map((field: any) => {
            const fCode = field?.code || field?.key || '';
            const raw = criterionSubmission?.attributes?.[fCode] ?? null;
            let text = resolveCriterionAttributeText(raw);
            if (text === '—' && criterionSubmission?.attributes) {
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
                className="max-w-[220px] min-w-[140px] px-4 py-3.5 text-center text-xs font-medium text-slate-800"
                title={text}
              >
                <span className="block truncate">{text}</span>
              </td>
            );
          })
        ) : (
          <td className="max-w-[220px] min-w-[140px] px-4 py-3.5 text-center text-xs text-slate-700">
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
                {`${(app as any).criterionFileCount ?? criterionSubmission?.files?.length ?? 0} tệp minh chứng`}
              </span>
            ) : null}
          </td>
        ))}

      {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
      <td className="px-4 py-3.5 text-center whitespace-nowrap">
        {scoreValue !== null ? (
          <span className="text-accent rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold">
            {scoreValue}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>

      {/* Trạng thái: chỉ hiển thị khi không phải tab Chờ duyệt */}
      {showStatusColumn && (
        <td className="px-4 py-3.5 text-center whitespace-nowrap">
          {isCriterionMode ? (
            <span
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
                  statusClassNames[
                    app.outcomeStatus === 'CLASS_ASSIGNED' ? 'CLASS_ASSIGNED' : app.status
                  ] || 'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {app.outcomeStatus === 'CLASS_ASSIGNED'
                  ? statusDisplayNames.CLASS_ASSIGNED
                  : `${statusDisplayNames[app.status] || app.status}${
                      app.outcomeStatus
                        ? ` · ${statusDisplayNames[app.outcomeStatus] || app.outcomeStatus}`
                        : ''
                    }`}
              </span>
              {app.requiresCriteriaResubmission && (
                <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                  Cần nộp lại tiêu chí
                </span>
              )}
              {(app.resubmitCount ?? 0) > 0 && (
                <span
                  title={`Sinh viên đã sửa và nộp lại hồ sơ này ${app.resubmitCount} lần${
                    app.lastResubmittedAt
                      ? `, lần cuối lúc ${formatDateTime(app.lastResubmittedAt)}`
                      : ''
                  }.`}
                  className="rounded border border-violet-200 bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800"
                >
                  Nộp lại
                  {(app.resubmitCount ?? 0) > 1 ? ` ×${app.resubmitCount}` : ''}
                </span>
              )}
            </div>
          )}
        </td>
      )}

      {/* Thao tác */}
      <td
        className="px-4 py-3.5 text-center whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(app);
            }}
            title="Xem chi tiết hồ sơ"
            aria-label={`Xem chi tiết hồ sơ ${app.studentName || ''}`}
            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
          >
            <Eye className="size-4" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              onClick={(e) => e.stopPropagation()}
              title="Thao tác khác"
              aria-label={`Thao tác khác với hồ sơ ${app.studentName || ''}`}
              className="hover:text-accent data-[popup-open]:text-accent data-[state=open]:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 data-[popup-open]:bg-slate-100 data-[state=open]:bg-slate-100"
            >
              <MoreVertical className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="w-56">
              <DropdownMenuItem onClick={() => onOpenDetail(app)}>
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

              {canConfirmApp(app) && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onConfirmOutcome(app)}>
                    <UserPlus className="size-3.5 text-emerald-600" />
                    <span>{confirmActionLabel}</span>
                  </DropdownMenuItem>
                </>
              )}

              {canApprove && isPaper && !isPaperReceived && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onConfirmPaperReceipt(app)}>
                    <FileCheck className="size-3.5 text-emerald-600" />
                    <span>Đã nhận hồ sơ giấy</span>
                  </DropdownMenuItem>
                </>
              )}

              {canApprove && isPaper && hasUpdatePermission && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onUpdatePaperApp(app)}>
                    <PenTool className="text-accent size-3.5" />
                    <span>Nhập bổ sung / cập nhật</span>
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
