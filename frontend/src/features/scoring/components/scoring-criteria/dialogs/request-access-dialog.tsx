'use client';

import { KeyRound, LoaderCircle, Send, X } from 'lucide-react';
import React, { useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useCreateAccessRequest } from '@/features/scoring/hooks/scoring-sharing.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface RequestAccessDialogProps {
  ruleSetId: string;
  ruleSetName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function RequestAccessDialog({
  ruleSetId,
  ruleSetName,
  isOpen,
  onClose,
}: RequestAccessDialogProps) {
  const createRequestMutation = useCreateAccessRequest(ruleSetId);

  const [requestType, setRequestType] = useState<'EDIT' | 'COMMENT'>('EDIT');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      await createRequestMutation.mutateAsync({
        requestType,
        note: note.trim() || undefined,
      });
      notification.success(
        'Đã gửi yêu cầu quyền truy cập thành công. Vui lòng chờ tác giả xét duyệt.',
      );
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-access-title"
      onMouseDown={(event) =>
        event.target === event.currentTarget && !createRequestMutation.isPending && onClose()
      }
      className="bg-fg/45 fixed inset-0 z-[120] grid place-items-center overflow-y-auto p-4 backdrop-blur-[1px]"
    >
      <section className="my-8 w-full max-w-lg rounded-2xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <KeyRound className="size-5" />
            </div>
            <div>
              <h2 id="request-access-title" className="text-base font-bold text-slate-900">
                Yêu cầu quyền truy cập
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Bộ tiêu chí: <strong className="text-slate-700">{ruleSetName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Vai trò mong muốn <span className="text-red-500">*</span>
            </label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label
                className={`flex cursor-pointer flex-col rounded-xl border p-3 transition ${
                  requestType === 'EDIT'
                    ? 'border-accent bg-accent/5 ring-accent ring-1'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Người chỉnh sửa</span>
                  <input
                    type="radio"
                    name="requestType"
                    value="EDIT"
                    checked={requestType === 'EDIT'}
                    onChange={() => setRequestType('EDIT')}
                    className="accent-accent"
                  />
                </div>
                <span className="mt-1 text-[11px] text-slate-500">
                  Thêm, sửa cấu hình các tiêu chí và nhóm tiêu chí.
                </span>
              </label>

              <label
                className={`flex cursor-pointer flex-col rounded-xl border p-3 transition ${
                  requestType === 'COMMENT'
                    ? 'border-accent bg-accent/5 ring-accent ring-1'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Người bình luận</span>
                  <input
                    type="radio"
                    name="requestType"
                    value="COMMENT"
                    checked={requestType === 'COMMENT'}
                    onChange={() => setRequestType('COMMENT')}
                    className="accent-accent"
                  />
                </div>
                <span className="mt-1 text-[11px] text-slate-500">
                  Xem và ghi nhận ý kiến, đóng góp cho tác giả.
                </span>
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="access-note" className="block text-xs font-semibold text-slate-700">
              Lời nhắn giải thích lý do (tùy chọn)
            </label>
            <Textarea
              id="access-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Cần chỉnh sửa tiêu chí cho đợt tuyển sinh mới của khoa..."
              className="mt-1.5 min-h-[90px] text-xs"
              maxLength={500}
            />
            <div className="mt-1 text-right text-[10px] text-slate-400">
              {note.length}/500 ký tự
            </div>
          </div>

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={createRequestMutation.isPending}
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createRequestMutation.isPending}
              className="bg-accent hover:bg-accent-strong flex items-center gap-1.5 rounded-xl px-4 text-white"
            >
              {createRequestMutation.isPending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              <span>Gửi yêu cầu</span>
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
