'use client';

import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Image as ImageIcon,
  Pencil,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { notification } from '@/lib/notification';

import type { AiChatMessage, AiPendingAction } from '../types';
import { AiMarkdownContent } from './ai-markdown-content';
import { AiPendingActionCard } from './ai-pending-action-card';
import { AiVisualGuideCard } from './ai-visual-guide-card';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiMessageBubbleProps {
  assistantName?: string;
  confirmingActionMessageId?: string | null;
  disabled?: boolean;
  isLatestAssistant?: boolean;
  isStreaming?: boolean;
  message: AiChatMessage;
  onConfirmAction?: (messageId: string, action: AiPendingAction) => void;
  onEditUserMessage?: (content: string) => void;
  onFeedback?: (messageId: string, rating: 'up' | 'down', comment?: string) => void;
  onFollowUp?: (prompt: string) => void;
  onNavigate?: () => void;
  onRegenerate?: () => void;
}

export function AiMessageBubble({
  assistantName = 'Trợ lý ảo KSTN',
  confirmingActionMessageId = null,
  disabled = false,
  isLatestAssistant = false,
  isStreaming = false,
  message,
  onConfirmAction,
  onEditUserMessage,
  onFeedback,
  onFollowUp,
  onNavigate,
  onRegenerate,
}: AiMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [showDownNote, setShowDownNote] = useState(false);
  const [downComment, setDownComment] = useState('');
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notification.error('Không thể sao chép nội dung');
    }
  };

  const canRate =
    Boolean(onFeedback) &&
    !isStreaming &&
    !message.id.startsWith('optimistic-') &&
    message.id !== 'streaming-active';

  const handleRate = (rating: 'up' | 'down') => {
    if (!canRate || !onFeedback) {
      return;
    }
    setShowDownNote(rating === 'down');
    onFeedback(message.id, rating);
  };

  const submitDownNote = () => {
    if (!onFeedback) {
      return;
    }
    onFeedback(message.id, 'down', downComment.trim() || undefined);
    setShowDownNote(false);
    setDownComment('');
    notification.success('Cảm ơn góp ý của bạn!');
  };

  if (isUser) {
    return (
      <div className="ai-msg-enter group flex flex-col items-end gap-1">
        <div className="bg-drive-blue-container/70 text-fg max-w-[85%] space-y-1.5 rounded-[20px] rounded-br-md px-3.5 py-2 text-[13.5px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {message.attachmentName && (
            <span className="bg-surface/75 text-drive-blue inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium">
              <ImageIcon className="size-3 shrink-0" />
              <span className="truncate">{message.attachmentName}</span>
            </span>
          )}
          <div>{message.content}</div>
        </div>
        <div className="flex items-center gap-0.5 pr-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
          {onEditUserMessage && !disabled && (
            <SimpleTooltip side="top" content="Chỉnh sửa & hỏi lại">
              <button
                type="button"
                onClick={() => onEditUserMessage(message.content)}
                aria-label="Chỉnh sửa câu hỏi này"
                className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex size-6 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
              >
                <Pencil className="size-3" />
              </button>
            </SimpleTooltip>
          )}
          <SimpleTooltip side="top" content={copied ? 'Đã sao chép' : 'Sao chép câu hỏi'}>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Sao chép câu hỏi"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex size-6 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
            </button>
          </SimpleTooltip>
        </div>
      </div>
    );
  }

  const citations = message.citations ?? [];
  const followUps = isLatestAssistant && !isStreaming ? (message.followUpPrompts ?? []) : [];

  return (
    <article className="ai-msg-enter group space-y-2">
      {/* Compact Editorial Assistant Header */}
      <div className="flex items-center gap-2">
        <AssistantRobotIcon className="size-5.5 shrink-0" />
        <span className="text-fg text-xs font-semibold">{assistantName}</span>
        {isStreaming ? (
          <span className="text-drive-blue text-[11px] font-medium">đang trả lời...</span>
        ) : (
          message.latencyMs &&
          message.latencyMs > 0 && (
            <span className="text-fg-subtle text-[10.5px] tabular-nums">
              {(message.latencyMs / 1000).toFixed(1)}s
            </span>
          )
        )}
      </div>

      {/* Full-Width Airy Editorial Body */}
      <div className="min-w-0 space-y-2.5">
        <div className="text-fg text-[13.5px] leading-[1.68]">
          <AiMarkdownContent content={message.content} onNavigate={onNavigate} />
          {isStreaming && (
            <span
              aria-hidden="true"
              className="ai-stream-caret bg-drive-blue ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 rounded-xs"
            />
          )}
        </div>

        {/* Source Citations */}
        {citations.length > 0 && !isStreaming && (
          <div className="flex flex-wrap items-center gap-1.5">
            {citations.slice(0, 3).map((cite) => (
              <span
                key={`${cite.source}-${cite.label}`}
                className="bg-surface-2/80 text-fg-subtle inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
              >
                <BookOpen className="text-drive-blue size-2.5 shrink-0" />
                <span className="max-w-[200px] truncate">{cite.label}</span>
              </span>
            ))}
          </div>
        )}

        {/* Interactive Visual Guide Card */}
        {message.visualGuide && !isStreaming && (
          <AiVisualGuideCard conversationId={message.conversationId} guide={message.visualGuide} />
        )}

        {/* Safe Human-in-the-Loop Personal Action Preview Card */}
        {message.pendingAction && !isStreaming && (
          <AiPendingActionCard
            action={message.pendingAction}
            isConfirming={confirmingActionMessageId === message.id}
            messageId={message.id}
            onConfirm={onConfirmAction}
          />
        )}

        {/* Understated Quick Navigation Pills */}
        {message.suggestedActions.length > 0 && !isStreaming && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {message.suggestedActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={onNavigate}
                className="bg-surface text-fg-muted hover:border-drive-blue/35 hover:bg-drive-blue-container/35 hover:text-drive-blue focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full border border-black/8 px-2.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 dark:border-white/10"
              >
                <span>{action.label}</span>
                <ArrowUpRight className="text-drive-blue size-3 shrink-0" />
              </Link>
            ))}
          </div>
        )}

        {/* Quiet Flush-Left Action Bar */}
        {!isStreaming && (
          <div
            className={`-ml-1.5 flex items-center gap-0.5 transition-opacity duration-150 ${
              isLatestAssistant || showDownNote || message.feedback
                ? 'opacity-100'
                : 'opacity-70 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100'
            }`}
          >
            <SimpleTooltip side="top" content={copied ? 'Đã sao chép' : 'Sao chép'}>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Sao chép câu trả lời"
                className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-600" />
                    <span className="text-emerald-600">Đã chép</span>
                  </>
                ) : (
                  <Copy className="size-3.5" />
                )}
              </button>
            </SimpleTooltip>

            {isLatestAssistant && onRegenerate && (
              <SimpleTooltip side="top" content="Tạo lại câu trả lời">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onRegenerate}
                  aria-label="Tạo lại câu trả lời"
                  className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </SimpleTooltip>
            )}

            {canRate && (
              <>
                <span aria-hidden="true" className="mx-1 h-3 w-px bg-black/10 dark:bg-white/12" />
                <SimpleTooltip side="top" content="Hữu ích">
                  <button
                    type="button"
                    onClick={() => handleRate('up')}
                    aria-label="Câu trả lời hữu ích"
                    aria-pressed={message.feedback?.rating === 'up'}
                    className={`focus-visible:ring-surface-tint/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                      message.feedback?.rating === 'up'
                        ? 'bg-emerald-500/15 text-emerald-600'
                        : 'text-fg-subtle hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <ThumbsUp className="size-3.5" />
                  </button>
                </SimpleTooltip>
                <SimpleTooltip side="top" content="Chưa chính xác">
                  <button
                    type="button"
                    onClick={() => handleRate('down')}
                    aria-label="Câu trả lời chưa chính xác"
                    aria-pressed={message.feedback?.rating === 'down'}
                    className={`focus-visible:ring-surface-tint/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                      message.feedback?.rating === 'down'
                        ? 'bg-danger-soft text-danger'
                        : 'text-fg-subtle hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <ThumbsDown className="size-3.5" />
                  </button>
                </SimpleTooltip>
              </>
            )}
          </div>
        )}

        {/* Optional Negative Feedback Note */}
        {showDownNote && (
          <div className="bg-surface-2/80 focus-within:border-drive-blue focus-within:bg-surface flex items-center gap-1.5 rounded-full border border-black/8 p-1 pl-3 transition-colors dark:border-white/10">
            <input
              type="text"
              value={downComment}
              onChange={(e) => setDownComment(e.target.value)}
              maxLength={300}
              placeholder="Góp ý ngắn để Trợ lý ảo trả lời tốt hơn..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitDownNote();
                }
              }}
              className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent py-1 text-xs outline-none"
            />
            <Button
              type="button"
              variant="drive-primary"
              size="xs"
              shape="pill"
              onClick={submitDownNote}
              className="h-7 px-3 text-[11px]"
            >
              Gửi
            </Button>
          </div>
        )}

        {/* Sleek Borderless Follow-Up List */}
        {followUps.length > 0 && onFollowUp && (
          <div className="border-t border-black/6 pt-2.5 dark:border-white/8">
            <p className="text-fg-subtle mb-1 text-[10.5px] font-semibold">Hỏi tiếp</p>
            <div className="flex flex-col">
              {followUps.slice(0, 2).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={disabled}
                  onClick={() => onFollowUp(prompt)}
                  className="group/fu text-fg-muted hover:bg-surface-2/75 hover:text-fg focus-visible:ring-surface-tint/40 -mx-2 flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-[12.5px] transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
                >
                  <span className="leading-snug">{prompt}</span>
                  <ArrowRight className="text-fg-subtle group-hover/fu:text-drive-blue size-3.5 shrink-0 transition-transform duration-150 group-hover/fu:translate-x-0.5" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
