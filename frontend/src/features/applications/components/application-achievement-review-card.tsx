'use client';

import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Info,
  LoaderCircle,
  Save,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { ManualFieldScoreInput } from '@/features/achievements/api/achievements.api';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { APPLICATION_STATUS_LABELS } from '@/features/applications/components/application-status-badge';

const statusDisplayNames: Record<string, string> = APPLICATION_STATUS_LABELS;

const statusBadgeClasses: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border-orange-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
};

export interface ApplicationAchievementReviewItemData {
  id: string;
  sourceAchievementId?: string | null;
  criterionCode: string;
  reviewStatus: string;
  reviewerComment?: string | null;
  manualScores?: Array<{
    fieldKey: string;
    score: number;
    comment?: string;
    scoredBy?: string;
    scoredAt?: string;
  }>;
  achievementTypeName?: string;
  snapshot?: {
    title?: string;
    issuer?: string;
    issuedDate?: string;
    level?: string;
    numericValue?: number | null;
    textValue?: string | null;
    attributes?: Record<string, unknown>;
    files?: Array<{ fileId: string; originalName: string; sizeBytes?: number }>;
    criterionInputSchema?: AchievementAttributeField[];
    [key: string]: unknown;
  };
}

export interface ApplicationAchievementReviewCardProps {
  achievement: ApplicationAchievementReviewItemData;
  criterion: {
    code: string;
    name: string;
    maxScore: number;
    isMandatory?: boolean;
    inputSchema?: AchievementAttributeField[];
  };
  index?: number;
  isReadOnly?: boolean;
  isReviewing?: boolean;
  onDownloadFile?: (file: { fileId: string; originalName: string; url?: string }) => void;
  onPreviewFile?: (file: { fileId: string; originalName: string; url?: string }) => void;
  onReview: (params: {
    status: string;
    comment?: string;
    manualScores?: ManualFieldScoreInput[];
  }) => Promise<void> | void;
}

