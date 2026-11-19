'use client';

import { ArrowUpRight, Check, Copy, Sparkles, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { notification } from '@/lib/notification';

import type { AiChatMessage } from '../types';
import { AiMarkdownContent } from './ai-markdown-content';
import { AiVisualGuideCard } from './ai-visual-guide-card';

const TOOL_LABELS: Record<string, string> = {
  get_app_navigation_guide: 'Hướng dẫn thao tác',
  get_my_profile_and_permissions: 'Quyền tài khoản',
  get_staff_workspace_overview: 'Tổng quan xét duyệt',
  get_student_status: 'Hồ sơ & đợt tuyển',
  get_system_guide_and_rules: 'Quy định hệ thống',
  search_knowledge_base: 'Tài liệu nghiệp vụ KSTN',
};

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
        <div className="bg-drive-blue text-drive-blue-on max-w-[85%] rounded-2xl rounded-br-xs px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap shadow-2xs">
          {message.content}
        </div>
      </div>
    );
  }

  const toolNames = Array.from(
    new Set(message.toolsUsed.map((name) => TOOL_LABELS[name] ?? name)),
  );

  return (
    <div className="flex items-start gap-2.5">
      <div
        aria-hidden="true"
        className="bg-drive-blue-container text-drive-blue-on-container mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl"
      >
        <Sparkles className="size-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="border-line/70 bg-surface-2/60 rounded-2xl rounded-tl-xs border px-3.5 py-2.5">
          {toolNames.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <span className="text-fg-subtle inline-flex items-center gap-1 text-[10px] font-semibold">
                <Wrench className="size-2.5" />
                Đã tra cứu:
              </span>
              {toolNames.map((label) => (
                <span
                  key={label}
                  className="bg-surface border-line/70 text-fg-muted rounded-full border px-2 py-0.5 text-[10px] font-medium"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          <AiMarkdownContent content={message.content} onNavigate={onNavigate} />

          {message.visualGuide && <AiVisualGuideCard guide={message.visualGuide} />}

          {message.suggestedActions.length > 0 && (
            <div className="border-line/60 mt-2.5 flex flex-wrap gap-1.5 border-t pt-2.5">
              {message.suggestedActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  onClick={onNavigate}
                  className="bg-drive-blue-container text-drive-blue-on-container hover:bg-drive-blue-container-hover focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2"
                >
                  <span>{action.label}</span>
                  <ArrowUpRight className="size-3" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="text-fg-subtle text-[10px]">
            {message.model === 'kstn-grounded-agent'
              ? 'Tra cứu nội bộ KSTN'
              : message.model || 'Trợ lý AI KSTN'}
          </span>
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
