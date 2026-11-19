'use client';

import { Send } from 'lucide-react';

import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiWelcomePanelProps {
  customGreeting?: string;
  disabled: boolean;
  isStudent: boolean;
  onSelectPrompt: (prompt: string) => void;
  quickPrompts: string[];
  userName: string;
}

export function AiWelcomePanel({
  customGreeting,
  disabled,
  isStudent,
  onSelectPrompt,
  quickPrompts,
  userName,
}: AiWelcomePanelProps) {
  return (
    <div className="space-y-4 py-2">
      <div className="border-line/70 bg-surface-2/60 rounded-2xl border p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl">
            <AssistantRobotIcon className="size-8" />
          </div>
          <div className="min-w-0">
            <p className="text-fg text-sm font-bold">Xin chào, {userName}</p>
            <p className="text-fg-muted text-xs">
              {customGreeting?.trim() ||
                (isStudent
                  ? 'Tôi có thể tra cứu hồ sơ, đợt xét tuyển đang mở, thành tích và hướng dẫn thao tác cho bạn.'
                  : 'Tôi có thể tra cứu tiến độ xét duyệt, hồ sơ cần xử lý và hướng dẫn nghiệp vụ cho giảng viên.')}
            </p>
          </div>
        </div>
      </div>

      {quickPrompts.length > 0 && (
        <div className="space-y-2">
          <p className="text-fg-subtle px-1 text-[11px] font-semibold tracking-wider uppercase">
            Gợi ý câu hỏi nhanh
          </p>
          <div className="space-y-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSelectPrompt(prompt)}
                disabled={disabled}
                className="border-line/70 bg-surface text-fg hover:bg-surface-2 hover:border-accent/40 focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
              >
                <span className="leading-snug">{prompt}</span>
                <Send className="text-accent size-3.5 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
