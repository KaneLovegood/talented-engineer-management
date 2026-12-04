'use client';

import { ChevronDown, ChevronUp, Eye, LoaderCircle, RotateCcw, ShieldCheck } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { CandidateStudentSummaryModal } from '@/features/final-results/components/candidate-student-summary-modal';
import { ProposalModalPortal } from '@/features/final-results/components/return-proposal-result-modal';
import { cn } from '@/lib/utils';

type RectorDecisionChoice = 'APPROVE' | 'REJECT' | null;

export interface RectorDecisionInput {
  action: 'APPROVE' | 'REJECT';
  decisionDate?: string;
  decisionNo?: string;
  notes?: string;
  signerName?: string;
}

export interface RectorDecisionModalProps {
  classId?: string | null;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: RectorDecisionInput) => void;
  programId?: string;
  proposalDetail?: CycleProposalDetail | null;
}

/**
 * Calm, neutral 2-step decision modal for School Leadership matching AcademicAffairsDecisionModal:
 * displays a compact proposal & candidate quick-preview (opening the student summary modal -> new
 * workspace tab), then asks the reviewer to explicitly pick an outcome before confirming.
 */
export function RectorDecisionModal({
  classId,
  isOpen,
  isPending,
  onClose,
  onSubmit,
  programId,
  proposalDetail,
}: RectorDecisionModalProps) {
  const [decision, setDecision] = useState<RectorDecisionChoice>(null);
  const [decisionNo, setDecisionNo] = useState('242/QĐ-ĐHCN');
  const [decisionDate, setDecisionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [signerName, setSignerName] = useState('TS. Phan Hồng Hải - Hiệu trưởng');
  const [approveNotes, setApproveNotes] = useState(
    'Đồng ý phê duyệt danh sách sinh viên trúng tuyển.',
  );
  const [rejectNotes, setRejectNotes] = useState('');
  const [showStudents, setShowStudents] = useState(false);
  const [inspectCandidate, setInspectCandidate] = useState<CycleProposalCandidate | null>(null);

  const decisionNoId = useId();
  const decisionDateId = useId();
  const signerNameId = useId();
  const notesId = useId();

  if (!isOpen) {
    return null;
  }

  const candidates = proposalDetail?.candidates ?? [];
  const cycle = proposalDetail?.cycle;
  const proposal = proposalDetail?.proposal;
  const stats = proposalDetail?.stats;
  const proposedCount = stats?.proposedCount || candidates.length;
  const quota = stats?.quota ?? cycle?.quota ?? null;
  const isOverQuota = Boolean(quota && proposedCount > quota);

  const handleClose = () => {
    if (isPending) {
      return;
    }
    setDecision(null);
    setShowStudents(false);
    setInspectCandidate(null);
    onClose();
  };

  const canConfirm =
    !isPending &&
    ((decision === 'APPROVE' && decisionNo.trim().length > 0) ||
      (decision === 'REJECT' && rejectNotes.trim().length > 0));

  const handleConfirm = () => {
    if (decision === 'APPROVE' && decisionNo.trim()) {
      onSubmit({
        action: 'APPROVE',
        decisionDate,
        decisionNo: decisionNo.trim(),
        notes: approveNotes.trim(),
        signerName: signerName.trim(),
      });
    } else if (decision === 'REJECT' && rejectNotes.trim()) {
      onSubmit({
        action: 'REJECT',
        notes: rejectNotes.trim(),
      });
    }
  };

  return (
    <>
      <ProposalModalPortal
        isOpen={isOpen}
        disabled={isPending || Boolean(inspectCandidate)}
        maxWidthClassName="max-w-[560px]"
        onClose={handleClose}
      >
        <section className="rounded-2xl bg-white p-5 text-left shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-7 dark:bg-[#1e1f20] dark:ring-neutral-800">
          {/* Tiêu đề */}
          <div>
            <h3 className="text-fg text-base leading-snug font-bold tracking-tight sm:text-xl">
              Ra quyết định phê duyệt danh sách
            </h3>
            {cycle ? (
              <p className="text-fg-muted mt-1 text-xs sm:text-sm">
                {cycle.name}
                {cycle.academicYear ? ` · ${cycle.academicYear}` : ''}
              </p>
            ) : null}
          </div>

          {/* Tóm tắt gọn (1 khối trung tính duy nhất) */}
          {proposalDetail ? (
            <div className="bg-drive-card/80 mt-4 rounded-2xl px-4 py-3 dark:bg-neutral-800/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                  <span className="text-fg-muted">Số lượng trình duyệt:</span>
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

              {proposal?.academicAffairsNotes?.trim() ? (
                <p className="text-fg-muted mt-2 border-t border-slate-200/70 pt-2 text-xs leading-relaxed dark:border-neutral-700/70">
                  <span className="text-fg font-semibold">Ý kiến Phòng Đào tạo: </span>
                  {proposal.academicAffairsNotes}
                </p>
              ) : null}

              {proposal?.proposalNotes?.trim() ? (
                <p className="text-fg-muted mt-1.5 text-xs leading-relaxed">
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
          ) : null}

          {/* Chọn hướng xử lý (chưa chọn mặc định, tông trung tính gọn nhẹ) */}
          <div className="mt-4">
            <div className="text-fg mb-2 text-xs font-semibold">Chọn hướng xử lý</div>
            <div
              role="radiogroup"
              aria-label="Hướng xử lý của Ban Giám hiệu"
              className="space-y-2"
            >
              <button
                type="button"
                role="radio"
                aria-checked={decision === 'APPROVE'}
                disabled={isPending}
                onClick={() => setDecision('APPROVE')}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/35',
                  decision === 'APPROVE'
                    ? 'border-emerald-600 bg-emerald-50/55 dark:border-emerald-500 dark:bg-emerald-950/35'
                    : 'border-line hover:bg-surface-2/70 bg-white dark:border-neutral-700/80 dark:bg-neutral-900/60 dark:hover:bg-neutral-800/70',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2',
                    decision === 'APPROVE'
                      ? 'border-emerald-600 bg-emerald-600'
                      : 'border-slate-300 dark:border-neutral-600',
                  )}
                >
                  {decision === 'APPROVE' ? (
                    <span className="size-1.5 rounded-full bg-white" />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-fg text-sm font-semibold">
                    Phê duyệt danh sách trúng tuyển
                  </div>
                  <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                    Ký quyết định phê duyệt chính thức để Phòng Đào tạo trả kết quả về đơn vị.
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
                  <div className="text-fg text-sm font-semibold">Trả về yêu cầu điều chỉnh</div>
                  <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                    Yêu cầu rà soát lại danh sách để Phòng Đào tạo chuyển về đơn vị cập nhật.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Form thông tin quyết định mở theo lựa chọn */}
          {decision === 'APPROVE' ? (
            <div className="bg-drive-card/75 mt-4 space-y-3 rounded-2xl p-4 dark:bg-neutral-800/60">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={decisionNoId}
                    className="text-fg mb-1.5 block text-xs font-semibold"
                  >
                    Số quyết định <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id={decisionNoId}
                    type="text"
                    value={decisionNo}
                    onChange={(e) => setDecisionNo(e.target.value)}
                    placeholder="VD: 242/QĐ-ĐHCN"
                    className="border-line text-fg w-full rounded-xl border bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-600 dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
                <div>
                  <label
                    htmlFor={decisionDateId}
                    className="text-fg mb-1.5 block text-xs font-semibold"
                  >
                    Ngày ký
                  </label>
                  <input
                    id={decisionDateId}
                    type="date"
                    value={decisionDate}
                    onChange={(e) => setDecisionDate(e.target.value)}
                    className="border-line text-fg w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 dark:border-neutral-700 dark:bg-neutral-800"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={signerNameId}
                  className="text-fg mb-1.5 block text-xs font-semibold"
                >
                  Người ký quyết định
                </label>
                <input
                  id={signerNameId}
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="TS. Phan Hồng Hải - Hiệu trưởng"
                  className="border-line text-fg w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>

              <div>
                <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
                  Ghi chú <span className="text-fg-subtle font-normal">(không bắt buộc)</span>
                </label>
                <textarea
                  id={notesId}
                  value={approveNotes}
                  onChange={(e) => setApproveNotes(e.target.value)}
                  rows={2}
                  placeholder="Nhập ghi chú phê duyệt"
                  className="border-line text-fg w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 dark:border-neutral-700 dark:bg-neutral-800"
                />
              </div>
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
                placeholder="Nêu rõ nội dung đơn vị cần rà soát, chỉnh sửa"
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
              variant={decision ? undefined : 'drive-primary'}
              shape="pill"
              onClick={handleConfirm}
              disabled={!canConfirm}
              className={cn(
                'h-10 w-full px-6 text-sm font-semibold shadow-xs sm:w-auto',
                decision === 'APPROVE' && 'bg-emerald-700 text-white hover:bg-emerald-800',
                decision === 'REJECT' && 'bg-rose-600 text-white hover:bg-rose-700',
              )}
            >
              {isPending ? (
                <LoaderCircle className="mr-1.5 size-4 animate-spin" aria-hidden="true" />
              ) : decision === 'REJECT' ? (
                <RotateCcw className="mr-1.5 size-4" aria-hidden="true" />
              ) : (
                <ShieldCheck className="mr-1.5 size-4" aria-hidden="true" />
              )}
              <span>
                {isPending
                  ? 'Đang xử lý...'
                  : decision === 'APPROVE'
                    ? 'Phê duyệt danh sách'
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
        cycleId={cycle?.id}
        onClose={() => setInspectCandidate(null)}
        onOpenedDetail={handleClose}
        programId={programId || cycle?.programId}
      />
    </>
  );
}
