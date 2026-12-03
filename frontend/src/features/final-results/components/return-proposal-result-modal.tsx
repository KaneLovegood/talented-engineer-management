'use client';

import { Send, X } from 'lucide-react';
import React, { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

/** Shared portal backdrop so proposal modals render above DriveSheetMain clipping containers. */
export function ProposalModalPortal({
  children,
  disabled = false,
  isOpen,
  maxWidthClassName = 'max-w-lg',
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disabled && !event.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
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
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div onClick={(event) => event.stopPropagation()} className={`w-full ${maxWidthClassName}`}>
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

  if (!isOpen) {
    return null;
  }

  const isApproved = rectorDecision === 'APPROVED';

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <div className="w-full rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Send className="size-5 text-purple-600" />
            <h3 className="text-base font-bold text-slate-900">Trả kết quả cho đơn vị đào tạo</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              isApproved
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-rose-200 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="font-semibold">Ý kiến / Quyết định của Ban Giám hiệu:</div>
            <div className="mt-1 font-bold">
              {isApproved
                ? `Đã phê duyệt (Số QĐ: ${rectorDecisionNo || '—'})`
                : 'Yêu cầu điều chỉnh lại danh sách'}
            </div>
            {rectorNotes && <p className="mt-1 italic">&quot;{rectorNotes}&quot;</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
              Ghi chú / Thông báo của Phòng Đào tạo (tùy chọn)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ghi chú hoặc hướng dẫn của Phòng Đào tạo gửi người phụ trách chương trình..."
              rows={3}
              className="focus:border-accent w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="bg-purple-600 font-semibold text-white hover:bg-purple-700"
          >
            {isPending ? 'Đang gửi...' : 'Trả kết quả cho đơn vị'}
          </Button>
        </div>
      </div>
    </ProposalModalPortal>
  );
}
