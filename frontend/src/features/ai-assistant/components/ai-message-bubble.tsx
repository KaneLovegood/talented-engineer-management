'use client';

import { ArrowUpRight, Check, Copy } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { notification } from '@/lib/notification';

import type { AiChatMessage } from '../types';
import { AiMarkdownContent } from './ai-markdown-content';
import { AiVisualGuideCard } from './ai-visual-guide-card';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface AiMessageBubbleProps {
  message: AiChatMessage;
  onNavigate?: () => void;
}

export function AiMessageBubble({ message, onNavigate }: AiMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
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

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="border-accent/20 bg-accent-soft text-fg max-w-[85%] rounded-2xl rounded-br-xs border px-3.5 py-2.5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap shadow-2xs">
          {message.content}
        </div>
      </div>
    );
  }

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

        <div className="flex items-center justify-between px-1">
          <span className="text-fg-subtle text-[10px]">Trợ lý ảo của hệ thống</span>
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
  );
}
