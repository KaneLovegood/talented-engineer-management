'use client';

import {
  ArrowUpRight,
  Award,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FileSearch,
  Layers,
} from 'lucide-react';

import { cn } from '@/lib/utils';

import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiWelcomePanelProps {
  customGreeting?: string;
  disabled: boolean;
  isExpanded?: boolean;
  isStudent: boolean;
  onSelectPrompt: (prompt: string) => void;
  pageContextLabel: string;
  quickPrompts: string[];
  userName: string;
}

function getPromptIcon(prompt: string) {
  const lower = prompt.toLowerCase();
  if (lower.includes('lịch') || lower.includes('tuần') || lower.includes('thông báo')) {
    return CalendarClock;
  }
  if (lower.includes('thành tích') || lower.includes('điểm') || lower.includes('tiêu chí')) {
    return Award;
  }
  if (lower.includes('hồ sơ') || lower.includes('duyệt') || lower.includes('bổ sung')) {
    return ClipboardCheck;
  }
  if (lower.includes('đợt') || lower.includes('chương trình') || lower.includes('lớp')) {
    return Layers;
  }
  if (lower.includes('hướng dẫn') || lower.includes('quy trình') || lower.includes('xem')) {
    return Compass;
  }
  return FileSearch;
}

function extractFirstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] || fullName;
}

export function AiWelcomePanel({
  customGreeting,
  disabled,
  isExpanded = false,
  isStudent,
  onSelectPrompt,
  pageContextLabel,
  quickPrompts,
  userName,
}: AiWelcomePanelProps) {
  const firstName = extractFirstName(userName);

  return (
    <div className="ai-msg-enter flex flex-col gap-5 px-1 pt-4 pb-2">
      {/* Clean Editorial Greeting */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="bg-drive-bg border-line/70 flex size-11 shrink-0 items-center justify-center rounded-2xl border shadow-2xs">
            <AssistantRobotIcon className="size-8" />
          </div>
          <div className="min-w-0">
            <h3 className="text-fg text-lg font-bold tracking-tight">Xin chào, {firstName}</h3>
            <p className="text-fg-subtle text-xs font-medium">
              {isStudent ? 'Trợ lý học vụ & xét tuyển KSTN' : 'Trợ lý điều phối & thẩm định KSTN'}
            </p>
          </div>
        </div>

        <p className="text-fg-muted text-[13px] leading-relaxed">
          {customGreeting?.trim() ||
            (isStudent
              ? 'Hỏi nhanh về đợt tuyển đang mở, tiêu chí & ước tính điểm, trạng thái hồ sơ hay lịch nộp sắp tới.'
              : 'Tra cứu nhanh hàng đợi hồ sơ chờ duyệt, thống kê phạm vi phụ trách, tiêu chí chấm điểm và quy trình.')}
        </p>

        {/* Active Page Context Chip */}
        <div className="bg-drive-bg border-line/70 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="text-drive-blue size-4 shrink-0" />
            <div className="min-w-0">
              <p className="text-fg-subtle text-[10px] font-semibold tracking-wide uppercase">
                Ngữ cảnh trang hiện tại
              </p>
              <p className="text-fg truncate text-xs font-semibold">{pageContextLabel}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onSelectPrompt(`Hướng dẫn thao tác chính trên trang "${pageContextLabel}"`)
            }
            className="text-drive-blue hover:bg-drive-blue-container/60 focus-visible:ring-surface-tint/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
          >
            <span>Chỉ đường</span>
            <ArrowUpRight className="size-3" />
          </button>
        </div>
      </div>

      {/* Starter Prompt Cards */}
      {quickPrompts.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-fg-subtle px-0.5 text-[11px] font-semibold">Bắt đầu nhanh</p>
          <div className={cn('grid gap-2', isExpanded ? 'grid-cols-2' : 'grid-cols-1')}>
            {quickPrompts.map((prompt) => {
              const Icon = getPromptIcon(prompt);
              return (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSelectPrompt(prompt)}
                  disabled={disabled}
                  className="group border-line/70 bg-surface hover:border-drive-blue/40 hover:bg-drive-bg focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-150 outline-none focus-visible:ring-2 disabled:opacity-50"
                >
                  <span className="bg-drive-blue-container/55 text-drive-blue group-hover:bg-drive-blue flex size-8 shrink-0 items-center justify-center rounded-xl transition-colors group-hover:text-white">
                    <Icon className="size-4" />
                  </span>
                  <span className="text-fg min-w-0 flex-1 text-xs leading-snug font-medium">
                    {prompt}
                  </span>
                  <ChevronRight className="text-fg-subtle group-hover:text-drive-blue size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Keyboard & Slash Tip */}
      <p className="text-fg-subtle px-1 text-[11px] leading-relaxed">
        Mẹo: Gõ{' '}
        <kbd className="border-line bg-surface-2 text-fg rounded border px-1 py-0.5 font-mono text-[10px]">
          /
        </kbd>{' '}
        để mở lệnh nhanh, nhấn{' '}
        <kbd className="border-line bg-surface-2 text-fg rounded border px-1 py-0.5 font-mono text-[10px]">
          ↑
        </kbd>{' '}
        để sửa lại câu vừa hỏi.
      </p>
    </div>
  );
}
