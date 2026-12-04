'use client';

import { ChevronLeft, History, Maximize2, Minimize2, Minus, SquarePen, X } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiAssistantHeaderProps {
  assistantName: string;
  conversationCount?: number;
  embedded: boolean;
  isExpanded: boolean;
  onClose?: () => void;
  onMinimize?: () => void;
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
  onMinimize,
  onStartNew,
  onToggleExpanded,
  onToggleViewMode,
  pageContextLabel,
  viewMode,
}: AiAssistantHeaderProps) {
  const iconBtnClass =
    'text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-7.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2';

  return (
    <header
      className={cn(
        'flex shrink-0 items-center justify-between gap-2 border-b border-black/6 px-3.5 dark:border-white/8',
        embedded ? 'bg-surface-2/35 h-11' : 'bg-surface h-13.5 px-4',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {viewMode === 'history' ? (
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Quay lại cuộc trò chuyện"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-7.5 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <ChevronLeft className="size-4.5" />
          </button>
        ) : (
          <AssistantRobotIcon className={cn('shrink-0', embedded ? 'size-6' : 'size-7')} />
        )}

        <div className="min-w-0">
          <h2 className="text-fg truncate text-[13.5px] leading-tight font-semibold tracking-tight">
            {viewMode === 'history' ? 'Hội thoại gần đây' : assistantName}
          </h2>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="text-fg-subtle truncate text-[11px] leading-none font-medium">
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
            className={cn(iconBtnClass, 'hover:text-drive-blue')}
          >
            <SquarePen className="size-3.75" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip side="bottom" content="Lịch sử hội thoại">
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Lịch sử hội thoại"
            aria-pressed={viewMode === 'history'}
            className={cn(
              'focus-visible:ring-surface-tint/40 flex size-7.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2',
              viewMode === 'history'
                ? 'bg-drive-blue-container/80 text-drive-blue-on-container'
                : 'text-fg-subtle hover:bg-surface-2 hover:text-fg',
            )}
          >
            <History className="size-3.75" />
          </button>
        </SimpleTooltip>

        {!embedded && (onMinimize || onToggleExpanded || onClose) && (
          <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-black/8 dark:bg-white/10" />
        )}

        {!embedded && onMinimize && (
          <SimpleTooltip side="bottom" content="Thu nhỏ">
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Thu nhỏ Trợ lý ảo"
              className={iconBtnClass}
            >
              <Minus className="size-3.75" />
            </button>
          </SimpleTooltip>
        )}

        {!embedded && onToggleExpanded && (
          <SimpleTooltip
            side="bottom"
            content={isExpanded ? 'Thu gọn chiều rộng' : 'Chế độ đọc rộng'}
          >
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label={isExpanded ? 'Thu gọn chiều rộng' : 'Chế độ đọc rộng'}
              className={cn(iconBtnClass, 'hidden lg:flex')}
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
              className={cn(iconBtnClass, 'size-8 lg:size-7.5')}
            >
              <X className="size-4" />
            </button>
          </SimpleTooltip>
        )}
      </div>
    </header>
  );
}
