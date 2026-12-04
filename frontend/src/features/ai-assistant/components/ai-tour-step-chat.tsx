'use client';

import { ArrowUpRight, Loader2, RotateCcw, Send } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/api-error';

import { useAiAssistantStore } from '../ai-assistant.store';
import type { AiSuggestedAction, AiVisualGuide, AiVisualStep } from '../types';
import { useSendAiMessage } from '../use-ai-assistant';
import { useSmoothStreamText } from '../use-smooth-stream';
import { AiMarkdownContent } from './ai-markdown-content';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface InlineTourMessage {
  content: string;
  id: string;
  role: 'user' | 'assistant';
  suggestedActions?: AiSuggestedAction[];
}

interface FailedTourRequest {
  clientMessageId: string;
  displayText: string;
  prompt: string;
}

interface AiTourStepChatProps {
  activeTour: AiVisualGuide;
  onHasMessagesChange?: (hasMessages: boolean) => void;
  onNavigate: () => void;
  pathname: string;
  step: AiVisualStep;
}

export function AiTourStepChat({
  activeTour,
  onHasMessagesChange,
  onNavigate,
  pathname,
  step,
}: AiTourStepChatProps) {
  const activeConversationId = useAiAssistantStore((state) => state.activeConversationId);

  const [stepQuestion, setStepQuestion] = useState('');
  const [messages, setMessages] = useState<InlineTourMessage[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<FailedTourRequest | null>(null);

  const mountedRef = useRef(true);
  const threadRef = useRef<HTMLDivElement>(null);
  const { appendDelta, displayedText: streamingContent, flushAndClear } = useSmoothStreamText();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sendMutation = useSendAiMessage((delta) => {
    if (!mountedRef.current) {
      return;
    }
    appendDelta(delta);
  });

  const hasThread = messages.length > 0 || sendMutation.isPending || Boolean(errorText);

  useEffect(() => {
    if (!threadRef.current) {
      return;
    }
    threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages.length, streamingContent, sendMutation.isPending, errorText]);

  const submitQuestion = async (retry?: FailedTourRequest) => {
    if (sendMutation.isPending) {
      return;
    }

    const rawQuestion = stepQuestion.trim();
    const stepContext = `Bước ${step.stepNumber}/${activeTour.steps.length} "${step.title}" (${step.hotspotLabel}) trong "${activeTour.title}". Mô tả bước này: ${step.description}`;
    const prompt =
      retry?.prompt ??
      (rawQuestion
        ? `Về ${stepContext} Câu hỏi: ${rawQuestion}`
        : `Giải thích chi tiết cách làm đúng ở ${stepContext}`);
    const displayText =
      retry?.displayText ?? (rawQuestion || `Giải thích chi tiết bước "${step.title}"`);
    const clientMessageId = retry?.clientMessageId ?? crypto.randomUUID();

    setErrorText(null);
    setFailedRequest(null);
    flushAndClear();
    onHasMessagesChange?.(true);

    if (!retry) {
      setStepQuestion('');
      setMessages((prev) => [
        ...prev,
        { content: displayText, id: `tour-user-${clientMessageId}`, role: 'user' },
      ]);
    }

    try {
      const response = await sendMutation.mutateAsync({
        clientMessageId,
        content: prompt,
        conversationId: activeConversationId,
        currentPath: pathname,
      });
      if (!mountedRef.current) {
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          content: response.assistantMessage.content,
          id: response.assistantMessage.id,
          role: 'assistant',
          suggestedActions: response.assistantMessage.suggestedActions,
        },
      ]);
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }
      setFailedRequest({ clientMessageId, displayText, prompt });
      setErrorText(
        getApiErrorMessage(error, { fallback: 'Không thể kết nối Trợ lý ảo. Vui lòng thử lại.' }),
      );
    } finally {
      if (mountedRef.current) {
        flushAndClear();
      }
    }
  };

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2">
      {hasThread && (
        <div
          ref={threadRef}
          aria-live="polite"
          className="border-line/60 bg-surface-2/50 max-h-56 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-xl border p-2.5"
        >
          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="border-accent/20 bg-accent-soft text-fg max-w-[88%] rounded-2xl rounded-br-xs border px-2.5 py-1.5 text-xs leading-relaxed break-words">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-2">
                <div
                  aria-hidden="true"
                  className="mt-0.5 flex size-5 shrink-0 items-center justify-center"
                >
                  <AssistantRobotIcon className="size-4.5 shrink-0" />
                </div>
                <div className="border-line/70 bg-surface text-fg min-w-0 flex-1 rounded-2xl rounded-tl-xs border px-2.5 py-2">
                  <AiMarkdownContent
                    content={msg.content}
                    onNavigate={onNavigate}
                    className="text-xs [&_h2]:text-xs [&_h3]:text-xs [&_h4]:text-xs [&_li]:text-xs [&_p]:text-xs"
                  />
                  {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="border-line/60 mt-2 flex flex-wrap gap-1 border-t pt-2">
                      {msg.suggestedActions.map((action) => (
                        <Link
                          key={action.href}
                          href={action.href}
                          onClick={onNavigate}
                          className="bg-accent-soft text-accent hover:bg-accent/15 focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors outline-none focus-visible:ring-2"
                        >
                          <span>{action.label}</span>
                          <ArrowUpRight className="size-2.5" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}

          {streamingContent && (
            <div className="flex items-start gap-2">
              <div
                aria-hidden="true"
                className="mt-0.5 flex size-5 shrink-0 items-center justify-center"
              >
                <AssistantRobotIcon className="size-4.5 shrink-0" />
              </div>
              <div className="border-line/70 bg-surface text-fg min-w-0 flex-1 rounded-2xl rounded-tl-xs border px-2.5 py-2">
                <AiMarkdownContent
                  content={streamingContent}
                  onNavigate={onNavigate}
                  className="text-xs [&_h2]:text-xs [&_h3]:text-xs [&_h4]:text-xs [&_li]:text-xs [&_p]:text-xs"
                />
              </div>
            </div>
          )}

          {sendMutation.isPending && !streamingContent && (
            <div className="flex items-center gap-2">
              <AssistantRobotIcon className="size-4.5 shrink-0 animate-pulse" />
              <div className="border-line/70 bg-surface text-fg-muted inline-flex items-center gap-1.5 rounded-2xl rounded-tl-xs border px-2.5 py-1.5 text-[11px]">
                <Loader2 className="text-drive-blue size-3 animate-spin" />
                <span>Trợ lý ảo đang trả lời...</span>
              </div>
            </div>
          )}

          {errorText && (
            <div
              role="alert"
              className="border-danger/30 bg-danger-soft text-danger flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px]"
            >
              <span className="min-w-0 flex-1">{errorText}</span>
              {failedRequest && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  shape="pill"
                  onClick={() => void submitQuestion(failedRequest)}
                  className="h-6 shrink-0 px-2 text-[10px]"
                >
                  <RotateCcw className="size-2.5" />
                  Thử lại
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="border-line/60 bg-surface-2/70 focus-within:border-drive-blue focus-within:bg-surface focus-within:ring-drive-blue/20 shrink-0 rounded-xl border p-1.5 transition-colors focus-within:ring-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion();
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            aria-label="Hỏi Trợ lý ảo về bước này"
            value={stepQuestion}
            onChange={(e) => setStepQuestion(e.target.value)}
            disabled={sendMutation.isPending}
            placeholder={
              messages.length > 0
                ? 'Hỏi thêm về bước này...'
                : 'Chưa hiểu bước này? Hỏi Trợ lý ảo...'
            }
            className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent px-2 py-0.5 text-xs outline-none disabled:opacity-60"
          />
          <Button
            type="submit"
            variant="drive-primary"
            size="xs"
            shape="pill"
            disabled={sendMutation.isPending}
            className="h-6 shrink-0 px-2 text-[10px]"
          >
            {sendMutation.isPending ? (
              <Loader2 className="mr-1 size-2.5 animate-spin" />
            ) : (
              <Send className="mr-1 size-2.5" />
            )}
            Hỏi bước này
          </Button>
        </form>
      </div>
    </div>
  );
}
