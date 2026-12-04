'use client';

import { Plug, RotateCcw, Save, X } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

import type { AssistantConfig } from '../../types/system-config.types';
import { AssistantProvidersTab } from './assistant-providers-tab';

interface AssistantProvidersModalProps {
  config: AssistantConfig;
  isDirty: boolean;
  isOpen: boolean;
  isSaving: boolean;
  onChange: (patch: Partial<AssistantConfig>) => void;
  onClose: () => void;
  onReset: () => void;
  onSave: () => void;
}

export function AssistantProvidersModal({
  config,
  isDirty,
  isOpen,
  isSaving,
  onChange,
  onClose,
  onReset,
  onSave,
}: AssistantProvidersModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kết nối API và điều phối Trợ lý ảo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="border-line bg-bg flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border shadow-2xl">
        {/* Modal Header */}
        <div className="border-line bg-surface flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="bg-accent-soft text-accent flex size-9 shrink-0 items-center justify-center rounded-xl">
              <Plug className="size-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-fg truncate text-sm font-bold sm:text-base">
                Kết nối API & Điều phối AI
              </h2>
              <p className="text-fg-muted truncate text-xs">
                Gắn API OpenRouter, Gemini, Groq, OpenAI hoặc Ollama và điều chỉnh chiến lược điều
                phối.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Đóng cửa sổ cấu hình API"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-50"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Scrollable Studio Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <AssistantProvidersTab config={config} isDirty={isDirty} onChange={onChange} />
        </div>

        {/* Sticky Footer */}
        <div className="border-line bg-surface flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5">
          <p className="text-fg-muted text-xs">
            {isDirty
              ? 'Có thay đổi cấu hình API / điều phối chưa lưu.'
              : 'Mọi thay đổi đã được đồng bộ với máy chủ.'}
          </p>
          <div className="flex items-center gap-2">
            {isDirty && (
              <Button
                type="button"
                variant="drive-outline"
                size="pill-sm"
                shape="pill"
                onClick={onReset}
                disabled={isSaving}
              >
                <RotateCcw className="size-3.5" />
                <span>Hoàn tác</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="pill-sm"
              shape="pill"
              onClick={onClose}
              disabled={isSaving}
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="drive-primary"
              size="pill-sm"
              shape="pill"
              onClick={onSave}
              disabled={!isDirty || isSaving}
            >
              <Save className="size-3.5" />
              <span>{isSaving ? 'Đang lưu...' : 'Lưu cấu hình'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
