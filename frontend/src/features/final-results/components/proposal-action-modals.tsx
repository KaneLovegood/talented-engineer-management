'use client';

import { FileCheck, Send, ShieldAlert } from 'lucide-react';
import React, { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ProposalModalPortal } from '@/features/final-results/components/return-proposal-result-modal';

const MODAL_SURFACE_CLASS =
  'rounded-2xl bg-white p-5 text-left shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-7 dark:bg-[#1e1f20] dark:ring-neutral-800';
const CANCEL_BTN_CLASS =
  'h-10 w-full px-5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:w-auto dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white';
const TEXTAREA_CLASS =
  'border-line/90 text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/15 w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800/80';

interface SubmitProposalModalProps {
  candidateCount: number;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function SubmitProposalModal({
  isOpen,
  isPending,
  candidateCount,
  onClose,
  onSubmit,
}: SubmitProposalModalProps) {
  const [notes, setNotes] = useState('');
  const notesId = useId();

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <section className={MODAL_SURFACE_CLASS}>
        <div className="flex items-start gap-3 sm:items-center sm:gap-3.5">
          <span className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-xl sm:size-10 sm:rounded-2xl dark:bg-blue-950/60 dark:text-blue-300">
            <Send className="size-4.5 sm:size-5" aria-hidden="true" />
          </span>
          <h3 className="text-fg min-w-0 flex-1 pt-1 text-base leading-snug font-bold tracking-tight sm:pt-0 sm:text-xl">
            Gửi danh sách lên Phòng Đào tạo
          </h3>
        </div>

        <div className="mt-3.5 space-y-3.5 sm:mt-4">
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-neutral-300">
            Chuyển danh sách sinh viên đến Phòng Đào tạo kiểm tra và trình Ban Giám hiệu phê duyệt.
          </p>

          <div className="bg-drive-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 dark:bg-neutral-800/70">
            <span className="text-xs font-medium text-slate-600 sm:text-sm dark:text-neutral-300">
              Số lượng sinh viên
            </span>
            <strong className="text-fg text-sm font-bold tabular-nums sm:text-base">
              {candidateCount} sinh viên
            </strong>
          </div>

          <div>
            <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
              Ghi chú <span className="text-fg-subtle font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              id={notesId}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ghi chú cho Phòng Đào tạo"
              rows={3}
              className={TEXTAREA_CLASS}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            onClick={onClose}
            disabled={isPending}
            className={CANCEL_BTN_CLASS}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="h-10 w-full px-6 text-sm font-semibold shadow-xs sm:w-auto"
          >
            {isPending ? 'Đang gửi...' : 'Gửi Phòng Đào tạo'}
          </Button>
        </div>
      </section>
    </ProposalModalPortal>
  );
}

interface ForwardProposalModalProps {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function ForwardProposalModal({
  isOpen,
  isPending,
  onClose,
  onSubmit,
}: ForwardProposalModalProps) {
  const [notes, setNotes] = useState(
    'Phòng Đào tạo đã kiểm tra danh sách, các tiêu chí và chỉ tiêu đúng quy định.',
  );
  const notesId = useId();

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <section className={MODAL_SURFACE_CLASS}>
        <div className="flex items-start gap-3 sm:items-center sm:gap-3.5">
          <span className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-xl sm:size-10 sm:rounded-2xl dark:bg-blue-950/60 dark:text-blue-300">
            <FileCheck className="size-4.5 sm:size-5" aria-hidden="true" />
          </span>
          <h3 className="text-fg min-w-0 flex-1 pt-1 text-base leading-snug font-bold tracking-tight sm:pt-0 sm:text-xl">
            Trình Ban Giám hiệu phê duyệt
          </h3>
        </div>

        <div className="mt-3.5 space-y-3.5 sm:mt-4">
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-neutral-300">
            Xác nhận danh sách đạt tiêu chí, chỉ tiêu và chuyển Ban Giám hiệu quyết định.
          </p>

          <div>
            <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
              Ý kiến của Phòng Đào tạo{' '}
              <span className="text-fg-subtle font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              id={notesId}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ý kiến trình Ban Giám hiệu"
              rows={3}
              className={TEXTAREA_CLASS}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            onClick={onClose}
            disabled={isPending}
            className={CANCEL_BTN_CLASS}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="h-10 w-full px-6 text-sm font-semibold shadow-xs sm:w-auto"
          >
            {isPending ? 'Đang trình...' : 'Trình Ban Giám hiệu'}
          </Button>
        </div>
      </section>
    </ProposalModalPortal>
  );
}

export {
  type RectorDecisionInput,
  RectorDecisionModal,
  type RectorDecisionModalProps,
} from '@/features/final-results/components/rector-decision-modal';

export interface RejectProposalModalProps {
  isOpen: boolean;
  isPending: boolean;
  roleName?: string;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function RejectProposalModal({
  isOpen,
  isPending,
  roleName = 'Phòng Đào tạo',
  onClose,
  onSubmit,
}: RejectProposalModalProps) {
  const [notes, setNotes] = useState('');
  const notesId = useId();

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <section className={MODAL_SURFACE_CLASS}>
        <div className="flex items-start gap-3 sm:items-center sm:gap-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-rose-100/80 text-rose-600 sm:size-10 sm:rounded-2xl dark:bg-rose-950/60 dark:text-rose-300">
            <ShieldAlert className="size-4.5 sm:size-5" aria-hidden="true" />
          </span>
          <h3 className="text-fg min-w-0 flex-1 pt-1 text-base leading-snug font-bold tracking-tight sm:pt-0 sm:text-xl">
            Yêu cầu điều chỉnh danh sách
          </h3>
        </div>

        <div className="mt-3.5 space-y-3.5 sm:mt-4">
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-neutral-300">
            Trả danh sách về đơn vị phụ trách để rà soát và cập nhật lại.
          </p>

          <div>
            <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
              Nội dung yêu cầu ({roleName}) <span className="text-rose-600">*</span>
            </label>
            <textarea
              id={notesId}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nêu rõ nội dung đơn vị cần chỉnh sửa"
              rows={3}
              className="border-line/90 text-fg placeholder:text-fg-subtle w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-rose-600 dark:border-neutral-700 dark:bg-neutral-800/80"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:mt-6 sm:flex-row sm:items-center sm:gap-2.5">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            onClick={onClose}
            disabled={isPending}
            className={CANCEL_BTN_CLASS}
          >
            Hủy
          </Button>
          <Button
            type="button"
            shape="pill"
            onClick={() => onSubmit(notes)}
            disabled={isPending || !notes.trim()}
            className="h-10 w-full bg-rose-600 px-6 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 sm:w-auto"
          >
            {isPending ? 'Đang gửi...' : 'Gửi yêu cầu'}
          </Button>
        </div>
      </section>
    </ProposalModalPortal>
  );
}

export {
  ReturnProposalResultModal,
  type ReturnProposalResultModalProps,
} from '@/features/final-results/components/return-proposal-result-modal';
