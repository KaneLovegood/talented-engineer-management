'use client';

import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification } from '@/lib/notification';

import type { AiChatMessage } from '../types';
import { AiMarkdownContent } from './ai-markdown-content';
import { AiVisualGuideCard } from './ai-visual-guide-card';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiMessageBubbleProps {
  disabled?: boolean;
  isLatestAssistant?: boolean;
  isStreaming?: boolean;
  message: AiChatMessage;
  onFeedback?: (messageId: string, rating: 'up' | 'down', comment?: string) => void;
  onFollowUp?: (prompt: string) => void;
  onNavigate?: () => void;
  onRegenerate?: () => void;
}

export function AiMessageBubble({
  disabled = false,
  isLatestAssistant = false,
  isStreaming = false,
  message,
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
    if (rating === 'down') {
      setShowDownNote(true);
    } else {
      setShowDownNote(false);
    }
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
      <div className="flex justify-end">
        <div className="border-accent/20 bg-accent-soft text-fg max-w-[85%] rounded-2xl rounded-br-xs border px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap shadow-2xs">
          {message.content}
        </div>
      </div>
    );
  }

  const citations = message.citations ?? [];
  const followUps = isLatestAssistant && !isStreaming ? (message.followUpPrompts ?? []) : [];

  return (
    <div className="flex items-start gap-2.5">
      <div
        aria-hidden="true"
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl"
      >
        <AssistantRobotIcon className="size-6 shrink-0" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="border-line/70 bg-surface-2/70 text-fg rounded-2xl rounded-tl-xs border px-3.5 py-2.5">
          <AiMarkdownContent content={message.content} onNavigate={onNavigate} />

          {citations.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {citations.slice(0, 3).map((cite) => (
                <span
                  key={`${cite.source}-${cite.label}`}
                  className="border-line/70 bg-surface text-fg-subtle inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                >
                  <BookOpen className="size-2.5 shrink-0" />
                  <span className="max-w-[180px] truncate">{cite.label}</span>
                </span>
              ))}
            </div>
          )}

          {message.visualGuide && (
            <AiVisualGuideCard
              conversationId={message.conversationId}
              guide={message.visualGuide}
            />
          )}

          {message.suggestedActions.length > 0 && (
            <div className="border-line/60 mt-2.5 flex flex-wrap gap-1.5 border-t pt-2.5">
              {message.suggestedActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  onClick={onNavigate}
                  className="bg-accent-soft text-accent hover:bg-accent/15 focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2"
                >
                  <span>{action.label}</span>
                  <ArrowUpRight className="size-3" />
                </Link>
              ))}
            </div>
          )}
        </div>

        {followUps.length > 0 && onFollowUp && (
          <div className="flex flex-wrap gap-1.5 px-0.5">
            {followUps.slice(0, 2).map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={disabled}
                onClick={() => onFollowUp(prompt)}
                className="border-line/80 bg-surface text-fg-muted hover:border-drive-blue/50 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-left text-[11px] transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
              >
                <Sparkles className="text-drive-blue size-3 shrink-0" />
                <span className="line-clamp-1">{prompt}</span>
              </button>
            ))}
          </div>
        )}

        {showDownNote && (
          <div className="border-line bg-surface flex items-center gap-1.5 rounded-xl border p-1.5">
            <input
              type="text"
              value={downComment}
              onChange={(e) => setDownComment(e.target.value)}
              maxLength={300}
              placeholder="Góp ý ngắn để cải thiện câu trả lời (tùy chọn)..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitDownNote();
                }
              }}
              className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent px-2 py-0.5 text-[11px] outline-none"
            />
            <Button
              type="button"
              variant="drive-primary"
              size="xs"
              shape="pill"
              onClick={submitDownNote}
              className="h-6 px-2.5 text-[10px]"
            >
              Gửi
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-fg-subtle text-[10px]">
            Trợ lý ảo của hệ thống
            {message.latencyMs && message.latencyMs > 0
              ? ` · ${(message.latencyMs / 1000).toFixed(1)}s`
              : ''}
          </span>

          <div className="flex items-center gap-1">
            {canRate && (
              <>
                <button
                  type="button"
                  onClick={() => handleRate('up')}
                  aria-label="Câu trả lời hữu ích"
                  aria-pressed={message.feedback?.rating === 'up'}
                  className={`focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center rounded-full p-1 transition-colors outline-none focus-visible:ring-2 ${
                    message.feedback?.rating === 'up'
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : 'text-fg-subtle hover:text-fg'
                  }`}
                >
                  <ThumbsUp className="size-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('down')}
                  aria-label="Câu trả lời chưa chính xác"
                  aria-pressed={message.feedback?.rating === 'down'}
                  className={`focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center rounded-full p-1 transition-colors outline-none focus-visible:ring-2 ${
                    message.feedback?.rating === 'down'
                      ? 'bg-danger-soft text-danger'
                      : 'text-fg-subtle hover:text-fg'
                  }`}
                >
                  <ThumbsDown className="size-3" />
                </button>
              </>
            )}

            {isLatestAssistant && !isStreaming && onRegenerate && (
              <button
                type="button"
                disabled={disabled}
                onClick={onRegenerate}
                aria-label="Tạo lại câu trả lời"
                className="text-fg-subtle hover:text-fg focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:opacity-50"
              >
                <RotateCcw className="size-3" />
                <span>Tạo lại</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Sao chép câu trả lời"
              className="text-fg-subtle hover:text-fg focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium transition-colors outline-none focus-visible:ring-2"
            >
              {copied ? (
                <>
                  <Check className="size-3 text-emerald-600" />
                  <span className="text-emerald-600">Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  <span>Sao chép</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
