'use client';

import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Pencil,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { notification } from '@/lib/notification';

import type { AiChatMessage } from '../types';
import { AiMarkdownContent } from './ai-markdown-content';
import { AiVisualGuideCard } from './ai-visual-guide-card';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiMessageBubbleProps {
  assistantName?: string;
  disabled?: boolean;
  isLatestAssistant?: boolean;
  isStreaming?: boolean;
  message: AiChatMessage;
  onEditUserMessage?: (content: string) => void;
  onFeedback?: (messageId: string, rating: 'up' | 'down', comment?: string) => void;
  onFollowUp?: (prompt: string) => void;
  onNavigate?: () => void;
  onRegenerate?: () => void;
}

export function AiMessageBubble({
  assistantName = 'Trợ lý ảo KSTN',
  disabled = false,
  isLatestAssistant = false,
  isStreaming = false,
  message,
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
        <div className="bg-drive-blue-container/65 text-fg border-drive-blue/15 max-w-[88%] rounded-2xl rounded-br-xs border px-3.5 py-2.5 text-[13.5px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {message.content}
        </div>
        <div className="flex items-center gap-0.5 pr-1 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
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
    <article className="ai-msg-enter group space-y-2 py-0.5">
      {/* Compact Editorial Assistant Header */}
      <div className="flex items-center gap-2">
        <AssistantRobotIcon className="size-6 shrink-0" />
        <span className="text-fg text-xs font-semibold">{assistantName}</span>
        {isStreaming ? (
          <span className="text-drive-blue text-[11px] font-medium">đang trả lời...</span>
        ) : (
          message.latencyMs &&
          message.latencyMs > 0 && (
            <span className="text-fg-subtle text-[10px] tabular-nums">
              {(message.latencyMs / 1000).toFixed(1)}s
            </span>
          )
        )}
      </div>

      {/* Airy Full-Width Editorial Body */}
      <div className="min-w-0 space-y-2.5 pl-8">
        <div className="text-fg text-[13.5px] leading-[1.65]">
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
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {citations.slice(0, 3).map((cite) => (
              <span
                key={`${cite.source}-${cite.label}`}
                className="border-line/70 bg-drive-bg text-fg-subtle inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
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

        {/* Quick Navigation Pills */}
        {message.suggestedActions.length > 0 && !isStreaming && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {message.suggestedActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={onNavigate}
                className="bg-drive-blue-container/60 text-drive-blue-on-container hover:bg-drive-blue-container focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2"
              >
                <span>{action.label}</span>
                <ArrowUpRight className="size-3" />
              </Link>
            ))}
          </div>
        )}

        {/* Quiet Action Bar */}
        {!isStreaming && (
          <div
            className={`flex items-center gap-1 pt-0.5 transition-opacity duration-150 ${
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
                <span aria-hidden="true" className="bg-line/70 mx-0.5 h-3 w-px" />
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
          <div className="border-line bg-drive-bg flex items-center gap-1.5 rounded-2xl border p-1.5">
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
              className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent px-2.5 py-1 text-xs outline-none"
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

        {/* Contextual Follow-up Prompts */}
        {followUps.length > 0 && onFollowUp && (
          <div className="space-y-1.5 pt-1">
            <p className="text-fg-subtle text-[10px] font-semibold">Gợi ý hỏi tiếp</p>
            <div className="flex flex-col gap-1.5">
              {followUps.slice(0, 2).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={disabled}
                  onClick={() => onFollowUp(prompt)}
                  className="border-line/70 bg-drive-bg text-fg-muted hover:border-drive-blue/40 hover:bg-surface hover:text-fg focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all duration-150 outline-none focus-visible:ring-2 disabled:opacity-50"
                >
                  <Sparkles className="text-drive-blue size-3.5 shrink-0" />
                  <span className="leading-snug">{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
