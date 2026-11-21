'use client';

import { Send } from 'lucide-react';
import type { RefObject } from 'react';

import { Button } from '@/components/ui/button';

interface AiAssistantComposerProps {
  disabled: boolean;
  isStudent: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
}

export function AiAssistantComposer({
  disabled,
  isStudent,
  onChange,
  onSubmit,
  textareaRef,
  value,
}: AiAssistantComposerProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="border-line/70 bg-surface shrink-0 space-y-1.5 border-t p-3"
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
              onSubmit();
            }
          }}
          rows={2}
          maxLength={2000}
          readOnly={disabled}
          placeholder={
            isStudent
              ? 'Hỏi về đợt xét tuyển, hồ sơ, minh chứng, lớp KSTN...'
              : 'Hỏi về chấm điểm, bổ sung hồ sơ, mở đợt, xếp lớp...'
          }
          className={`text-fg placeholder:text-fg-subtle max-h-28 min-h-[2.25rem] min-w-0 flex-1 resize-none bg-transparent text-xs leading-relaxed outline-none ${disabled ? 'opacity-60' : ''}`}
        />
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
      </div>
      <p className="text-fg-subtle px-1 text-[10px]">
        Enter để gửi · Shift+Enter xuống dòng · Trợ lý chỉ đọc dữ liệu trong phạm vi quyền của bạn.
      </p>
    </form>
  );
}
