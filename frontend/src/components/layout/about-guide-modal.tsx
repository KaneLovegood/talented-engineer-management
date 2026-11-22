'use client';

import { useQuery } from '@tanstack/react-query';
import { HelpCircle, Sparkles, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { openAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import { MarkdownViewer } from '@/features/system-config/components/markdown-viewer';
import { DEFAULT_SYSTEM_CONFIG } from '@/features/system-config/types/system-config.types';

interface AboutGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  roleCodes?: readonly RoleCode[];
}

export function AboutGuideModal({ isOpen, onClose, roleCodes }: AboutGuideModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const isStudent = roleCodes?.includes('STUDENT') ?? false;

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
    enabled: isOpen,
  });

  if (!mounted || !isOpen) {
    return null;
  }

  const guideContent = isStudent ? config.studentGuide : config.staffGuide;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-guide-title"
      className="animate-in fade-in fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs duration-200"
      onClick={onClose}
    >
      <div
        className="animate-in zoom-in-95 border-line bg-surface relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="border-line flex shrink-0 items-center justify-between border-b px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent/10 text-accent grid size-8 place-items-center rounded-lg">
              <HelpCircle className="size-4" />
            </div>
            <div>
              <h2 id="about-guide-title" className="text-sm font-bold text-slate-900">
                Hướng dẫn sử dụng hệ thống
              </h2>
              <p className="text-[11px] text-slate-500">
                {config.shortName || 'KSTN - IUH'} • Phiên bản 1.0
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="text-fg-muted hover:bg-surface-3 grid size-8 place-items-center rounded-lg transition-colors outline-none"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <MarkdownViewer content={guideContent} />
        </div>

        {/* Modal Footer */}
        <div className="border-line bg-surface-2/60 flex shrink-0 items-center justify-between border-t px-5 py-3">
          <p className="text-fg-subtle text-[11px]">
            Cần trợ giúp thêm? Liên hệ:{' '}
            <a href={`mailto:${config.contactEmail}`} className="text-accent hover:underline">
              {config.contactEmail}
            </a>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                openAiAssistant();
              }}
              className="bg-drive-blue-container text-drive-blue-on-container hover:bg-drive-blue-container-hover inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
            >
              <Sparkles className="size-3.5" />
              <span>Hỏi Trợ lý ảo</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="bg-surface-3 text-fg hover:bg-line/60 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
