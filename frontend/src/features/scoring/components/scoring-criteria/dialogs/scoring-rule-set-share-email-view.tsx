'use client';

import { ArrowLeft, Check, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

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

  // Initial recipient emails from all collaborators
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
      // Simulate/trigger mail dispatch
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
      {/* Header */}
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onBack}
          title="Quay lại"
          aria-label="Quay lại"
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[20px] leading-snug font-normal break-words text-slate-900">
            Gửi email cho những người có tên trong tệp này
          </h2>
        </div>
      </div>

      {/* Checkboxes Section */}
      <div className="mt-6 space-y-3">
        {editors.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={includeEditors}
              onClick={() => toggleEditors(!includeEditors)}
              className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
                includeEditors
                  ? 'bg-blue-600 text-white'
                  : 'border-2 border-slate-500 bg-white hover:border-slate-700'
              }`}
            >
              {includeEditors && <Check className="size-3 stroke-[3]" />}
            </button>
            <label
              onClick={() => toggleEditors(!includeEditors)}
              className="cursor-pointer text-sm text-slate-800 select-none"
            >
              Người chỉnh sửa ({editors.length})
            </label>
          </div>
        )}

        {commenters.length > 0 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={includeCommenters}
              onClick={() => toggleCommenters(!includeCommenters)}
              className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
                includeCommenters
                  ? 'bg-blue-600 text-white'
                  : 'border-2 border-slate-500 bg-white hover:border-slate-700'
              }`}
            >
              {includeCommenters && <Check className="size-3 stroke-[3]" />}
            </button>
            <label
              onClick={() => toggleCommenters(!includeCommenters)}
              className="cursor-pointer text-sm text-slate-800 select-none"
            >
              Người nhận xét ({commenters.length})
            </label>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={sendCopyBack}
            onClick={() => setSendCopyBack(!sendCopyBack)}
            className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
              sendCopyBack
                ? 'bg-blue-600 text-white'
                : 'border-2 border-slate-500 bg-white hover:border-slate-700'
            }`}
          >
            {sendCopyBack && <Check className="size-3 stroke-[3]" />}
          </button>
          <label
            onClick={() => setSendCopyBack(!sendCopyBack)}
            className="cursor-pointer text-sm text-slate-800 select-none"
          >
            Gửi bản sao cho chính bạn
          </label>
        </div>
      </div>

      {/* Form Fields */}
      <div className="mt-6 space-y-5">
        {/* Recipients Outlined Field */}
        <div className="group relative rounded-lg border border-slate-300 p-2.5 transition-colors focus-within:border-2 focus-within:border-blue-600">
          <label className="pointer-events-none absolute -top-2.5 left-3 bg-white px-1 text-xs font-medium text-slate-600 group-focus-within:text-blue-600">
            Gửi email tới*
          </label>
          <div className="flex min-h-[30px] flex-wrap items-center gap-1.5">
            {recipients.map((email) => (
              <span
                key={email}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 py-0.5 pr-1.5 pl-1 text-xs text-slate-800 shadow-2xs"
              >
                <span className="grid size-5 place-items-center rounded-full bg-blue-600 text-[10px] font-semibold text-white">
                  {email.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[200px] truncate">{email}</span>
                <button
                  type="button"
                  onClick={() => removeRecipient(email)}
                  title="Xóa người nhận"
                  aria-label={`Xóa ${email}`}
                  className="grid size-4 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <input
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
              className="min-w-[120px] flex-1 bg-transparent text-xs text-slate-800 outline-none"
            />
          </div>
        </div>

        {/* Subject Outlined Field */}
        <div className="group relative rounded-lg border border-slate-300 px-3 py-2.5 transition-colors focus-within:border-2 focus-within:border-blue-600">
          <label className="pointer-events-none absolute -top-2.5 left-3 bg-white px-1 text-xs font-medium text-slate-600 group-focus-within:text-blue-600">
            Tiêu đề*
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-800 outline-none"
          />
        </div>

        {/* Message Outlined Field */}
        <div className="group relative rounded-lg border border-slate-300 p-3 transition-colors focus-within:border-2 focus-within:border-blue-600">
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Lời nhắn"
            className="w-full resize-none bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full px-5 py-2 text-sm font-semibold text-blue-600 transition-colors hover:bg-blue-50/60"
        >
          Huỷ
        </button>
        <button
          type="button"
          onClick={handleSend}
          disabled={isSending}
          className="rounded-full bg-blue-600 px-7 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          Gửi
        </button>
      </div>
    </div>
  );
}
