'use client';

import { Send } from 'lucide-react';
import React, { type ReactNode, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

/** Shared portal backdrop matching `ConfirmationModal` above DriveSheetMain clipping containers. */
export function ProposalModalPortal({
  children,
  disabled = false,
  isOpen,
  maxWidthClassName = 'max-w-[520px]',
  onClose,
}: {
  children: ReactNode;
  disabled?: boolean;
  isOpen: boolean;
  maxWidthClassName?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disabled && !event.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [disabled, isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!disabled) {
          onClose();
        }
      }}
      className="animate-in fade-in fixed inset-0 z-[120] grid place-items-center overflow-y-auto overscroll-contain bg-slate-950/45 p-3 backdrop-blur-xs duration-150 sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`animate-in zoom-in-95 w-full duration-150 ${maxWidthClassName}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export interface ReturnProposalResultModalProps {
  isOpen: boolean;
  isPending: boolean;
  rectorDecision?: 'APPROVED' | 'REJECTED' | null;
  rectorDecisionNo?: string | null;
  rectorNotes?: string | null;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function ReturnProposalResultModal({
  isOpen,
  isPending,
  rectorDecision,
  rectorDecisionNo,
  rectorNotes,
  onClose,
  onSubmit,
}: ReturnProposalResultModalProps) {
  const [notes, setNotes] = useState('');
  const notesId = useId();

  if (!isOpen) {
    return null;
  }

  const isApproved = rectorDecision === 'APPROVED';

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <section className="rounded-2xl bg-white p-5 text-left shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-7 dark:bg-[#1e1f20] dark:ring-neutral-800">
        <div className="flex items-start gap-3 sm:items-center sm:gap-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-purple-100/80 text-purple-700 sm:size-10 sm:rounded-2xl dark:bg-purple-950/60 dark:text-purple-300">
            <Send className="size-4.5 sm:size-5" aria-hidden="true" />
          </span>
          <h3 className="text-fg min-w-0 flex-1 pt-1 text-base leading-snug font-bold tracking-tight sm:pt-0 sm:text-xl">
            Trả kết quả về đơn vị
          </h3>
        </div>

        <div className="mt-3.5 space-y-3.5 sm:mt-4">
          <div
            className={`rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
              isApproved
                ? 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/45 dark:text-emerald-200'
                : 'bg-rose-50 text-rose-950 dark:bg-rose-950/45 dark:text-rose-200'
            }`}
          >
            <div className="text-xs font-medium opacity-80">Kết quả từ Ban Giám hiệu</div>
            <div className="mt-0.5 font-bold">
              {isApproved
                ? `Đã phê duyệt · Số quyết định: ${rectorDecisionNo || '—'}`
                : 'Yêu cầu điều chỉnh danh sách'}
            </div>
            {rectorNotes ? <p className="mt-1 text-xs opacity-90">{rectorNotes}</p> : null}
          </div>

          <div>
            <label htmlFor={notesId} className="text-fg mb-1.5 block text-xs font-semibold">
              Ghi chú gửi đơn vị{' '}
              <span className="text-fg-subtle font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              id={notesId}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập hướng dẫn thực hiện bước tiếp theo"
              rows={3}
              className="border-line/90 text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/15 w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800/80"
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
            className="h-10 w-full px-5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:w-auto dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            Hủy
          </Button>
          <Button
            type="button"
            shape="pill"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="h-10 w-full bg-purple-700 px-6 text-sm font-semibold text-white shadow-xs hover:bg-purple-800 sm:w-auto"
          >
            {isPending ? 'Đang gửi...' : 'Trả kết quả'}
          </Button>
        </div>
      </section>
    </ProposalModalPortal>
  );
}
