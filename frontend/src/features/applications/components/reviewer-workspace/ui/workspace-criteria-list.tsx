'use client';

import { FileCheck2, FileText } from 'lucide-react';

import { CriterionCard } from '@/features/applications/components/reviewer-workspace/ui/criterion-card';

interface WorkspaceCriteriaListProps {
  achievementTypes: any[];
  collapsedCards: Record<string, boolean>;
  detail: any;
  isReadOnly: boolean;
  isSavingSupplement: boolean;
  items: any[];
  localComments: Record<string, string>;
  localReviewStatuses: Record<string, string>;
  manualScores: Record<string, number>;
  onAutoToggle: (criterionCode: string, checked: boolean) => void;
  onCommentChange: (sourceAchievementId: string, value: string) => void;
  onManualScore: (criterionCode: string, value: number) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSaveSupplement: (matchedAch: any) => void;
  onStatusChange: (matchedAch: any, status: string) => void;
  onToggleCollapse: (criterionCode: string) => void;
}

// Danh sách thẻ tiêu chí + minh chứng của hồ sơ đang duyệt,
// tách từ applications-view.tsx (không đổi UI).
export function WorkspaceCriteriaList({
  achievementTypes,
  collapsedCards,
  detail,
  isReadOnly,
  isSavingSupplement,
  items,
  localComments,
  localReviewStatuses,
  manualScores,
  onAutoToggle,
  onCommentChange,
  onManualScore,
  onPreviewFile,
  onSaveSupplement,
  onStatusChange,
  onToggleCollapse,
}: WorkspaceCriteriaListProps) {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <FileCheck2 className="text-accent size-5" />
            Hệ thống tiêu chí & Minh chứng xét tuyển ({items.length || 0})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Xem chi tiết từng trường thông tin của thành tích, mở rộng/thu nhỏ và thẩm định tiêu
            chí.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
          <FileText className="mx-auto mb-2 size-10 text-slate-300" />
          <p className="text-sm font-medium">
            Không tìm thấy tiêu chí nào trong đợt xét tuyển này.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(
            ({
              criterion,
              matchedAch,
              autoScore,
              activeScore,
              isAuto,
              evidenceReviewStatus,
              details,
            }: any) => {
              const currentStatus =
                localReviewStatuses[matchedAch?.sourceAchievementId] ||
                matchedAch?.reviewStatus ||
                'PENDING';

              return (
                <CriterionCard
                  key={criterion.code}
                  achievementTypes={achievementTypes}
                  activeScore={activeScore}
                  autoScore={autoScore}
                  criterion={criterion}
                  currentStatus={currentStatus}
                  detail={detail}
                  details={details}
                  evidenceReviewStatus={evidenceReviewStatus}
                  isAuto={isAuto}
                  isCollapsed={Boolean(collapsedCards[criterion.code])}
                  isReadOnly={isReadOnly}
                  isSavingSupplement={isSavingSupplement}
                  localComment={localComments[matchedAch?.sourceAchievementId] ?? ''}
                  manualScore={manualScores[criterion.code] ?? 0}
                  matchedAch={matchedAch}
                  onAutoToggle={(checked) => onAutoToggle(criterion.code, checked)}
                  onCommentChange={(value) =>
                    matchedAch && onCommentChange(matchedAch.sourceAchievementId, value)
                  }
                  onManualScore={(value) => onManualScore(criterion.code, value)}
                  onPreviewFile={onPreviewFile}
                  onSaveSupplement={() => matchedAch && onSaveSupplement(matchedAch)}
                  onStatusChange={(status) => matchedAch && onStatusChange(matchedAch, status)}
                  onToggleCollapse={() => onToggleCollapse(criterion.code)}
                />
              );
            },
          )}
        </div>
      )}
    </div>
  );
}
