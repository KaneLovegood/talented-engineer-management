'use client';

import { Download, Eye, FileText, LoaderCircle, Paperclip, X } from 'lucide-react';
import React, { useMemo, useRef } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementEvidenceConstraints } from '@/features/achievements/lib/achievement-form-utils';
import type { AchievementEvidence } from '@/features/achievements/types/achievement.types';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import { cn } from '@/lib/utils';

interface AchievementGoogleFormEvidenceCardProps {
  constraints?: AchievementEvidenceConstraints;
  disabled?: boolean;
  error?: string | null;
  existingEvidence?: AchievementEvidence[];
  loadingPreviewId?: string | null;
  mode: 'editable' | 'readonly';
  newFiles?: File[];
  onAddFiles?: (files: File[]) => void;
  onDownloadExisting?: (evidence: AchievementEvidence) => void;
  onPreviewExisting?: (evidence: AchievementEvidence) => void;
  onRemoveExistingEvidence?: (evidence: AchievementEvidence) => void;
  onRemoveNewFile?: (index: number) => void;
}

const ACCEPT_MAP: Record<string, string> = {
  audio: 'audio/*',
  document:
    '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  drawing: 'image/*',
  image: '.png,.jpg,.jpeg,image/png,image/jpeg',
  pdf: '.pdf,application/pdf',
  presentation: '.ppt,.pptx',
  spreadsheet:
    '.xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  video: 'video/*',
};

const DEFAULT_CONSTRAINTS: AchievementEvidenceConstraints = {
  allowedFileTypes: ['pdf', 'image'],
  label: 'Tệp minh chứng đính kèm',
  maxFiles: 5,
  maxSizeMb: 10,
  required: false,
};

export function AchievementGoogleFormEvidenceCard({
  constraints = DEFAULT_CONSTRAINTS,
  disabled = false,
  error,
  existingEvidence = [],
  loadingPreviewId = null,
  mode,
  newFiles = [],
  onAddFiles,
  onDownloadExisting,
  onPreviewExisting,
  onRemoveExistingEvidence,
  onRemoveNewFile,
}: AchievementGoogleFormEvidenceCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptAttr = useMemo(() => {
    const allowed = constraints.allowedFileTypes;
    if (!allowed.length) {
      return undefined;
    }
    return allowed.map((key) => ACCEPT_MAP[key.toLowerCase()] || `.${key}`).join(',');
  }, [constraints.allowedFileTypes]);

  const totalCount = existingEvidence.length + newFiles.length;
  const canAddMore = mode === 'editable' && !disabled && totalCount < constraints.maxFiles;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 0 && onAddFiles) {
      onAddFiles(selected);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <section
      aria-label="Minh chứng đính kèm"
      className={cn(
        'rounded-xl border bg-white p-5 shadow-2xs transition-colors sm:p-6 dark:bg-neutral-900',
        error
          ? 'border-rose-400 ring-1 ring-rose-400/20'
          : 'border-[#dadce0] dark:border-neutral-800',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-neutral-200">
          <span>
            {mode === 'readonly'
              ? `Minh chứng đính kèm (${existingEvidence.length})`
              : constraints.label}
          </span>
          {mode === 'editable' && constraints.required && (
            <span aria-hidden="true" className="text-rose-600">
              *
            </span>
          )}
        </h3>
        {mode === 'editable' && (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            Tối đa {constraints.maxFiles} tệp · Tối đa {constraints.maxSizeMb} MB
          </span>
        )}
      </div>

      {mode === 'editable' && (
        <>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
            Định dạng hỗ trợ: {constraints.allowedFileTypes.join(', ').toUpperCase()}.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple={constraints.maxFiles > 1}
            accept={acceptAttr}
            disabled={disabled}
            onChange={handleFileChange}
            className="hidden"
          />
          {canAddMore && (
            <div className="mt-3.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="border-line inline-flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 active:scale-98 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <Paperclip className="size-3.5 text-slate-500" aria-hidden="true" />
                <span>Thêm tệp</span>
              </button>
            </div>
          )}
        </>
      )}

      {mode === 'readonly' && existingEvidence.length === 0 ? (
        <p className="mt-2.5 text-xs text-slate-400 italic dark:text-neutral-500">
          Không có tệp minh chứng đính kèm.
        </p>
      ) : null}

      {totalCount > 0 && (
        <ul className="mt-3.5 space-y-2">
          {existingEvidence.map((evidence) => (
            <li
              key={evidence.fileId}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-800/50"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="text-accent size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800 dark:text-neutral-100">
                    {evidence.originalName}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                    {(evidence.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {mode === 'editable' && (
                  <span className="mr-1 hidden rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 sm:inline-block">
                    Đã tải lên
                  </span>
                )}
                {onPreviewExisting && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={loadingPreviewId === evidence.fileId}
                    onClick={() => onPreviewExisting(evidence)}
                    className="h-7 px-2 text-xs"
                    title="Xem trước"
                  >
                    {loadingPreviewId === evidence.fileId ? (
                      <LoaderCircle className="text-accent size-3.5 animate-spin" />
                    ) : (
                      <Eye className="size-3.5 text-slate-600 dark:text-neutral-300" />
                    )}
                  </Button>
                )}
                {onDownloadExisting && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onDownloadExisting(evidence)}
                    className="h-7 px-2 text-xs"
                    title="Tải về"
                  >
                    <Download className="size-3.5 text-slate-600 dark:text-neutral-300" />
                  </Button>
                )}
                {mode === 'editable' && onRemoveExistingEvidence && !disabled && (
                  <button
                    type="button"
                    onClick={() => onRemoveExistingEvidence(evidence)}
                    title="Gỡ tệp này"
                    aria-label={`Gỡ tệp ${evidence.originalName}`}
                    className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}

          {newFiles.map((file, idx) => {
            const issue = validateEvidenceFile(file, {
              allowedFileTypes: constraints.allowedFileTypes,
              maxSizeMb: constraints.maxSizeMb,
            });
            return (
              <li key={`${file.name}-${idx}`}>
                <div
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs',
                    issue
                      ? 'border-rose-300 bg-rose-50/70'
                      : 'border-slate-200 bg-slate-50/70 dark:border-neutral-800 dark:bg-neutral-800/50',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText
                      className={cn('size-4 shrink-0', issue ? 'text-rose-400' : 'text-accent')}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'truncate font-medium',
                          issue ? 'text-rose-800' : 'text-slate-800 dark:text-neutral-100',
                        )}
                      >
                        {file.name}
                      </p>
                      <p
                        className={cn(
                          'text-[11px] tabular-nums',
                          issue ? 'text-rose-500' : 'text-slate-500 dark:text-neutral-400',
                        )}
                      >
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded px-2 py-0.5 text-[10px] font-medium',
                        issue ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-blue-700',
                      )}
                    >
                      {issue ? 'Không hợp lệ' : 'Chờ lưu'}
                    </span>
                    {!disabled && onRemoveNewFile && (
                      <button
                        type="button"
                        onClick={() => onRemoveNewFile(idx)}
                        title="Xóa tệp"
                        aria-label={`Xóa tệp ${file.name}`}
                        className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {issue && (
                  <p className="mt-1 pl-1 text-[11px] font-medium text-rose-600">{issue}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error && <p className="mt-2.5 text-xs font-medium text-rose-600">{error}</p>}
    </section>
  );
}
