'use client';

import { ChevronLeft, History, Maximize2, Minimize2, Plus, X } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiAssistantHeaderProps {
  assistantName: string;
  embedded: boolean;
  isExpanded: boolean;
  isStudent: boolean;
  onClose?: () => void;
  onStartNew: () => void;
  onToggleExpanded?: () => void;
  onToggleViewMode: () => void;
  viewMode: 'chat' | 'history';
}

export function AiAssistantHeader({
  assistantName,
  embedded,
  isExpanded,
  isStudent,
  onClose,
  onStartNew,
  onToggleExpanded,
  onToggleViewMode,
  viewMode,
}: AiAssistantHeaderProps) {
  return (
    <div
      className={cn(
        'border-line/60 bg-drive-bg/70 flex shrink-0 items-center justify-between border-b px-4',
        embedded ? 'h-12' : 'h-14',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {viewMode === 'history' ? (
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Quay lại cuộc trò chuyện"
            className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2"
          >
            <ChevronLeft className="size-4.5" />
          </button>
        ) : (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl">
            <AssistantRobotIcon className="size-7" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-fg truncate text-sm font-bold">
            {viewMode === 'history' ? 'Lịch sử hỏi đáp' : assistantName}
          </h2>
          <p className="text-fg-subtle truncate text-[11px]">
            {`Trợ lý ảo của hệ thống • ${isStudent ? 'Hỗ trợ Sinh viên' : 'Hỗ trợ Giảng viên'}`}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <SimpleTooltip side="bottom" content="Cuộc trò chuyện mới">
          <button
            type="button"
            onClick={onStartNew}
            aria-label="Cuộc trò chuyện mới"
            className="text-fg-muted hover:bg-surface-3 hover:text-drive-blue focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <Plus className="size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip side="bottom" content="Lịch sử hội thoại">
          <button
            type="button"
            onClick={onToggleViewMode}
            aria-label="Lịch sử hội thoại"
            aria-pressed={viewMode === 'history'}
            className={cn(
              'focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2',
              viewMode === 'history'
                ? 'bg-drive-blue-container text-drive-blue-on-container'
                : 'text-fg-muted hover:bg-surface-3 hover:text-fg',
            )}
          >
            <History className="size-4" />
          </button>
        </SimpleTooltip>

        {!embedded && onToggleExpanded && (
          <SimpleTooltip side="bottom" content={isExpanded ? 'Thu gọn chiều rộng' : 'Mở rộng'}>
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label={isExpanded ? 'Thu gọn chiều rộng' : 'Mở rộng chiều rộng'}
              className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 hidden size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:flex"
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
              className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:size-8"
            >
              <X className="size-4" />
            </button>
          </SimpleTooltip>
        )}
      </div>
    </div>
  );
}
