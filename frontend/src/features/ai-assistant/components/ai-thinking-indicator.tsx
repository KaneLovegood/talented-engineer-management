'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';

import type { AiStreamStatusEvent } from '../types';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiThinkingIndicatorProps {
  assistantName: string;
  completedStages: string[];
  currentStatus: AiStreamStatusEvent | null;
}

export function AiThinkingIndicator({
  assistantName,
  completedStages,
  currentStatus,
}: AiThinkingIndicatorProps) {
  const activeLabel = currentStatus?.label || 'Đang phân tích câu hỏi và tra cứu hệ thống...';

  return (
    <div className="ai-msg-enter space-y-2.5 py-1">
      <div className="flex items-center gap-2">
        <AssistantRobotIcon className="size-6 shrink-0" />
        <span className="text-fg text-xs font-semibold">{assistantName}</span>
        <span className="bg-drive-blue-container/60 text-drive-blue inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold">
          <Loader2 className="size-2.5 animate-spin" />
          Đang xử lý
        </span>
      </div>

      <div className="border-line/60 bg-drive-bg ml-8 space-y-2 rounded-2xl border p-3">
        {completedStages.length > 0 && (
          <div className="space-y-1">
            {completedStages.slice(-3).map((label) => (
              <div key={label} className="text-fg-subtle flex items-center gap-1.5 text-[11px]">
                <CheckCircle2 className="size-3 shrink-0 text-emerald-600" />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="text-fg-muted flex items-center gap-2 text-xs font-medium">
          <span className="bg-drive-blue size-1.5 shrink-0 animate-pulse rounded-full" />
          <span>{activeLabel}</span>
        </div>

        {/* Calm Material 3 shimmer progress tracks */}
        <div className="space-y-1.5 pt-0.5" aria-hidden="true">
          <div className="bg-surface-2 relative h-2 w-5/6 overflow-hidden rounded-full">
            <div className="ai-shimmer-bar bg-drive-blue/15 absolute inset-y-0 w-1/2 rounded-full" />
          </div>
          <div className="bg-surface-2 relative h-2 w-3/5 overflow-hidden rounded-full">
            <div className="ai-shimmer-bar bg-drive-blue/15 absolute inset-y-0 w-1/2 rounded-full [animation-delay:220ms]" />
          </div>
        </div>
      </div>
    </div>
  );
}
