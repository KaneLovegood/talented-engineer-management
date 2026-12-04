'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { AiStreamStatusEvent } from '../types';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiThinkingIndicatorProps {
  assistantName: string;
  completedStages: string[];
  currentStatus: AiStreamStatusEvent | null;
}

const DEFAULT_STATUS_LABEL = 'Đang phân tích câu hỏi và tra cứu hệ thống...';

const STAGE_BADGE_LABELS: Record<AiStreamStatusEvent['stage'], string> = {
  checking_data: 'Kiểm tra dữ liệu',
  estimating: 'Đang phân tích',
  generating: 'Đang soạn',
  searching_kb: 'Tra cứu tri thức',
};

export function AiThinkingIndicator({
  assistantName,
  completedStages,
  currentStatus,
}: AiThinkingIndicatorProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timerId = window.setInterval(() => {
      const nextSeconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSeconds((prev) => (prev === nextSeconds ? prev : nextSeconds));
    }, 500);

    return () => window.clearInterval(timerId);
  }, []);

  const trimmedLabel = currentStatus?.label.trim();
  const activeLabel = trimmedLabel && trimmedLabel.length > 0 ? trimmedLabel : DEFAULT_STATUS_LABEL;
  const stageBadgeLabel = currentStatus ? STAGE_BADGE_LABELS[currentStatus.stage] : 'Đang xử lý';
  const visibleCompletedStages = completedStages.filter((label) => label !== activeLabel).slice(-3);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="ai-msg-enter space-y-2 py-0.5"
    >
      <div className="flex items-center gap-2">
        <AssistantRobotIcon className="size-5.5 shrink-0" />
        <span className="text-fg truncate text-xs font-semibold">{assistantName}</span>
        <span className="bg-drive-blue-container/60 text-drive-blue inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold">
          <Loader2
            aria-hidden="true"
            className="size-2.5 animate-spin motion-reduce:animate-none"
          />
          {stageBadgeLabel}
        </span>
        {elapsedSeconds >= 1 && (
          <span aria-hidden="true" className="text-fg-subtle shrink-0 text-[10.5px] tabular-nums">
            {elapsedSeconds}s
          </span>
        )}
      </div>

      <div className="bg-surface-2/60 space-y-2 rounded-2xl px-3.5 py-3">
        {visibleCompletedStages.length > 0 && (
          <div className="space-y-1">
            {visibleCompletedStages.map((label) => (
              <div key={label} className="text-fg-subtle flex items-center gap-1.5 text-[11px]">
                <CheckCircle2 aria-hidden="true" className="size-3 shrink-0 text-emerald-600" />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="text-fg-muted flex items-center gap-2 text-xs font-medium">
          <span
            aria-hidden="true"
            className="bg-drive-blue size-1.5 shrink-0 animate-pulse rounded-full motion-reduce:animate-none"
          />
          <span className="min-w-0 leading-snug">{activeLabel}</span>
        </div>

        {/* Calm Material 3 shimmer progress tracks */}
        <div className="space-y-1.5 pt-0.5" aria-hidden="true">
          <div className="bg-surface-3/60 relative h-2 w-5/6 overflow-hidden rounded-full">
            <div className="ai-shimmer-bar bg-drive-blue/15 absolute inset-y-0 w-1/2 rounded-full" />
          </div>
          <div className="bg-surface-3/60 relative h-2 w-3/5 overflow-hidden rounded-full">
            <div className="ai-shimmer-bar bg-drive-blue/15 absolute inset-y-0 w-1/2 rounded-full [animation-delay:220ms]" />
          </div>
        </div>
      </div>
    </div>
  );
}
