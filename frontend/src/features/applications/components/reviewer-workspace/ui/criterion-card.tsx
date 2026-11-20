'use client';

import { AlertCircle, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/applications/components/reviewer-workspace/lib/workspace-constants';
import { CriterionAppraisal } from '@/features/applications/components/reviewer-workspace/ui/criterion-appraisal';
import { CriterionEvidence } from '@/features/applications/components/reviewer-workspace/ui/criterion-evidence';
import { CriterionScoring } from '@/features/applications/components/reviewer-workspace/ui/criterion-scoring';

interface CriterionCardProps {
  achievementTypes: any[];
  activeScore: number;
  autoScore: number;
  criterion: any;
  currentStatus: string;
  detail: any;
  details: any;
  evidenceReviewStatus: string | null;
  isAuto: boolean;
  isCollapsed: boolean;
  isReadOnly: boolean;
  isSavingSupplement: boolean;
  localComment: string;
  manualScore: number;
  matchedAch: any;
  onAutoToggle: (checked: boolean) => void;
  onCommentChange: (value: string) => void;
  onManualScore: (value: number) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSaveSupplement: () => void;
  onStatusChange: (status: string) => void;
  onToggleCollapse: () => void;
}

// Thẻ 1 tiêu chí trong workspace duyệt (header + minh chứng + thẩm định + điểm),
// tách từ applications-view.tsx (không đổi UI).
export function CriterionCard({
  achievementTypes,
  activeScore,
  autoScore,
  criterion,
  currentStatus,
  detail,
  details,
  evidenceReviewStatus,
  isAuto,
  isCollapsed,
  isReadOnly,
  isSavingSupplement,
  localComment,
  manualScore,
  matchedAch,
  onAutoToggle,
  onCommentChange,
  onManualScore,
  onPreviewFile,
  onSaveSupplement,
  onStatusChange,
  onToggleCollapse,
}: CriterionCardProps) {
  const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:shadow-md">
      {/* Card Header (Clickable for Expand / Collapse) */}
      <div
        onClick={onToggleCollapse}
        className="bg-bg flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 transition-colors hover:bg-slate-100/80"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="bg-accent rounded-md px-2.5 py-1 font-mono text-xs font-bold text-white uppercase">
            Tiêu chí: {criterion.name}
          </span>
          {criterion.isMandatory && (
            <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
              Bắt buộc
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-500">
            Điểm:{' '}
            {matchedAch || isAuto === false ? (
              <>
                <strong className="text-accent font-mono">{activeScore.toFixed(2)}</strong> /{' '}
                {criterion.maxScore}đ
              </>
            ) : (
              <span className="font-mono text-xs text-slate-400 italic">Chưa khai báo</span>
            )}
          </span>

          {matchedAch ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                statusClassNames[matchedAch.reviewStatus] || 'bg-slate-100'
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  matchedAch.reviewStatus === 'APPROVED'
                    ? 'bg-emerald-500'
                    : matchedAch.reviewStatus === 'REJECTED'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                }`}
              />
              {statusDisplayNames[matchedAch.reviewStatus] || matchedAch.reviewStatus}
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 italic">
              {criterion.isMandatory ? 'Chưa khai báo (Bắt buộc)' : 'Chưa khai báo'}
            </span>
          )}

          <button
            type="button"
            className="grid size-7 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
            title={isCollapsed ? 'Mở rộng' : 'Thu nhỏ'}
          >
            {isCollapsed ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </button>
        </div>
      </div>

      {/* Card Body (Collapsible) */}
      {!isCollapsed && (
        <div className="animate-in fade-in space-y-5 p-5 duration-150">
          {matchedAch ? (
            <div className="space-y-4">
              {/* Itemized Calculation Details for Custom Criteria */}
              {Boolean(
                (details && details.length > 0) ||
                detail.scoreBreakdown?.find((b: any) => b.criterionCode === criterion.code)?.details
                  ?.length > 0,
              ) && (
                <CriterionScoreDetails
                  criterionCode={criterion.code}
                  detail={detail}
                  details={details}
                />
              )}

              <CriterionEvidence
                achievementTypes={achievementTypes}
                matchedAch={matchedAch}
                onPreviewFile={onPreviewFile}
              />

              {/* Appraisal Section */}
              <CriterionAppraisal
                currentStatus={currentStatus}
                isReadOnly={isReadOnly}
                isSavingSupplement={isSavingSupplement}
                localComment={localComment}
                matchedAch={matchedAch}
                onCommentChange={onCommentChange}
                onSaveSupplement={onSaveSupplement}
                onStatusChange={onStatusChange}
              />
            </div>
          ) : (
            <div className="space-y-1.5 py-1">
              <p className="text-xs text-slate-400 italic">
                Sinh viên chưa khai báo minh chứng cho tiêu chí này.
              </p>
              {criterion.isMandatory && (
                <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700">
                  <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
                  <span>Tiêu chí bắt buộc chưa có minh chứng (Không thể duyệt đạt)</span>
                </div>
              )}
            </div>
          )}

          {/* Criterion Scoring Controls */}
          <CriterionScoring
            activeScore={activeScore}
            autoScore={autoScore}
            criterion={criterion}
            evidenceReviewStatus={evidenceReviewStatus}
            isAuto={isAuto}
            isReadOnly={isReadOnly}
            manualScore={manualScore}
            matchedAch={matchedAch}
            onAutoToggle={onAutoToggle}
            onManualScore={onManualScore}
          />
        </div>
      )}
    </article>
  );
}

function CriterionScoreDetails({
  criterionCode,
  detail,
  details,
}: {
  criterionCode: string;
  detail: any;
  details: any;
}) {
  const breakdownList =
    details ||
    detail.scoreBreakdown?.find((b: any) => b.criterionCode === criterionCode)?.details ||
    [];

  if (!breakdownList.length) {
    return null;
  }

  return (
    <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
      <div className="text-accent flex items-center gap-1.5 text-xs font-bold">
        <Sparkles className="size-3.5" />
        <span>Chi tiết điểm thành phần:</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {breakdownList.map((d: any, idx: number) => {
          const label = d.label || d.fieldKey || d.metricCode || `Chỉ số ${idx + 1}`;
          const val =
            d.recognizedValue !== null && d.recognizedValue !== undefined
              ? String(d.recognizedValue)
              : '—';
          const points = d.awardedPoints ?? d.score ?? 0;
          return (
            <div
              key={idx}
              className="flex items-center justify-between rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs"
            >
              <span className="font-medium text-slate-700">
                {label}: <strong>{val}</strong>
              </span>
              <span className="text-accent font-mono font-bold">+{points}đ</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
