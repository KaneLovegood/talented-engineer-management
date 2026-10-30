'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, CircleHelp, LoaderCircle, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  type CriterionSubmissionItem,
  reviewApplicationAchievement,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { notification } from '@/lib/notification';

type ReviewStatus = 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'REJECTED';
const reviewOptions = [
  { status: 'APPROVED', label: 'Đạt', Icon: Check, color: 'text-ok' },
  { status: 'NEEDS_SUPPLEMENT', label: 'Cần bổ sung', Icon: CircleHelp, color: 'text-warn' },
  { status: 'REJECTED', label: 'Không đạt', Icon: X, color: 'text-danger' },
] as const;

interface CycleCriterionReviewProps {
  applicationId: string;
  canReview: boolean;
  criterionCode?: string;
  criterionName: string;
  cycleId: string;
  expectedReviewRevision?: number;
  expectedSubmissionRevision?: number;
  maxScore?: number;
  studentName: string;
  submission: CriterionSubmissionItem | null;
}

export function CycleCriterionReview({
  applicationId,
  canReview,
  criterionCode,
  criterionName,
  cycleId,
  expectedReviewRevision,
  expectedSubmissionRevision,
  maxScore = 10,
  studentName,
  submission,
}: CycleCriterionReviewProps) {
  const queryClient = useQueryClient();
  const reasonId = useId();
  const [decision, setDecision] = useState<ReviewStatus | null>(null);
  const [reason, setReason] = useState('');
  const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);
  const [scoreInput, setScoreInput] = useState<number>(0);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      }),
      queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] }),
      queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      }),
    ]);

  const review = useMutation({
    mutationFn: async ({ status, comment }: { status: ReviewStatus; comment?: string }) => {
      if (!canReview || !submission?.hasSubmission || !submission.achievementId) {
        throw new Error('Không thể duyệt tiêu chí chưa có dữ liệu.');
      }
      return reviewApplicationAchievement(
        applicationId,
        submission.achievementId,
        status,
        comment,
        {
          expectedSubmissionRevision,
          expectedReviewRevision,
        },
      );
    },
    onSuccess: async () => {
      setDecision(null);
      notification.success('Đã lưu kết quả duyệt tiêu chí.');
      await refresh();
    },
    onError: async () => {
      notification.error('Không thể lưu kết quả. Vui lòng kiểm tra dữ liệu mới nhất và thử lại.');
      setDecision(null);
      await refresh();
    },
  });

  const updateScore = useMutation({
    mutationFn: async ({ score, isAutoScored }: { score?: number; isAutoScored: boolean }) => {
      const code = criterionCode || (submission as any)?.criterionCode;
      if (!code) {
        throw new Error('Thiếu mã tiêu chí.');
      }
      return updateSingleCriterionScore(applicationId, code, {
        score,
        isAutoScored,
      });
    },
    onSuccess: async (_, variables) => {
      if (variables.isAutoScored) {
        notification.success('Đã khôi phục điểm tự động của hệ thống.');
      } else {
        notification.success('Đã lưu điểm tự chấm thành công.');
        if (submission?.reviewStatus !== 'APPROVED' && submission?.achievementId) {
          try {
            await reviewApplicationAchievement(
              applicationId,
              submission.achievementId,
              'APPROVED',
              undefined,
              {
                expectedSubmissionRevision,
                expectedReviewRevision,
              },
            );
          } catch {
            // bỏ qua lỗi nếu review đã xong
          }
        }
      }
      setIsScoreModalOpen(false);
      await refresh();
    },
    onError: () => {
      notification.error('Không thể cập nhật điểm. Vui lòng thử lại.');
    },
  });

  if (!canReview || !submission?.hasSubmission || !submission.achievementId) {
    return null;
  }

  const currentStatus = submission.reviewStatus;
  const isApproved = currentStatus === 'APPROVED';
  const isNeedsSupplement = currentStatus === 'NEEDS_SUPPLEMENT';
  const isRejected = currentStatus === 'REJECTED';

  const triggerConfig = isApproved
    ? {
        title: 'Đã duyệt: Đạt (Nhấn để đổi kết quả)',
        ariaLabel: `Tiêu chí ${criterionName} của ${studentName}: Đã duyệt Đạt`,
        colorClass:
          'text-emerald-600 hover:bg-emerald-50 focus-visible:ring-emerald-500 data-[state=open]:bg-emerald-100',
        Icon: Check,
      }
    : isNeedsSupplement
      ? {
          title: 'Cần bổ sung (Nhấn để đổi kết quả)',
          ariaLabel: `Tiêu chí ${criterionName} của ${studentName}: Cần bổ sung`,
          colorClass:
            'text-amber-600 hover:bg-amber-50 focus-visible:ring-amber-500 data-[state=open]:bg-amber-100',
          Icon: CircleHelp,
        }
      : isRejected
        ? {
            title: 'Không đạt (Nhấn để đổi kết quả)',
            ariaLabel: `Tiêu chí ${criterionName} của ${studentName}: Không đạt`,
            colorClass:
              'text-rose-600 hover:bg-rose-50 focus-visible:ring-rose-500 data-[state=open]:bg-rose-100',
            Icon: X,
          }
        : {
            title: 'Duyệt nhanh tiêu chí',
            ariaLabel: `Duyệt nhanh ${criterionName} của ${studentName}`,
            colorClass:
              'hover:text-accent data-[popup-open]:text-accent data-[state=open]:text-accent text-slate-400 hover:bg-slate-100 focus-visible:ring-ring data-[popup-open]:bg-slate-100 data-[state=open]:bg-slate-100',
            Icon: CheckCheck,
          };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          disabled={review.isPending}
          title={triggerConfig.title}
          aria-label={triggerConfig.ariaLabel}
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors focus-visible:ring-2 disabled:cursor-wait disabled:opacity-50 ${triggerConfig.colorClass}`}
        >
          {review.isPending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <triggerConfig.Icon className="size-4" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="w-56">
          <DropdownMenuItem
            disabled={review.isPending || updateScore.isPending}
            onClick={() => {
              const current =
                typeof (submission as any)?.activeScore === 'number'
                  ? (submission as any).activeScore
                  : typeof (submission as any)?.autoScore === 'number'
                    ? (submission as any).autoScore
                    : 0;
              setScoreInput(current);
              setIsScoreModalOpen(true);
            }}
          >
            <SlidersHorizontal className="text-accent size-4" />
            <span>Tự chấm điểm...</span>
            {(submission as any)?.isAutoScored === false && (
              <span className="ml-auto text-[10px] font-semibold text-amber-600">(Đã sửa)</span>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {reviewOptions.map(({ status, label, Icon, color }) => (
            <DropdownMenuItem
              key={status}
              disabled={
                review.isPending || updateScore.isPending || submission.reviewStatus === status
              }
              onClick={() => {
                if (status === 'APPROVED') {
                  review.mutate({ status });
                } else {
                  setReason(submission.reviewerComment || '');
                  setDecision(status);
                }
              }}
            >
              <Icon aria-hidden="true" className={`size-4 ${color}`} />
              <span>{label}</span>
              {submission.reviewStatus === status && (
                <span className="ml-auto text-[10px] font-medium text-slate-400">(Đã duyệt)</span>
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmationModal
        isOpen={decision !== null}
        title={reviewOptions.find((option) => option.status === decision)?.label || ''}
        description={`${studentName} · ${criterionName}`}
        variant="warning"
        confirmText="Lưu kết quả"
        isLoading={review.isPending}
        confirmDisabled={!reason.trim()}
        onClose={() => {
          if (!review.isPending) {
            setDecision(null);
          }
        }}
        onConfirm={() => {
          if (decision && reason.trim()) {
            review.mutate({ status: decision, comment: reason.trim() });
          }
        }}
      >
        <label htmlFor={reasonId} className="text-fg mb-2 block text-sm font-semibold">
          Lý do (bắt buộc)
        </label>
        <textarea
          id={reasonId}
          autoFocus
          required
          value={reason}
          disabled={review.isPending}
          onChange={(event) => setReason(event.target.value)}
          rows={4}
          className="border-line bg-surface text-fg focus-visible:ring-ring w-full rounded-lg border p-3 text-sm focus-visible:ring-2"
        />
      </ConfirmationModal>

      <ConfirmationModal
        isOpen={isScoreModalOpen}
        title={`Tự chấm điểm: ${criterionName}`}
        description={`${studentName}`}
        variant="info"
        confirmText="Lưu điểm tự chấm"
        isLoading={updateScore.isPending}
        onClose={() => {
          if (!updateScore.isPending) {
            setIsScoreModalOpen(false);
          }
        }}
        onConfirm={() => {
          updateScore.mutate({ score: scoreInput, isAutoScored: false });
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="text-fg mb-1.5 block text-xs font-semibold">
              Điểm tự chấm cho tiêu chí (0 - {maxScore}đ):
            </label>
            <div className="relative">
              <input
                type="number"
                min={0}
                max={maxScore}
                step={0.1}
                value={scoreInput}
                disabled={updateScore.isPending}
                onChange={(e) =>
                  setScoreInput(Math.min(maxScore, Math.max(0, Number(e.target.value) || 0)))
                }
                className="border-line bg-surface text-fg focus-visible:ring-ring h-10 w-full rounded-lg border pr-14 pl-3 font-mono text-base font-bold focus-visible:ring-2"
              />
              <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-xs font-bold text-slate-400">
                / {maxScore}đ
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Điểm hệ thống tự tính:{' '}
              <strong className="text-slate-800">
                {(Number((submission as any)?.autoScore) || 0).toFixed(2)}đ
              </strong>
            </span>
            {(submission as any)?.isAutoScored === false && (
              <button
                type="button"
                disabled={updateScore.isPending}
                onClick={() => {
                  updateScore.mutate({
                    score: (submission as any)?.autoScore ?? 0,
                    isAutoScored: true,
                  });
                }}
                className="text-accent cursor-pointer text-xs font-semibold hover:underline"
              >
                Khôi phục tự động
              </button>
            )}
          </div>
        </div>
      </ConfirmationModal>
    </>
  );
}
