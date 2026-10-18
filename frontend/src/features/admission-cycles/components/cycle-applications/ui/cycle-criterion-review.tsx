'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Check, CircleHelp, LoaderCircle, X } from 'lucide-react';
import { useId, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  type CriterionSubmissionItem,
  reviewApplicationAchievement,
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
  studentName: string;
  criterionName: string;
  cycleId: string;
  canReview: boolean;
  submission: CriterionSubmissionItem | null;
  expectedSubmissionRevision?: number;
  expectedReviewRevision?: number;
}

export function CycleCriterionReview({
  applicationId,
  studentName,
  criterionName,
  cycleId,
  canReview,
  submission,
  expectedSubmissionRevision,
  expectedReviewRevision,
}: CycleCriterionReviewProps) {
  const queryClient = useQueryClient();
  const reasonId = useId();
  const [decision, setDecision] = useState<ReviewStatus | null>(null);
  const [reason, setReason] = useState('');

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
      }
    : isNeedsSupplement
      ? {
          title: 'Cần bổ sung (Nhấn để đổi kết quả)',
          ariaLabel: `Tiêu chí ${criterionName} của ${studentName}: Cần bổ sung`,
          colorClass:
            'text-amber-600 hover:bg-amber-50 focus-visible:ring-amber-500 data-[state=open]:bg-amber-100',
        }
      : isRejected
        ? {
            title: 'Không đạt (Nhấn để đổi kết quả)',
            ariaLabel: `Tiêu chí ${criterionName} của ${studentName}: Không đạt`,
            colorClass:
              'text-rose-600 hover:bg-rose-50 focus-visible:ring-rose-500 data-[state=open]:bg-rose-100',
          }
        : {
            title: 'Duyệt nhanh tiêu chí',
            ariaLabel: `Duyệt nhanh ${criterionName} của ${studentName}`,
            colorClass:
              'text-accent hover:bg-accent/5 focus-visible:ring-ring data-[state=open]:bg-surface-2',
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
            <BadgeCheck className="size-4" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="w-44">
          {reviewOptions.map(({ status, label, Icon, color }) => (
            <DropdownMenuItem
              key={status}
              disabled={review.isPending || submission.reviewStatus === status}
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
    </>
  );
}
