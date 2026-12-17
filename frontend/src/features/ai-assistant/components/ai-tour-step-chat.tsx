'use client';

import { ArrowUp, ArrowUpRight, RotateCcw, Sparkles, Square } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { getApiErrorMessage } from '@/lib/api-error';

import { useAiAssistantStore } from '../ai-assistant.store';
import type { AiStreamStatusEvent, AiSuggestedAction, AiVisualGuide, AiVisualStep } from '../types';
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

const QUICK_STEP_QUESTIONS = ['Bước này làm được gì?', 'Cần lưu ý gì ở bước này?'];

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
  const [streamStatus, setStreamStatus] = useState<AiStreamStatusEvent | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<FailedTourRequest | null>(null);

  const mountedRef = useRef(true);
  const threadRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { appendDelta, displayedText: streamingContent, flushAndClear } = useSmoothStreamText();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const sendMutation = useSendAiMessage({
    onDelta: (delta) => {
      if (!mountedRef.current) {
        return;
      }
      setStreamStatus(null);
      appendDelta(delta);
    },
    onStatus: (nextStatus) => {
      if (!mountedRef.current) {
        return;
      }
      setStreamStatus(nextStatus);
    },
  });

  const hasThread = messages.length > 0 || sendMutation.isPending || Boolean(errorText);

  useEffect(() => {
    if (!threadRef.current) {
      return;
    }
    threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages.length, streamingContent, sendMutation.isPending, errorText]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  };

  const submitQuestion = async (overrideText?: string, retry?: FailedTourRequest) => {
    if (sendMutation.isPending) {
      return;
    }

    const rawQuestion = (overrideText ?? stepQuestion).trim();
    if (!retry && !rawQuestion) {
      return;
    }

    const stepContext = `Bước ${step.stepNumber}/${activeTour.steps.length} "${step.title}" (${step.hotspotLabel}) trong "${activeTour.title}". Mô tả bước này: ${step.description}`;
    const prompt = retry?.prompt ?? `Về ${stepContext} Câu hỏi: ${rawQuestion}`;
    const displayText = retry?.displayText ?? rawQuestion;
    const clientMessageId = retry?.clientMessageId ?? crypto.randomUUID();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorText(null);
    setFailedRequest(null);
    setStreamStatus(null);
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
        signal: controller.signal,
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
      const isAborted =
        controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError');
      if (!mountedRef.current || isAborted) {
        return;
      }
      setFailedRequest({ clientMessageId, displayText, prompt });
      setErrorText(
        getApiErrorMessage(error, { fallback: 'Không thể kết nối Trợ lý ảo. Vui lòng thử lại.' }),
      );
    } finally {
      abortControllerRef.current = null;
      if (mountedRef.current) {
        setStreamStatus(null);
        flushAndClear();
      }
    }
  };

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
      {/* Quick 1-tap question chips before any inline chat */}
      {!hasThread && (
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_STEP_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void submitQuestion(q)}
              className="bg-surface-2/80 text-fg-muted hover:bg-drive-blue-container/60 hover:text-drive-blue-on-container focus-visible:ring-surface-tint/40 inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2"
            >
              <Sparkles className="text-drive-blue size-3 shrink-0" />
              <span>{q}</span>
            </button>
          ))}
        </div>
      )}

      {/* Single soft tonal thread well — zero nested boxes */}
      {hasThread && (
        <div
          ref={threadRef}
          aria-live="polite"
          className="bg-surface-2/65 max-h-[34vh] min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain rounded-2xl px-3.5 py-3"
        >
          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="ai-msg-enter flex justify-end">
                <div className="bg-drive-blue-container/75 text-fg max-w-[85%] rounded-2xl rounded-br-sm px-3 py-1.5 text-[12.5px] leading-relaxed break-words">
                  {msg.content}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="ai-msg-enter flex items-start gap-2.5">
                <AssistantRobotIcon className="mt-0.5 size-5 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2 pb-0.5">
                  <AiMarkdownContent
                    content={msg.content}
                    onNavigate={onNavigate}
                    className="text-[12.5px] leading-relaxed [&_h2]:text-[13px] [&_h3]:text-[13px] [&_h4]:text-[12.5px] [&_li]:text-[12.5px] [&_p]:text-[12.5px]"
                  />
                  {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.suggestedActions.map((action) => (
                        <Link
                          key={action.href}
                          href={action.href}
                          onClick={onNavigate}
                          className="bg-surface text-drive-blue hover:bg-drive-blue-container/60 focus-visible:ring-surface-tint/40 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-2xs transition-colors outline-none focus-visible:ring-2"
                        >
                          <span>{action.label}</span>
                          <ArrowUpRight className="size-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}

          {streamingContent && (
            <div className="ai-msg-enter flex items-start gap-2.5">
              <AssistantRobotIcon className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0 flex-1 pb-0.5">
                <AiMarkdownContent
                  content={streamingContent}
                  onNavigate={onNavigate}
                  className="text-[12.5px] leading-relaxed [&_h2]:text-[13px] [&_h3]:text-[13px] [&_h4]:text-[12.5px] [&_li]:text-[12.5px] [&_p]:text-[12.5px]"
                />
                <span
                  aria-hidden="true"
                  className="ai-stream-caret bg-drive-blue ml-0.5 inline-block h-3 w-1 translate-y-0.5 rounded-xs"
                />
              </div>
            </div>
          )}

          {sendMutation.isPending && !streamingContent && (
            <div className="ai-msg-enter flex items-center gap-2.5 py-0.5">
              <AssistantRobotIcon className="size-5 shrink-0" />
              <div className="text-fg-muted flex min-w-0 items-center gap-2 text-xs">
                <span className="bg-drive-blue size-1.5 shrink-0 animate-pulse rounded-full" />
                <span className="truncate">
                  {streamStatus?.label || 'Đang tìm hiểu bước này...'}
                </span>
              </div>
            </div>
          )}

          {errorText && (
            <DismissibleNotice
              role="alert"
              className="bg-danger-soft text-danger flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
            >
              <span className="min-w-0 flex-1">{errorText}</span>
              {failedRequest && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  shape="pill"
                  onClick={() => void submitQuestion(undefined, failedRequest)}
                  className="h-6 shrink-0 px-2.5 text-[11px]"
                >
                  <RotateCcw className="size-3" />
                  Thử lại
                </Button>
              )}
            </DismissibleNotice>
          )}
        </div>
      )}

      {/* Sleek Inline Pill Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion();
        }}
        className="bg-surface-2/75 focus-within:bg-surface focus-within:border-drive-blue focus-within:ring-drive-blue/15 flex shrink-0 items-center gap-1.5 rounded-full border border-black/8 py-1 pr-1 pl-3.5 transition-all focus-within:ring-3 dark:border-white/10"
      >
        <input
          type="text"
          aria-label="Hỏi Trợ lý ảo về bước này"
          value={stepQuestion}
          onChange={(e) => setStepQuestion(e.target.value)}
          readOnly={sendMutation.isPending}
          placeholder={messages.length > 0 ? 'Hỏi thêm về bước này...' : 'Hỏi nhanh về bước này...'}
          className={`text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent py-1 text-xs outline-none ${sendMutation.isPending ? 'opacity-60' : ''}`}
        />

        {sendMutation.isPending ? (
          <button
            type="button"
            onClick={handleStop}
            aria-label="Dừng trả lời"
            className="bg-danger/12 text-danger hover:bg-danger/20 focus-visible:ring-surface-tint/40 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <Square className="size-3 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!stepQuestion.trim()}
            aria-label="Gửi câu hỏi về bước này"
            className="bg-drive-blue text-drive-blue-on hover:bg-drive-blue-hover disabled:bg-surface-3 disabled:text-fg-subtle focus-visible:ring-surface-tint/40 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all outline-none focus-visible:ring-2 active:scale-95 disabled:cursor-not-allowed"
          >
            <ArrowUp className="size-3.5" />
          </button>
        )}
      </form>
    </div>
  );
}
