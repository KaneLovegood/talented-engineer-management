'use client';

import { CalendarPlus, CheckCircle2, CheckSquare, Clock, Loader2, MapPin, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import type { AiPendingAction } from '../types';

interface AiPendingActionCardProps {
  action: AiPendingAction;
  isConfirming?: boolean;
  messageId: string;
  onConfirm?: (messageId: string, action: AiPendingAction) => void;
}

function formatViDateTime(iso?: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function AiPendingActionCard({
  action,
  isConfirming = false,
  messageId,
  onConfirm,
}: AiPendingActionCardProps) {
  const [dismissed, setDismissed] = useState(false);

  const isTask = action.type === 'CREATE_TASK';
  const isConfirmed = action.status === 'confirmed';
  const timeText = isTask ? formatViDateTime(action.dueDate) : formatViDateTime(action.startTime);

  if (dismissed && !isConfirmed) {
    return (
      <div className="bg-surface-2/60 text-fg-subtle flex items-center justify-between rounded-xl px-3 py-1.5 text-[11px]">
        <span>Đã bỏ qua đề xuất thêm {isTask ? 'nhiệm vụ' : 'lịch cá nhân'}.</span>
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="text-drive-blue cursor-pointer font-medium hover:underline"
        >
          Hiện lại
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-3 transition-colors ${
        isConfirmed
          ? 'border-emerald-500/25 bg-emerald-500/8'
          : 'border-drive-blue/25 bg-drive-blue-container/25'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${
            isConfirmed
              ? 'bg-emerald-500/15 text-emerald-600'
              : 'bg-drive-blue-container text-drive-blue'
          }`}
        >
          {isConfirmed ? (
            <CheckCircle2 className="size-4" />
          ) : isTask ? (
            <CheckSquare className="size-4" />
          ) : (
            <CalendarPlus className="size-4" />
          )}
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10.5px] font-semibold ${
                isConfirmed ? 'text-emerald-700 dark:text-emerald-400' : 'text-drive-blue'
              }`}
            >
              {isConfirmed
                ? isTask
                  ? 'Đã thêm vào Nhiệm vụ cá nhân'
                  : 'Đã thêm vào Lịch cá nhân'
                : isTask
                  ? 'Đề xuất tạo Nhiệm vụ cá nhân'
                  : 'Đề xuất tạo Lịch cá nhân'}
            </span>
          </div>

          <p className="text-fg text-[13px] leading-snug font-semibold">{action.title}</p>

          {(timeText || action.location) && (
            <div className="text-fg-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
              {timeText && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3 shrink-0" />
                  <span>{isTask ? `Hạn: ${timeText}` : timeText}</span>
                </span>
              )}
              {action.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3 shrink-0" />
                  <span className="truncate">{action.location}</span>
                </span>
              )}
            </div>
          )}

          {!isConfirmed && onConfirm && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <Button
                type="button"
                variant="drive-primary"
                size="xs"
                shape="pill"
                disabled={isConfirming}
                onClick={() => onConfirm(messageId, action)}
                className="h-7 px-3 text-[11.5px]"
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="size-3 animate-spin" />
                    Đang tạo...
                  </>
                ) : (
                  'Xác nhận tạo'
                )}
              </Button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setDismissed(true)}
                className="text-fg-subtle hover:bg-surface-2 hover:text-fg inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50"
              >
                <X className="size-3" />
                Bỏ qua
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
