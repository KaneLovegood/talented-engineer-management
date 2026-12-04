'use client';

import { ChevronDown, ChevronUp, Eye, FileCheck, LoaderCircle, RotateCcw } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { CandidateStudentSummaryModal } from '@/features/final-results/components/candidate-student-summary-modal';
import { ProposalModalPortal } from '@/features/final-results/components/return-proposal-result-modal';
import { cn } from '@/lib/utils';

type ReviewDecision = 'FORWARD' | 'REJECT' | null;

export interface AcademicAffairsDecisionModalProps {
  classId?: string | null;
  forwardPending: boolean;
  isOpen: boolean;
  onClose: () => void;
  onForward: (notes: string) => void;
  onReject: (notes: string) => void;
  programId?: string;
  proposalDetail?: CycleProposalDetail | null;
  rejectPending: boolean;
}

/**
 * Calm, neutral 2-step decision modal for Academic Affairs:
 * lets the reviewer verify the proposal summary & students, explicitly choose an outcome,
 * and confirm with a clear next action.
 */
export function AcademicAffairsDecisionModal({
  classId,
  forwardPending,
  isOpen,
  onClose,
  onForward,
  onReject,
  programId,
  proposalDetail,
  rejectPending,
}: AcademicAffairsDecisionModalProps) {
  const [decision, setDecision] = useState<ReviewDecision>(null);
  const [forwardNotes, setForwardNotes] = useState('');
  const [rejectNotes, setRejectNotes] = useState('');
  const [showStudents, setShowStudents] = useState(false);
  const [inspectCandidate, setInspectCandidate] = useState<CycleProposalCandidate | null>(null);
  const notesId = useId();

  if (!isOpen || !proposalDetail) {
    return null;
  }

  const { candidates, cycle, proposal, stats } = proposalDetail;
  const proposedCount = stats.proposedCount || candidates.length;
  const quota = stats.quota ?? cycle.quota;
  const isOverQuota = Boolean(quota && proposedCount > quota);
  const isPending = forwardPending || rejectPending;

  const handleClose = () => {
    if (isPending) {
      return;
    }
    setDecision(null);
    setShowStudents(false);
    onClose();
  };

  const handleConfirm = () => {
    if (decision === 'FORWARD') {
      onForward(forwardNotes);
    } else if (decision === 'REJECT' && rejectNotes.trim()) {
      onReject(rejectNotes.trim());
    }
  };

  const canConfirm =
    !isPending &&
    (decision === 'FORWARD' || (decision === 'REJECT' && rejectNotes.trim().length > 0));

  return (
    <>
      <ProposalModalPortal
        isOpen={isOpen}
        disabled={isPending || Boolean(inspectCandidate)}
        maxWidthClassName="max-w-[540px]"
        onClose={handleClose}
      >
        <section className="rounded-2xl bg-white p-5 text-left shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-7 dark:bg-[#1e1f20] dark:ring-neutral-800">
          {/* Tiêu đề */}
          <div>
            <h3 className="text-fg text-base leading-snug font-bold tracking-tight sm:text-xl">
              Ra quyết định duyệt danh sách
            </h3>
            <p className="text-fg-muted mt-1 text-xs sm:text-sm">
              {cycle.name}
              {cycle.academicYear ? ` · ${cycle.academicYear}` : ''}
            </p>
          </div>

          {/* Tóm tắt gọn (1 khối trung tính duy nhất) */}
          <div className="bg-drive-card/80 mt-4 rounded-2xl px-4 py-3 dark:bg-neutral-800/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <span className="text-fg-muted">Số lượng đề xuất:</span>
                <strong className="text-fg font-bold tabular-nums">
                  {proposedCount}
                  {quota ? ` / ${quota}` : ''} sinh viên
                </strong>
                {isOverQuota ? (
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800 dark:bg-rose-950/70 dark:text-rose-200">
                    Vượt chỉ tiêu
                  </span>
                ) : null}
              </div>

              {candidates.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowStudents((prev) => !prev)}
                  className="text-accent inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline"
                >
                  <span>{showStudents ? 'Ẩn danh sách' : 'Xem nhanh'}</span>
                  {showStudents ? (
                    <ChevronUp className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  )}
                </button>
              ) : null}
            </div>

            {proposal.proposalNotes?.trim() ? (
              <p className="text-fg-muted mt-2 border-t border-slate-200/70 pt-2 text-xs leading-relaxed dark:border-neutral-700/70">
                <span className="text-fg font-semibold">Ghi chú đơn vị: </span>
                {proposal.proposalNotes}
              </p>
            ) : null}

            {showStudents && candidates.length > 0 ? (
              <div className="mt-2.5 max-h-44 divide-y divide-slate-200/70 overflow-y-auto rounded-xl bg-white dark:divide-neutral-800 dark:bg-neutral-900">
                {candidates.map((candidate, index) => (
                  <div
                    key={candidate.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-fg-subtle mr-2 font-mono">{index + 1}.</span>
                      <span className="text-fg font-semibold">{candidate.name}</span>
                      <span className="text-fg-muted ml-1.5 font-mono text-[11px]">
                        ({candidate.studentCode})
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-fg font-semibold tabular-nums">
                        {candidate.totalScore} đ
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectCandidate(candidate)}
                        className="text-accent hover:bg-accent-soft/60 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
                        title="Xem thông tin khái quát sinh viên"
                        aria-label={`Xem hồ sơ ${candidate.name}`}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Chọn hướng xử lý (chưa chọn mặc định, tông trung tính gọn nhẹ) */}
          <div className="mt-4">
            <div className="text-fg mb-2 text-xs font-semibold">Chọn hướng xử lý</div>
            <div
              role="radiogroup"
              aria-label="Hướng xử lý của Phòng Đào tạo"
              className="space-y-2"
            >
              <button
                type="button"
                role="radio"
                aria-checked={decision === 'FORWARD'}
                disabled={isPending}
                onClick={() => setDecision('FORWARD')}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/35',
                  decision === 'FORWARD'
                    ? 'border-drive-blue bg-drive-blue-container/25 dark:border-blue-500 dark:bg-blue-950/35'
                    : 'border-line hover:bg-surface-2/70 bg-white dark:border-neutral-700/80 dark:bg-neutral-900/60 dark:hover:bg-neutral-800/70',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2',
                    decision === 'FORWARD'
                      ? 'border-drive-blue bg-drive-blue'
                      : 'border-slate-300 dark:border-neutral-600',
                  )}
                >
                  {decision === 'FORWARD' ? (
                    <span className="size-1.5 rounded-full bg-white" />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-fg text-sm font-semibold">Trình Ban Giám hiệu phê duyệt</div>
                  <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                    Xác nhận danh sách đạt yêu cầu và chuyển Ban Giám hiệu ký quyết định.
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={decision === 'REJECT'}
                disabled={isPending}
                onClick={() => setDecision('REJECT')}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-rose-500/35',
                  decision === 'REJECT'
                    ? 'border-rose-500 bg-rose-50/50 dark:border-rose-600 dark:bg-rose-950/30'
                    : 'border-line hover:bg-surface-2/70 bg-white dark:border-neutral-700/80 dark:bg-neutral-900/60 dark:hover:bg-neutral-800/70',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2',
                    decision === 'REJECT'
                      ? 'border-rose-600 bg-rose-600'
                      : 'border-slate-300 dark:border-neutral-600',
                  )}
                >
                  {decision === 'REJECT' ? (
                    <span className="size-1.5 rounded-full bg-white" />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-fg text-sm font-semibold">Trả về đơn vị điều chỉnh</div>
                  <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                    Gửi yêu cầu rà soát để khoa/ngành cập nhật lại danh sách và gửi lại.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Ô ghi chú mở theo lựa chọn */}
          {decision === 'FORWARD' ? (
            <div className="mt-4">
              <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
                Ý kiến gửi Ban Giám hiệu{' '}
                <span className="text-fg-subtle font-normal">(không bắt buộc)</span>
              </label>
              <textarea
                id={notesId}
                value={forwardNotes}
                onChange={(e) => setForwardNotes(e.target.value)}
                rows={2}
                placeholder="Nhập nhận xét hoặc xác nhận kiểm tra"
                className="border-line/90 text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/15 w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800/80"
              />
            </div>
          ) : null}

          {decision === 'REJECT' ? (
            <div className="mt-4">
              <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
                Lý do yêu cầu điều chỉnh <span className="text-rose-600">*</span>
              </label>
              <textarea
                id={notesId}
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                rows={3}
                placeholder="Nêu rõ nội dung đơn vị cần chỉnh sửa"
                className="border-line/90 text-fg placeholder:text-fg-subtle w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 dark:border-neutral-700 dark:bg-neutral-800/80"
              />
            </div>
          ) : null}

          {/* Nút hành động */}
          <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-2.5">
            <Button
              type="button"
              variant="ghost"
              shape="pill"
              onClick={handleClose}
              disabled={isPending}
              className="h-10 w-full px-5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:w-auto dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
            >
              Hủy
            </Button>

            <Button
              type="button"
              variant={decision === 'REJECT' ? undefined : 'drive-primary'}
              shape="pill"
              onClick={handleConfirm}
              disabled={!canConfirm}
              className={cn(
                'h-10 w-full px-6 text-sm font-semibold shadow-xs sm:w-auto',
                decision === 'REJECT' && 'bg-rose-600 text-white hover:bg-rose-700',
              )}
            >
              {isPending ? (
                <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
              ) : decision === 'REJECT' ? (
                <RotateCcw className="mr-1.5 size-4" aria-hidden="true" />
              ) : (
                <FileCheck className="mr-1.5 size-4" aria-hidden="true" />
              )}
              <span>
                {isPending
                  ? 'Đang xử lý...'
                  : decision === 'FORWARD'
                    ? 'Trình Ban Giám hiệu'
                    : decision === 'REJECT'
                      ? 'Trả về điều chỉnh'
                      : 'Xác nhận'}
              </span>
            </Button>
          </div>
        </section>
      </ProposalModalPortal>

      <CandidateStudentSummaryModal
        candidate={inspectCandidate}
        classId={classId}
        cycleId={cycle.id}
        onClose={() => setInspectCandidate(null)}
        onOpenedDetail={handleClose}
        programId={programId || cycle.programId}
      />
    </>
  );
}