export function ApplicationAchievementReviewCard({
  achievement,
  criterion,
  index = 0,
  isReadOnly = false,
  isReviewing = false,
  onDownloadFile,
  onPreviewFile,
  onReview,
}: ApplicationAchievementReviewCardProps) {
  const snap = achievement.snapshot || {};
  const schema = (snap.criterionInputSchema && snap.criterionInputSchema.length > 0
    ? snap.criterionInputSchema
    : criterion.inputSchema || []) as AchievementAttributeField[];

  const attributes = (snap.attributes || {}) as Record<string, unknown>;

  // Manual scoring fields configuration
  const manualFields = useMemo(() => {
    return schema.filter((f) => f.scoring?.mode === 'MANUAL');
  }, [schema]);

  // Local state for appraisal status and comment
  const [reviewStatus, setReviewStatus] = useState<string>(achievement.reviewStatus || 'PENDING');
  const [reviewerComment, setReviewerComment] = useState<string>(
    achievement.reviewerComment || '',
  );

  // Local state for manual scoring: fieldKey -> { score: number | '', comment: string, isScored: boolean }
  const [manualScoresState, setManualScoresState] = useState<
    Record<string, { comment: string; isScored: boolean; score: number | '' }>
  >(() => {
    const state: Record<string, { comment: string; isScored: boolean; score: number | '' }> = {};
    manualFields.forEach((f) => {
      const existing = achievement.manualScores?.find((s) => s.fieldKey === f.key);
      if (existing) {
        state[f.key] = {
          comment: existing.comment || '',
          isScored: true,
          score: existing.score,
        };
      } else {
        state[f.key] = {
          comment: '',
          isScored: false,
          score: '',
        };
      }
    });
    return state;
  });

  // Keep local state in sync when prop changes
  useEffect(() => {
    setReviewStatus(achievement.reviewStatus || 'PENDING');
    setReviewerComment(achievement.reviewerComment || '');
    const state: Record<string, { comment: string; isScored: boolean; score: number | '' }> = {};
    manualFields.forEach((f) => {
      const existing = achievement.manualScores?.find((s) => s.fieldKey === f.key);
      if (existing) {
        state[f.key] = {
          comment: existing.comment || '',
          isScored: true,
          score: existing.score,
        };
      } else {
        state[f.key] = {
          comment: '',
          isScored: false,
          score: '',
        };
      }
    });
    setManualScoresState(state);
  }, [achievement, manualFields]);

  // Check if any manual field with student answer is unscored
  const unscoredRequiredManualFields = useMemo(() => {
    return manualFields.filter((f) => {
      const val = attributes[f.key];
      const hasValue = val !== undefined && val !== null && String(val).trim() !== '';
      const scoreData = manualScoresState[f.key];
      return hasValue && (!scoreData || !scoreData.isScored || scoreData.score === '');
    });
  }, [manualFields, attributes, manualScoresState]);

  const handleSave = () => {
    const payloadManualScores: ManualFieldScoreInput[] = [];
    for (const [key, val] of Object.entries(manualScoresState)) {
      if (val.isScored && typeof val.score === 'number') {
        payloadManualScores.push({
          fieldKey: key,
          score: val.score,
          comment: val.comment?.trim() || undefined,
        });
      }
    }

    void onReview({
      comment: reviewerComment.trim() || undefined,
      manualScores: payloadManualScores.length > 0 ? payloadManualScores : undefined,
      status: reviewStatus,
    });
  };

  const handleScoreChange = (fieldKey: string, valStr: string, maxScore: number) => {
    if (valStr === '') {
      setManualScoresState((prev) => ({
        ...prev,
        [fieldKey]: {
          ...(prev[fieldKey] ?? { comment: '' }),
          isScored: false,
          score: '',
        },
      }));
      return;
    }

    const num = Number(valStr);
    if (!Number.isNaN(num) && num >= 0 && num <= maxScore) {
      setManualScoresState((prev) => ({
        ...prev,
        [fieldKey]: {
          ...(prev[fieldKey] ?? { comment: '' }),
          isScored: true,
          score: num,
        },
      }));
    }
  };

  const handleCommentChange = (fieldKey: string, comment: string) => {
    setManualScoresState((prev) => ({
      ...prev,
      [fieldKey]: {
        ...(prev[fieldKey] ?? { isScored: false, score: '' }),
        comment,
      },
    }));
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-3xs">
      {/* Achievement Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-blue-100 text-xs font-bold text-[#002b6b]">
            {index + 1}
          </span>
          <span className="font-semibold text-slate-900 text-sm">
            {snap.title ||
              achievement.achievementTypeName ||
              `Minh chứng #${index + 1} (${criterion.name})`}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            statusBadgeClasses[achievement.reviewStatus] || 'bg-slate-100 text-slate-700'
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              achievement.reviewStatus === 'APPROVED'
                ? 'bg-emerald-500'
                : achievement.reviewStatus === 'REJECTED'
                  ? 'bg-rose-500'
                  : 'bg-amber-500'
            }`}
          />
          {statusDisplayNames[achievement.reviewStatus] || achievement.reviewStatus}
        </span>
      </div>

      {/* Declared Fields Grid */}
      <div className="space-y-2">
        <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Thông tin sinh viên khai báo
        </span>

        {schema.length > 0 ? (
          <div className="grid gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs sm:grid-cols-2">
            {schema.map((field) => {
              const val = attributes[field.key];
              let displayVal = '—';
              if (val !== undefined && val !== null && String(val).trim() !== '') {
                if (typeof val === 'boolean') {
                  displayVal = val ? 'Có' : 'Không';
                } else if (field.type === 'date') {
                  displayVal = String(val).slice(0, 10);
                } else {
                  displayVal = String(val);
                }
              }

              return (
                <div key={field.key} className="space-y-0.5">
                  <span className="text-[11px] font-medium text-slate-500">
                    {field.label}
                    {field.required && <span className="text-rose-500 ml-0.5">*</span>}:
                  </span>
                  <p className="font-semibold text-slate-900">{displayVal}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs sm:grid-cols-2">
            {snap.issuer && (
              <div>
                <span className="text-[11px] text-slate-500">Đơn vị cấp:</span>
                <p className="font-semibold text-slate-900">{snap.issuer}</p>
              </div>
            )}
            {snap.issuedDate && (
              <div>
                <span className="text-[11px] text-slate-500">Ngày cấp:</span>
                <p className="font-semibold text-slate-900">{snap.issuedDate.slice(0, 10)}</p>
              </div>
            )}
            {attributes &&
              Object.entries(attributes).map(([k, v]) => (
                <div key={k}>
                  <span className="text-[11px] text-slate-500">{k}:</span>
                  <p className="font-semibold text-slate-900">{String(v)}</p>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Evidence Files */}
      <div className="space-y-2">
        <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Tệp minh chứng ({snap.files?.length || 0})
        </span>

        {!snap.files || snap.files.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Không có tệp minh chứng đính kèm.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {snap.files.map((file) => {
              const fileUrl = `/api/achievements/files/${file.fileId}`;
              return (
                <div
                  key={file.fileId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="size-4 shrink-0 text-[#002b6b]" />
                    <span className="truncate font-medium text-slate-800" title={file.originalName}>
                      {file.originalName}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {onPreviewFile && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewFile({
                            fileId: file.fileId,
                            originalName: file.originalName,
                            url: fileUrl,
                          })
                        }
                        className="grid size-7 place-items-center rounded border border-slate-200 bg-slate-50 text-[#002b6b] hover:bg-blue-50"
                        title="Xem tệp"
                      >
                        <Eye className="size-3.5" />
                      </button>
                    )}
                    <a
                      href={fileUrl}
                      download={file.originalName}
                      onClick={(e) => {
                        if (onDownloadFile) {
                          e.preventDefault();
                          onDownloadFile({
                            fileId: file.fileId,
                            originalName: file.originalName,
                            url: fileUrl,
                          });
                        }
                      }}
                      className="grid size-7 place-items-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      title="Tải về"
                    >
                      <Download className="size-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Scoring Section */}
      {manualFields.length > 0 && (
        <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#002b6b]">
            <Sparkles className="size-4 text-[#002b6b]" />
            <span>Chấm điểm tiêu chí thành phần (Chấm tay)</span>
          </div>

          <div className="space-y-3">
            {manualFields.map((f) => {
              const maxScore = f.scoring?.maxScore ?? 10;
              const guidance = f.scoring?.guidance;
              const val = attributes[f.key];
              const scoreData = manualScoresState[f.key] || {
                comment: '',
                isScored: false,
                score: '',
              };
              const isScored = scoreData.isScored && scoreData.score !== '';

              return (
                <div
                  key={f.key}
                  className="rounded-lg border border-indigo-100 bg-white p-3 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{f.label}</span>
                      <span className="text-slate-500 ml-1.5 font-medium">
                        (Thang điểm tối đa: {maxScore}đ)
                      </span>
                    </div>

                    {/* Distinction between "Chưa chấm" vs "0 điểm" */}
                    {isScored ? (
                      scoreData.score === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700">
                          0 / {maxScore} điểm
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                          <CheckCircle2 className="size-3 text-emerald-600" />
                          Đã chấm: {scoreData.score} / {maxScore}đ
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-bold text-amber-800">
                        <AlertCircle className="size-3 text-amber-600" />
                        Chưa chấm điểm
                      </span>
                    )}
                  </div>

                  <div className="rounded bg-slate-50 p-2 text-slate-700">
                    <span className="text-[11px] text-slate-500 block">Sinh viên đã khai báo:</span>
                    <span className="font-semibold">
                      {val !== undefined && val !== null && String(val).trim() !== ''
                        ? String(val)
                        : '(Không có dữ liệu)'}
                    </span>
                  </div>

                  {guidance && (
                    <div className="flex items-start gap-1.5 text-[11px] text-slate-600 bg-blue-50/60 p-2 rounded border border-blue-100">
                      <Info className="size-3.5 shrink-0 text-[#002b6b] mt-0.5" />
                      <span>
                        <strong>Hướng dẫn chấm:</strong> {guidance}
                      </span>
                    </div>
                  )}

                  {!isReadOnly && (
                    <div className="grid sm:grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Điểm đánh giá (0 - {maxScore}):
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={maxScore}
                          step={0.1}
                          placeholder={`0 - ${maxScore}`}
                          value={scoreData.score}
                          onChange={(e) => handleScoreChange(f.key, e.target.value, maxScore)}
                          className="h-8 w-full rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold focus:border-[#002b6b] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Ghi chú chấm điểm:
                        </label>
                        <input
                          type="text"
                          placeholder="Nhận xét / căn cứ chấm điểm..."
                          value={scoreData.comment}
                          onChange={(e) => handleCommentChange(f.key, e.target.value)}
                          className="h-8 w-full rounded border border-slate-300 bg-white px-2.5 text-xs focus:border-[#002b6b] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Appraisal Controls */}
      <div className="border-t border-slate-100 pt-3 space-y-2">
        <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Thẩm định minh chứng
        </span>

        {!isReadOnly ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
              >
                <option value="PENDING">Chờ duyệt</option>
                <option value="APPROVED">Duyệt đạt</option>
                <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung</option>
                <option value="REJECTED">Không đạt</option>
              </select>

              <Button
                type="button"
                size="sm"
                disabled={isReviewing}
                onClick={handleSave}
                className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white hover:bg-[#1a428a]"
              >
                {isReviewing ? (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Save className="mr-1.5 size-3.5" />
                )}
                Lưu thẩm định & điểm
              </Button>
            </div>

            {reviewStatus === 'APPROVED' && unscoredRequiredManualFields.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                <AlertCircle className="size-4 shrink-0 text-amber-600" />
                <span>
                  Lưu ý: Tiêu chí này có trường chấm tay chưa nhập điểm (
                  {unscoredRequiredManualFields.map((f) => f.label).join(', ')}). Vui lòng chấm điểm
                  để hoàn tất duyệt.
                </span>
              </div>
            )}

            {(reviewStatus === 'NEEDS_SUPPLEMENT' || reviewStatus === 'REJECTED') && (
              <input
                type="text"
                placeholder={
                  reviewStatus === 'NEEDS_SUPPLEMENT'
                    ? 'Ghi chú lý do / yêu cầu bổ sung minh chứng cho sinh viên...'
                    : 'Ghi chú lý do không đạt...'
                }
                value={reviewerComment}
                onChange={(e) => setReviewerComment(e.target.value)}
                className="h-9 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs outline-none focus:border-[#002b6b]"
              />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="text-slate-500">Trạng thái:</span>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                statusBadgeClasses[achievement.reviewStatus] || 'bg-slate-100 text-slate-700'
              }`}
            >
              {statusDisplayNames[achievement.reviewStatus] || achievement.reviewStatus}
            </span>
            {achievement.reviewerComment && (
              <span className="text-slate-600 font-normal italic">
                — {achievement.reviewerComment}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
