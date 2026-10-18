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

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          disabled={review.isPending}
          title="Duyệt nhanh tiêu chí"
          aria-label={`Duyệt nhanh ${criterionName} của ${studentName}`}
          className="text-accent hover:bg-accent/5 focus-visible:ring-ring data-[state=open]:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors focus-visible:ring-2 disabled:cursor-wait disabled:opacity-50"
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
              disabled={
                review.isPending || (status === 'APPROVED' && submission.reviewStatus === status)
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
