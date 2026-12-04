'use client';

import {
  ArrowUp,
  Award,
  CalendarClock,
  ClipboardCheck,
  Compass,
  Layers,
  Slash,
  Square,
  Trophy,
} from 'lucide-react';
import { type RefObject, useEffect, useMemo, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

import { type AiSlashCommand, getSlashCommands } from '../ai-quick-commands.data';

interface AiAssistantComposerProps {
  disabled: boolean;
  isStudent: boolean;
  lastUserQuestion?: string | null;
  onChange: (value: string) => void;
  onSelectCommand: (prompt: string) => void;
  onStop?: () => void;
  onSubmit: () => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
}

const MAX_LENGTH = 2000;

function CommandIcon({ iconKey }: { iconKey: AiSlashCommand['iconKey'] }) {
  switch (iconKey) {
    case 'application':
      return <ClipboardCheck className="size-3.5" />;
    case 'cycle':
      return <Layers className="size-3.5" />;
    case 'score':
      return <Award className="size-3.5" />;
    case 'calendar':
      return <CalendarClock className="size-3.5" />;
    case 'warehouse':
      return <Trophy className="size-3.5" />;
    default:
      return <Compass className="size-3.5" />;
  }
}

export function AiAssistantComposer({
  disabled,
  isStudent,
  lastUserQuestion,
  onChange,
  onSelectCommand,
  onStop,
  onSubmit,
  textareaRef,
  value,
}: AiAssistantComposerProps) {
  const [manualMenuOpen, setManualMenuOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const allCommands = useMemo(() => getSlashCommands(isStudent), [isStudent]);
  const slashFilter = value.startsWith('/') ? value.slice(1).trim().toLowerCase() : null;
  const isSlashMenuOpen = !disabled && (slashFilter !== null || manualMenuOpen);

  const filteredCommands = useMemo(() => {
    if (!slashFilter) {
      return allCommands;
    }
    return allCommands.filter(
      (cmd) =>
        cmd.command.slice(1).includes(slashFilter) ||
        cmd.label.toLowerCase().includes(slashFilter) ||
        cmd.description.toLowerCase().includes(slashFilter),
    );
  }, [allCommands, slashFilter]);

  const safeSelectedIndex =
    filteredCommands.length > 0 ? Math.min(selectedIndex, filteredCommands.length - 1) : 0;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [value, textareaRef]);

  const applyCommand = (cmd: AiSlashCommand) => {
    setManualMenuOpen(false);
    setSelectedIndex(0);
    onChange('');
    onSelectCommand(cmd.prompt);
  };

  const showCounter = value.length >= 1500;

  return (
    <div className="bg-surface relative shrink-0 px-3.5 pt-1 pb-3.5">
      {/* Floating Slash-Command Menu */}
      {isSlashMenuOpen && filteredCommands.length > 0 && (
        <div
          role="listbox"
          aria-label="Lệnh nhanh Trợ lý ảo"
          className="bg-surface ai-msg-enter absolute right-3.5 bottom-full left-3.5 z-20 mb-2 overflow-hidden rounded-2xl border border-black/8 p-1.5 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.18)] dark:border-white/10"
        >
          <div className="text-fg-subtle flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold">
            <span>Lệnh nhanh KSTN</span>
            <span>Enter để gửi · Esc đóng</span>
          </div>
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.command}
                type="button"
                role="option"
                aria-selected={idx === safeSelectedIndex}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => applyCommand(cmd)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  idx === safeSelectedIndex ? 'bg-drive-blue-container/60' : 'hover:bg-surface-2'
                }`}
              >
                <span className="bg-drive-blue-container/70 text-drive-blue flex size-7 shrink-0 items-center justify-center rounded-lg">
                  <CommandIcon iconKey={cmd.iconKey} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-drive-blue font-mono text-[11px] font-bold">
                      {cmd.command}
                    </span>
                    <span className="text-fg truncate text-xs font-semibold">{cmd.label}</span>
                  </div>
                  <p className="text-fg-muted truncate text-[11px]">{cmd.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled) {
            setManualMenuOpen(false);
            onSubmit();
          }
        }}
      >
        <div className="bg-surface-2/75 focus-within:border-drive-blue/70 focus-within:bg-surface focus-within:ring-drive-blue/12 flex items-end gap-1.5 rounded-[22px] border border-black/8 px-2 py-1.5 transition-all duration-150 focus-within:shadow-xs focus-within:ring-3 dark:border-white/10">
          <SimpleTooltip side="top" content="Lệnh nhanh (/)">
            <button
              type="button"
              disabled={disabled}
              aria-label="Mở danh sách lệnh nhanh"
              aria-expanded={isSlashMenuOpen}
              onClick={() => {
                setManualMenuOpen((prev) => !prev);
                textareaRef.current?.focus();
              }}
              className={`focus-visible:ring-surface-tint/40 mb-0.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:opacity-40 ${
                isSlashMenuOpen
                  ? 'bg-drive-blue-container text-drive-blue-on-container'
                  : 'text-fg-subtle hover:bg-surface-3/60 hover:text-drive-blue'
              }`}
            >
              <Slash className="size-3.5" />
            </button>
          </SimpleTooltip>

          <textarea
            ref={textareaRef}
            aria-label="Nhập câu hỏi cho Trợ lý ảo"
            aria-busy={disabled}
            value={value}
            onChange={(e) => {
              setSelectedIndex(0);
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (isSlashMenuOpen && filteredCommands.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedIndex((prev) => (prev + 1) % filteredCommands.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedIndex(
                    (prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length,
                  );
                  return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                  e.preventDefault();
                  const chosen = filteredCommands[safeSelectedIndex];
                  if (chosen) {
                    applyCommand(chosen);
                  }
                  return;
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setManualMenuOpen(false);
                  if (slashFilter !== null) {
                    onChange('');
                  }
                  return;
                }
              }

              if (e.key === 'ArrowUp' && !value && lastUserQuestion && !disabled) {
                e.preventDefault();
                onChange(lastUserQuestion);
                return;
              }

              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!disabled) {
                  setManualMenuOpen(false);
                  onSubmit();
                }
              }
            }}
            rows={1}
            maxLength={MAX_LENGTH}
            readOnly={disabled}
            placeholder={
              isStudent
                ? 'Hỏi Trợ lý ảo hoặc gõ / để chọn lệnh nhanh...'
                : 'Hỏi nghiệp vụ KSTN hoặc gõ / để tra nhanh...'
            }
            className={`text-fg placeholder:text-fg-subtle max-h-32 min-h-[2rem] min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-relaxed outline-none ${disabled ? 'opacity-60' : ''}`}
          />

          {disabled && onStop ? (
            <SimpleTooltip side="top" content="Dừng trả lời">
              <button
                type="button"
                aria-label="Dừng tạo câu trả lời"
                onClick={onStop}
                className="bg-danger/12 text-danger hover:bg-danger/20 focus-visible:ring-surface-tint/40 mb-0.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
              >
                <Square className="size-3.5 fill-current" />
              </button>
            </SimpleTooltip>
          ) : (
            <button
              type="submit"
              aria-label="Gửi câu hỏi"
              disabled={!value.trim() || disabled}
              className="bg-drive-blue text-drive-blue-on hover:bg-drive-blue-hover disabled:bg-surface-3/85 disabled:text-fg-subtle focus-visible:ring-surface-tint/40 mb-0.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-2xs transition-all outline-none focus-visible:ring-2 active:scale-95 disabled:cursor-not-allowed disabled:shadow-none"
            >
              <ArrowUp className="size-4" />
            </button>
          )}
        </div>

        {showCounter && (
          <p className="text-fg-subtle mt-1 pr-3 text-right text-[10px] tabular-nums">
            {value.length}/{MAX_LENGTH} ký tự
          </p>
        )}
      </form>
    </div>
  );
}
