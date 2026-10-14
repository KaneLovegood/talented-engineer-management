'use client';

import { achievementResubmitBadge } from '@/features/achievements/lib/student-application-state';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';

/**
 * Kết quả bản đã nộp (tách khỏi bản nháp đang sửa): hiển thị trạng thái/nhận
 * xét cho mọi kết quả và cho chọn "Nộp lại để duyệt" với thành tích đã có kết
 * quả, kể cả không sửa nội dung. Sửa nội dung/minh chứng tự được server đánh
 * dấu ảnh hưởng bằng fingerprint.
 */
export function SubmittedReviewPanel({
  application,
  onToggleExplicit,
  selectedExplicitIds,
}: {
  application: StudentApplication;
  onToggleExplicit: (id: string) => void;
  selectedExplicitIds: string[];
}) {
  const lines = (application.selections ?? []).flatMap((selection) =>
    ((selection.items ?? []) as Array<Record<string, unknown>>).map((item) => ({
      criterionCode: selection.criterionCode,
      criterionName: selection.criterionName ?? selection.criterionCode,
      id: String(item.id ?? item.sourceAchievementId ?? ''),
      isResubmitted: item.isResubmitted === true,
      reviewStatus: String(item.reviewStatus ?? 'PENDING'),
      reviewerComment:
        typeof item.reviewerComment === 'string' ? (item.reviewerComment as string) : null,
      sourceAchievementId: String(item.sourceAchievementId ?? ''),
      title: (() => {
        const snapshot = item.snapshot as Record<string, unknown> | undefined;
        return typeof snapshot?.title === 'string' ? (snapshot.title as string) : undefined;
      })(),
    })),
  );
  if (lines.length === 0) {
    return null;
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <h4 className="text-xs font-bold text-slate-900">Kết quả bản đã nộp</h4>
      <p className="mt-0.5 text-[11px] text-slate-500">
        Bản nháp đang sửa hiển thị ở các bước trên. Kết quả dưới đây chỉ thay đổi sau khi nộp lại
        thành công — nhấn Hủy sẽ không mất kết quả.
      </p>
      {application.decisionReason && (
        <p className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
          <strong>Nhận xét chung:</strong> {application.decisionReason}
        </p>
      )}
      <ul className="mt-2 space-y-1.5">
        {lines.map((line) => {
          const badge = achievementResubmitBadge({
            isResubmitted: line.isResubmitted,
            reviewStatus: line.reviewStatus,
          });
          const decided =
            line.reviewStatus === 'REJECTED' || line.reviewStatus === 'NEEDS_SUPPLEMENT';
          const checked = selectedExplicitIds.includes(line.id);
          return (
            <li
              key={`${line.criterionCode}::${line.sourceAchievementId}`}
              className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <span className="font-semibold text-slate-800">
                  {line.title ?? line.sourceAchievementId}
                </span>
                <span className="ml-1.5 text-slate-500">({line.criterionName})</span>
                <span className="ml-1.5 font-medium text-slate-600">
                  · {criterionReviewStatusLabel(line.reviewStatus)}
                </span>
                {badge && (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {badge}
                  </span>
                )}
                {line.reviewerComment && (
                  <p className="mt-1 text-slate-600">
                    <strong>Nhận xét:</strong> {line.reviewerComment}
                  </p>
                )}
              </div>
              {decided && (
                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 font-medium text-blue-800">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleExplicit(line.id)}
                    className="size-4 cursor-pointer accent-blue-700"
                  />
                  Nộp lại để duyệt
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
