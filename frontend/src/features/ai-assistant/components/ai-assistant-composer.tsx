'use client';

import { Send, Square } from 'lucide-react';
import { type RefObject, useEffect } from 'react';

import { Button } from '@/components/ui/button';

interface AiAssistantComposerProps {
  disabled: boolean;
  isStudent: boolean;
  onChange: (value: string) => void;
  onStop?: () => void;
  onSubmit: () => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
}

const MAX_LENGTH = 2000;

export function AiAssistantComposer({
  disabled,
  isStudent,
  onChange,
  onStop,
  onSubmit,
  textareaRef,
  value,
}: AiAssistantComposerProps) {
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value, textareaRef]);

  const showCounter = value.length >= 1500;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled) {
          onSubmit();
        }
      }}
      className="border-line/70 bg-surface shrink-0 border-t p-3"
    >
      <div className="border-line bg-surface-2/60 focus-within:border-drive-blue focus-within:bg-surface focus-within:ring-drive-blue/20 flex items-end gap-2 rounded-2xl border px-3 py-2 transition-all focus-within:ring-2">
        <textarea
          ref={textareaRef}
          aria-label="Nhập câu hỏi cho Trợ lý ảo"
          aria-busy={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!disabled) {
                onSubmit();
              }
            }
          }}
          rows={1}
          maxLength={MAX_LENGTH}
          readOnly={disabled}
          placeholder={
            isStudent
              ? 'Hỏi về đợt tuyển, tiêu chí, ước tính điểm, hồ sơ, lịch...'
              : 'Hỏi về hồ sơ chờ duyệt, tiêu chí, mở đợt, lịch xét duyệt...'
          }
          className={`text-fg placeholder:text-fg-subtle max-h-30 min-h-[2.25rem] min-w-0 flex-1 resize-none bg-transparent py-1 text-xs leading-relaxed outline-none ${disabled ? 'opacity-60' : ''}`}
        />

        {disabled && onStop ? (
          <Button
            type="button"
            variant="destructive"
            shape="pill"
            size="icon"
            aria-label="Dừng tạo câu trả lời"
            onClick={onStop}
            className="size-9 shrink-0"
          >
            <Square className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            variant="drive-primary"
            shape="pill"
            size="icon"
            aria-label="Gửi câu hỏi"
            disabled={!value.trim() || disabled}
            className="size-9 shrink-0"
          >
            <Send className="size-4" />
          </Button>
        )}
      </div>

      {showCounter && (
        <p className="text-fg-subtle mt-1 pr-2 text-right text-[10px]">
          {value.length}/{MAX_LENGTH} ký tự
        </p>
      )}
    </form>
  );
}
