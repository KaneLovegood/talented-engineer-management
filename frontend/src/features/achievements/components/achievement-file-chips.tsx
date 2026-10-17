'use client';

import { Download, FileText, LoaderCircle, Paperclip } from 'lucide-react';
import React from 'react';

import type { AchievementEvidence } from '@/features/achievements/types/achievement.types';

export interface AchievementFileChipsProps {
  evidence: AchievementEvidence[];
  loadingPreviewId: string | null;
  onDownload: (ev: AchievementEvidence) => void;
  onPreview: (ev: AchievementEvidence) => void;
  onViewAll: () => void;
}

export function AchievementFileChips({
  evidence,
  loadingPreviewId,
  onDownload,
  onPreview,
  onViewAll,
}: AchievementFileChipsProps) {
  if (!evidence || evidence.length === 0) {
    return <span className="text-xs text-slate-400 italic">Chưa có tệp</span>;
  }

  if (evidence.length === 1) {
    const file = evidence[0];
    const isLoading = loadingPreviewId === file.fileId;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          void onPreview(file);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            void onPreview(file);
          }
        }}
        className="group hover:border-accent/40 focus:ring-accent/20 flex w-[230px] max-w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-all hover:bg-slate-50 focus:ring-2 focus:outline-hidden"
        title={`Bấm để xem trước tệp minh chứng: ${file.originalName}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isLoading ? (
            <LoaderCircle className="text-accent size-3.5 shrink-0 animate-spin" />
          ) : (
            <FileText className="text-accent size-3.5 shrink-0" />
          )}
          <span
            className="truncate text-[11.5px] font-medium text-slate-800"
            title={file.originalName}
          >
            {file.originalName}
          </span>
        </div>
        <div className="flex shrink-0 items-center border-l border-slate-200 pl-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void onDownload(file);
            }}
            className="grid size-6 place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Tải xuống tệp"
          >
            <Download className="size-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onViewAll();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onViewAll();
        }
      }}
      className="group hover:border-accent/40 focus:ring-accent/20 flex w-[230px] max-w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-all hover:bg-slate-50 focus:ring-2 focus:outline-hidden"
      title="Bấm để xem danh sách tất cả các tệp minh chứng"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Paperclip className="text-accent size-3.5 shrink-0" />
        <span className="text-accent truncate text-[11.5px] font-semibold">
          {evidence.length} tệp minh chứng
        </span>
      </div>
    </div>
  );
}
