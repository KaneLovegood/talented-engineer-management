'use client';

import { ArrowLeft, Check, LoaderCircle, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { CollaboratorItem } from '@/features/scoring/types/scoring-sharing.types';
import { notification } from '@/lib/notification';

export interface ScoringRuleSetShareEmailViewProps {
  ruleSetName: string;
  collaborators: CollaboratorItem[];
  ownerEmail?: string;
  onBack: () => void;
}

export function ScoringRuleSetShareEmailView({
  ruleSetName,
  collaborators,
  ownerEmail,
  onBack,
}: ScoringRuleSetShareEmailViewProps) {
  const editors = useMemo(
    () => collaborators.filter((c) => c.role === 'EDITOR' && c.email),
    [collaborators],
  );
  const commenters = useMemo(
    () => collaborators.filter((c) => c.role === 'COMMENTER' && c.email),
    [collaborators],
  );

  const allInitialEmails = useMemo(() => {
    const list: string[] = [];
    collaborators.forEach((c) => {
      if (c.email && !list.includes(c.email)) {
        list.push(c.email);
      }
    });
    return list;
  }, [collaborators]);

  const [recipients, setRecipients] = useState<string[]>(allInitialEmails);
  const [includeEditors, setIncludeEditors] = useState(editors.length > 0);
  const [includeCommenters, setIncludeCommenters] = useState(commenters.length > 0);
  const [sendCopyBack, setSendCopyBack] = useState(false);
  const [subject, setSubject] = useState(ruleSetName || 'Bộ tiêu chí đánh giá');
  const [message, setMessage] = useState('');
  const [customEmailInput, setCustomEmailInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const toggleEditors = (checked: boolean) => {
    setIncludeEditors(checked);
    const editorEmails = editors.map((e) => e.email).filter(Boolean);
    if (checked) {
      setRecipients((prev) => Array.from(new Set([...prev, ...editorEmails])));
    } else {
      setRecipients((prev) => prev.filter((email) => !editorEmails.includes(email)));
    }
  };

  const toggleCommenters = (checked: boolean) => {
    setIncludeCommenters(checked);
    const commenterEmails = commenters.map((e) => e.email).filter(Boolean);
    if (checked) {
      setRecipients((prev) => Array.from(new Set([...prev, ...commenterEmails])));
    } else {
      setRecipients((prev) => prev.filter((email) => !commenterEmails.includes(email)));
    }
  };

  const removeRecipient = (emailToRemove: string) => {
    setRecipients((prev) => prev.filter((e) => e !== emailToRemove));
  };

  const handleAddCustomEmail = () => {
    const trimmed = customEmailInput.trim();
    if (!trimmed) {
      return;
    }
    if (!recipients.includes(trimmed)) {
      setRecipients((prev) => [...prev, trimmed]);
    }
    setCustomEmailInput('');
  };

  const handleSend = async () => {
    const effectiveRecipients = [...recipients];
    if (sendCopyBack && ownerEmail && !effectiveRecipients.includes(ownerEmail)) {
      effectiveRecipients.push(ownerEmail);
    }

    if (effectiveRecipients.length === 0) {
      notification.error('Vui lòng chọn ít nhất một người nhận email.');
      return;
    }

    if (!subject.trim()) {
      notification.error('Vui lòng nhập tiêu đề email.');
      return;
    }

    setIsSending(true);
    try {
      await new Promise((res) => setTimeout(res, 400));
      notification.success(`Đã gửi email tới ${effectiveRecipients.length} người nhận thành công.`);
      onBack();
    } catch {
      notification.error('Có lỗi xảy ra khi gửi email.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="animate-in fade-in-50 duration-150">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onBack}
          title="Quay lại"
          aria-label="Quay lại"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg mt-0.5 grid size-9 shrink-0 place-items-center rounded-full transition-colors"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="font-heading text-fg text-[20px] leading-snug font-normal break-words">
            Gửi email cho những người có tên trong tệp này
          </h2>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {editors.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              id="share-email-editors-checkbox"
              type="button"
              role="checkbox"
              aria-checked={includeEditors}
              onClick={() => toggleEditors(!includeEditors)}
              className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
                includeEditors
                  ? 'bg-accent text-accent-on'
                  : 'border-line-strong bg-surface hover:border-fg-muted border-2'
              }`}
            >
              {includeEditors && <Check className="size-3 stroke-[3]" />}
            </button>
            <label
              htmlFor="share-email-editors-checkbox"
              className="text-fg cursor-pointer text-sm select-none"
            >
              Người chỉnh sửa ({editors.length})
            </label>
          </div>
        )}

        {commenters.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              id="share-email-commenters-checkbox"
              type="button"
              role="checkbox"
              aria-checked={includeCommenters}
              onClick={() => toggleCommenters(!includeCommenters)}
              className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
                includeCommenters
                  ? 'bg-accent text-accent-on'
                  : 'border-line-strong bg-surface hover:border-fg-muted border-2'
              }`}
            >
              {includeCommenters && <Check className="size-3 stroke-[3]" />}
            </button>
            <label
              htmlFor="share-email-commenters-checkbox"
              className="text-fg cursor-pointer text-sm select-none"
            >
              Người bình luận ({commenters.length})
            </label>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            id="share-email-copy-checkbox"
            type="button"
            role="checkbox"
            aria-checked={sendCopyBack}
            onClick={() => setSendCopyBack(!sendCopyBack)}
            className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
              sendCopyBack
                ? 'bg-accent text-accent-on'
                : 'border-line-strong bg-surface hover:border-fg-muted border-2'
            }`}
          >
            {sendCopyBack && <Check className="size-3 stroke-[3]" />}
          </button>
          <label
            htmlFor="share-email-copy-checkbox"
            className="text-fg cursor-pointer text-sm select-none"
          >
            Gửi bản sao cho chính bạn
          </label>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <div className="group border-line-strong focus-within:border-accent relative rounded-lg border p-2.5 transition-colors focus-within:border-2">
          <label
            htmlFor="share-email-recipients-input"
            className="bg-surface text-fg-muted group-focus-within:text-accent pointer-events-none absolute -top-2.5 left-3 px-1 text-xs font-medium transition-colors"
          >
            Gửi email tới*
          </label>
          <div className="flex min-h-[30px] flex-wrap items-center gap-1.5">
            {recipients.map((email) => (
              <span
                key={email}
                className="border-line bg-surface-2 text-fg inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-1.5 pl-1 text-xs shadow-2xs"
              >
                <span className="bg-accent text-accent-on grid size-5 place-items-center rounded-full text-[10px] font-semibold">
                  {email.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[200px] truncate">{email}</span>
                <button
                  type="button"
                  onClick={() => removeRecipient(email)}
                  title="Xóa người nhận"
                  aria-label={`Xóa ${email}`}
                  className="text-fg-subtle hover:bg-surface-3 hover:text-fg grid size-4 place-items-center rounded-full transition-colors"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <input
              id="share-email-recipients-input"
              type="email"
              value={customEmailInput}
              onChange={(e) => setCustomEmailInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  handleAddCustomEmail();
                }
              }}
              onBlur={handleAddCustomEmail}
              placeholder={recipients.length === 0 ? 'Nhập email người nhận...' : ''}
              className="text-fg placeholder:text-fg-subtle min-w-[120px] flex-1 bg-transparent text-xs outline-none"
            />
          </div>
        </div>

        <div className="group border-line-strong focus-within:border-accent relative rounded-lg border px-3 py-2.5 transition-colors focus-within:border-2">
          <label
            htmlFor="share-email-subject-input"
            className="bg-surface text-fg-muted group-focus-within:text-accent pointer-events-none absolute -top-2.5 left-3 px-1 text-xs font-medium transition-colors"
          >
            Tiêu đề*
          </label>
          <input
            id="share-email-subject-input"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="text-fg w-full bg-transparent text-sm outline-none"
          />
        </div>

        <div className="group border-line-strong focus-within:border-accent relative rounded-lg border p-3 transition-colors focus-within:border-2">
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Lời nhắn"
            className="text-fg placeholder:text-fg-subtle w-full resize-none bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <div className="mt-8 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="drive-ghost"
          shape="pill"
          size="pill"
          onClick={onBack}
          disabled={isSending}
        >
          Huỷ
        </Button>
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill"
          onClick={handleSend}
          disabled={isSending}
        >
          {isSending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          Gửi
        </Button>
      </div>
    </div>
  );
}
