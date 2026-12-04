'use client';

import { ChevronLeft, History, Maximize2, Minimize2, SquarePen, X } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiAssistantHeaderProps {
  assistantName: string;
  conversationCount?: number;
  embedded: boolean;
  isExpanded: boolean;
  onClose?: () => void;
  onStartNew: () => void;
  onToggleExpanded?: () => void;
  onToggleViewMode: () => void;
  pageContextLabel: string;
  viewMode: 'chat' | 'history';
}

export function AiAssistantHeader({
  assistantName,
  conversationCount = 0,
  embedded,
  isExpanded,
  onClose,
  onStartNew,
  onToggleExpanded,
  onToggleViewMode,
  pageContextLabel,
  viewMode,
}: AiAssistantHeaderProps) {
  return (
    <header
      className={cn(
        'border-line/60 bg-surface flex shrink-0 items-center justify-between border-b px-4',
        embedded ? 'h-13' : 'h-14.5',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {viewMode === 'history' ? (
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Quay lại cuộc trò chuyện"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <ChevronLeft className="size-4.5" />
          </button>
        ) : (
          <div className="flex size-8.5 shrink-0 items-center justify-center rounded-full">
            <AssistantRobotIcon className="size-7.5" />
          </div>
        )}

        <div className="min-w-0">
          <h2 className="text-fg truncate text-sm font-bold tracking-tight">
            {viewMode === 'history' ? 'Hội thoại gần đây' : assistantName}
          </h2>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="text-fg-subtle truncate text-[11px] font-medium">
              {viewMode === 'history'
                ? `${conversationCount} cuộc trò chuyện đã lưu`
                : pageContextLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <SimpleTooltip side="bottom" content="Cuộc trò chuyện mới">
          <button
            type="button"
            onClick={onStartNew}
            aria-label="Cuộc trò chuyện mới"
            className="text-fg-muted hover:bg-surface-2 hover:text-drive-blue focus-visible:ring-surface-tint/40 flex size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <SquarePen className="size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip side="bottom" content="Lịch sử hội thoại">
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Lịch sử hội thoại"
            aria-pressed={viewMode === 'history'}
            className={cn(
              'focus-visible:ring-surface-tint/40 relative flex size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2',
              viewMode === 'history'
                ? 'bg-drive-blue-container text-drive-blue-on-container'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            <History className="size-4" />
          </button>
        </SimpleTooltip>

        {!embedded && onToggleExpanded && (
          <SimpleTooltip
            side="bottom"
            content={isExpanded ? 'Thu gọn chiều rộng' : 'Chế độ đọc rộng'}
          >
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label={isExpanded ? 'Thu gọn chiều rộng' : 'Chế độ đọc rộng'}
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 hidden size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:flex"
            >
              {isExpanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
          </SimpleTooltip>
        )}

        {!embedded && onClose && (
          <SimpleTooltip side="bottom" content="Đóng (Esc)">
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng Trợ lý ảo"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:size-8.5"
            >
              <X className="size-4" />
            </button>
          </SimpleTooltip>
        )}
      </div>
    </header>
  );
}
