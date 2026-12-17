'use client';

import { Info, KeyRound, LoaderCircle, Send, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { Textarea } from '@/components/ui/textarea';
import { useCreateAccessRequest } from '@/features/scoring/hooks/scoring-sharing.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface RequestAccessDialogProps {
  ruleSetId: string;
  ruleSetName: string;
  isOpen: boolean;
  onClose: () => void;
  alreadyCanComment?: boolean;
}

export function RequestAccessDialog({
  ruleSetId,
  ruleSetName,
  isOpen,
  onClose,
  alreadyCanComment = false,
}: RequestAccessDialogProps) {
  const createRequestMutation = useCreateAccessRequest(ruleSetId);

  const [requestType, setRequestType] = useState<'EDIT' | 'COMMENT'>('EDIT');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRequestType('EDIT');
      setNote('');
      setError(null);
    }
  }, [isOpen, alreadyCanComment]);

  useEffect(() => {
    if (!isOpen || createRequestMutation.isPending || typeof window === 'undefined') {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, createRequestMutation.isPending, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedNote = note.trim();

    try {
      await createRequestMutation.mutateAsync({
        requestType: alreadyCanComment ? 'EDIT' : requestType,
        note: trimmedNote.length > 0 ? trimmedNote : undefined,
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
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !createRequestMutation.isPending) {
          onClose();
        }
      }}
      className="bg-overlay backdrop-blur-2xs fixed inset-0 z-[120] grid place-items-center overflow-y-auto p-3 sm:p-4"
    >
      <section className="border-line bg-surface text-fg my-4 w-full max-w-lg rounded-2xl border p-5 shadow-2xl transition-all sm:my-8 sm:p-6">
        <div className="border-line flex items-start justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="bg-warn-soft text-warn grid size-10 shrink-0 place-items-center rounded-xl">
              <KeyRound className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="request-access-title" className="font-heading text-fg text-base font-bold">
                {alreadyCanComment ? 'Yêu cầu quyền chỉnh sửa' : 'Yêu cầu quyền truy cập'}
              </h2>
              <p className="text-fg-muted mt-0.5 text-xs">
                Bộ tiêu chí: <strong className="text-fg">{ruleSetName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={createRequestMutation.isPending}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-8 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-50"
            aria-label="Đóng"
            title="Đóng"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? (
            <DismissibleNotice
              role="alert"
              className="border-danger/30 bg-danger-soft text-danger rounded-xl border p-3 text-xs"
            >
              {error}
            </DismissibleNotice>
          ) : null}

          {alreadyCanComment ? (
            <DismissibleNotice
              role="status"
              dismissKey={ruleSetId}
              className="border-accent/30 bg-accent-soft text-accent flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
            >
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Bạn đã có quyền bình luận trên bộ tiêu chí này.</span>
            </DismissibleNotice>
          ) : null}

          <div>
            <label className="text-fg block text-xs font-semibold">
              Vai trò mong muốn <span className="text-danger">*</span>
            </label>
            <div
              className={
                alreadyCanComment
                  ? 'mt-2 grid grid-cols-1 gap-3'
                  : 'mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2'
              }
            >
              <label
                className={`flex cursor-pointer flex-col rounded-xl border p-3 transition ${
                  requestType === 'EDIT'
                    ? 'border-accent bg-accent-soft/45 ring-accent ring-1'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg text-xs font-bold">Người chỉnh sửa</span>
                  <input
                    type="radio"
                    name="requestType"
                    value="EDIT"
                    checked={requestType === 'EDIT'}
                    onChange={() => setRequestType('EDIT')}
                    className="accent-accent"
                  />
                </div>
                <span className="text-fg-muted mt-1 text-[11px]">
                  Thêm, sửa cấu hình các tiêu chí và nhóm tiêu chí.
                </span>
              </label>

              {!alreadyCanComment ? (
                <label
                  className={`flex cursor-pointer flex-col rounded-xl border p-3 transition ${
                    requestType === 'COMMENT'
                      ? 'border-accent bg-accent-soft/45 ring-accent ring-1'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-fg text-xs font-bold">Người bình luận</span>
                    <input
                      type="radio"
                      name="requestType"
                      value="COMMENT"
                      checked={requestType === 'COMMENT'}
                      onChange={() => setRequestType('COMMENT')}
                      className="accent-accent"
                    />
                  </div>
                  <span className="text-fg-muted mt-1 text-[11px]">
                    Xem và ghi nhận ý kiến, đóng góp cho tác giả.
                  </span>
                </label>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="access-note" className="text-fg block text-xs font-semibold">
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
            <div className="text-fg-subtle mt-1 text-right text-[10px]">
              {note.length}/500 ký tự
            </div>
          </div>

          <div className="border-line mt-6 flex items-center justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onClose}
              disabled={createRequestMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={createRequestMutation.isPending}
            >
              {createRequestMutation.isPending ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3.5" aria-hidden="true" />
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
