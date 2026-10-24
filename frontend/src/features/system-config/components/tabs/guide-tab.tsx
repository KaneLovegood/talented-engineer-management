'use client';

import {
  BookOpen,
  Columns,
  Eye,
  FileCode,
  GraduationCap,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Shield,
} from 'lucide-react';
import React, { useState } from 'react';

import { cn } from '@/lib/utils';

import type { SystemConfig } from '../../types/system-config.types';
import { MarkdownViewer } from '../markdown-viewer';

interface GuideTabProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

export function GuideTab({ formState, onChange }: GuideTabProps) {
  const [guideTarget, setGuideTarget] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [viewMode, setViewMode] = useState<'EDIT' | 'PREVIEW' | 'SPLIT'>('SPLIT');

  const activeContent =
    (guideTarget === 'STUDENT' ? formState.studentGuide : formState.staffGuide) ?? '';
  const activeField = guideTarget === 'STUDENT' ? 'studentGuide' : 'staffGuide';

  const insertSnippet = (prefix: string, suffix = '') => {
    const textarea = document.getElementById(
      'guide-markdown-textarea',
    ) as HTMLTextAreaElement | null;
    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selection = activeContent.substring(start, end);
    const replacement = `${prefix}${selection || 'văn bản'}${suffix}`;

    const newContent =
      activeContent.substring(0, start) + replacement + activeContent.substring(end);
    onChange(activeField, newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + replacement.length - suffix.length);
    }, 10);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        {/* Top Controls: Target Selector & View Mode */}
        <div className="mb-5 flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-xl bg-purple-50 text-purple-600 ring-4 ring-purple-50/50">
              <BookOpen className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Cẩm nang & Tài liệu hướng dẫn sử dụng
              </h3>
              <p className="text-xs text-slate-500">
                Tài liệu hiển thị trong cửa sổ trợ giúp (?) trên thanh tiêu đề cho Sinh viên và Cán
                bộ
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('EDIT')}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                viewMode === 'EDIT'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <FileCode className="size-3.5" />
              <span>Soạn thảo</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SPLIT')}
              className={cn(
                'hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all md:flex',
                viewMode === 'SPLIT'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <Columns className="size-3.5" />
              <span>Song song</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('PREVIEW')}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                viewMode === 'PREVIEW'
                  ? 'bg-white text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <Eye className="size-3.5" />
              <span>Xem trước</span>
            </button>
          </div>
        </div>

        {/* Target Tabs: Student vs Staff */}
        <div className="mb-4 flex gap-2">
          <button
            type="button"
            onClick={() => setGuideTarget('STUDENT')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all',
              guideTarget === 'STUDENT'
                ? 'border border-blue-200 bg-blue-50 text-blue-700 shadow-2xs'
                : 'border border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100',
            )}
          >
            <GraduationCap className="size-4" />
            <span>Hướng dẫn dành cho Sinh viên</span>
          </button>
          <button
            type="button"
            onClick={() => setGuideTarget('STAFF')}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all',
              guideTarget === 'STAFF'
                ? 'border border-purple-200 bg-purple-50 text-purple-700 shadow-2xs'
                : 'border border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100',
            )}
          >
            <Shield className="size-4" />
            <span>Hướng dẫn dành cho Cán bộ & Hội đồng KSTN</span>
          </button>
        </div>

        {/* Formatting Quick Toolbar (Only shown in EDIT or SPLIT mode) */}
        {viewMode !== 'PREVIEW' && (
          <div className="mb-2 flex flex-wrap items-center gap-1 rounded-lg border border-slate-200/60 bg-slate-50/70 p-1">
            <button
              type="button"
              onClick={() => insertSnippet('\n## ')}
              className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Tiêu đề mục lớn (H2)"
            >
              <Heading1 className="mr-1 inline size-3.5" />
              Tiêu đề
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n### ')}
              className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Tiêu đề mục nhỏ (H3)"
            >
              <Heading2 className="mr-1 inline size-3.5" />
              Mục con
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('**', '**')}
              className="rounded px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Chữ in đậm"
            >
              B
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n- ')}
              className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Danh sách gạch đầu dòng"
            >
              <List className="mr-1 inline size-3.5" />
              Gạch đầu dòng
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n1. ')}
              className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Danh sách đánh số"
            >
              <ListOrdered className="mr-1 inline size-3.5" />
              Đánh số
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('\n> ')}
              className="rounded px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
              title="Trích dẫn ghi chú"
            >
              <Quote className="mr-1 inline size-3.5" />
              Ghi chú
            </button>
          </div>
        )}

        {/* Content Workspace Area */}
        <div className="min-h-[460px]">
          {viewMode === 'EDIT' && (
            <div className="flex h-full flex-col">
              <textarea
                id="guide-markdown-textarea"
                rows={18}
                value={activeContent}
                onChange={(e) => onChange(activeField, e.target.value)}
                placeholder="Nhập nội dung tài liệu hướng dẫn theo định dạng Markdown..."
                className="w-full resize-y rounded-xl border border-slate-200 p-4 font-mono text-xs leading-relaxed transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
          )}

          {viewMode === 'PREVIEW' && (
            <div className="max-h-[600px] min-h-[460px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-6">
              <MarkdownViewer content={activeContent} />
            </div>
          )}

          {viewMode === 'SPLIT' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col">
                <textarea
                  id="guide-markdown-textarea"
                  rows={18}
                  value={activeContent}
                  onChange={(e) => onChange(activeField, e.target.value)}
                  placeholder="Nhập nội dung tài liệu theo định dạng Markdown..."
                  className="h-full w-full resize-none rounded-xl border border-slate-200 p-3.5 font-mono text-xs leading-relaxed transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>

              <div className="h-[460px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                <MarkdownViewer content={activeContent} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
