'use client';

import { ChevronRight, Expand, MapPin, Navigation, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

import { useAiAssistantStore } from '../ai-assistant.store';
import type { AiVisualGuide } from '../types';

interface AiVisualGuideCardProps {
  conversationId?: string;
  guide: AiVisualGuide;
}

export function AiVisualGuideCard({ conversationId, guide }: AiVisualGuideCardProps) {
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const startTour = useAiAssistantStore((state) => state.startTour);

  const screenshotSrc = `/ai-guides/${encodeURIComponent(guide.diagramId)}.png`;

  useEffect(() => {
    if (!isZoomOpen) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsZoomOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isZoomOpen]);

  return (
    <div className="bg-surface-2/65 space-y-2.5 rounded-2xl p-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="bg-drive-blue-container/70 text-drive-blue flex size-6 shrink-0 items-center justify-center rounded-lg">
            <MapPin className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-fg truncate text-xs font-bold">{guide.title}</p>
            <p className="text-fg-subtle text-[10px]">
              {guide.steps.length} bước thao tác trực quan
            </p>
          </div>
        </div>

        {!imageError && (
          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            aria-label="Phóng to ảnh minh họa"
            className="text-drive-blue hover:bg-drive-blue-container/60 focus-visible:ring-surface-tint/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition-colors outline-none focus-visible:ring-2"
          >
            <Expand className="size-3" />
            <span>Phóng to</span>
          </button>
        )}
      </div>

      {/* Compact Visual Preview */}
      {!imageError && (
        <button
          type="button"
          onClick={() => setIsZoomOpen(true)}
          aria-label={`Phóng to ảnh hướng dẫn: ${guide.title}`}
          className="bg-surface group relative block w-full cursor-zoom-in overflow-hidden rounded-xl border border-black/8 focus-visible:ring-2 focus-visible:ring-[#0B57D0]/40 focus-visible:outline-none dark:border-white/10"
        >
          <img
            src={screenshotSrc}
            alt={`Ảnh chụp giao diện: ${guide.title}`}
            onError={() => setImageError(true)}
            className="block max-h-40 w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </button>
      )}

      {/* Interactive Vertical Stepper */}
      <div className="bg-surface divide-y divide-black/6 rounded-xl dark:divide-white/8">
        {guide.steps.map((step, index) => (
          <button
            key={step.stepNumber}
            type="button"
            onClick={() => startTour(guide, index, conversationId)}
            className="group hover:bg-surface-2/65 focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left transition-colors outline-none first:rounded-t-xl last:rounded-b-xl focus-visible:ring-2"
          >
            <span className="bg-drive-blue-container/80 text-drive-blue-on-container flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
              {step.stepNumber}
            </span>
            <span className="min-w-0 flex-1 text-[11.5px] leading-snug">
              <strong className="text-fg font-semibold">{step.hotspotLabel}</strong>
              <span className="text-fg-muted"> — {step.title}</span>
            </span>
            <ChevronRight className="text-fg-subtle group-hover:text-drive-blue size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>

      <Button
        type="button"
        variant="drive-primary"
        shape="pill"
        size="sm"
        onClick={() => startTour(guide, 0, conversationId)}
        className="h-8.5 w-full text-xs font-semibold"
      >
        <Navigation className="size-3.5" />
        <span>Chỉ đường trực tiếp trên giao diện</span>
      </Button>

      {isZoomOpen &&
        !imageError &&
        createPortal(
          <div
            data-ai-assistant-overlay="true"
            role="dialog"
            aria-modal="true"
            aria-label={guide.title}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
            onClick={() => setIsZoomOpen(false)}
          >
            <div
              className="bg-surface flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-black/10 shadow-2xl dark:border-white/12"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-black/8 px-5 py-3.5 dark:border-white/10">
                <div className="min-w-0">
                  <h3 className="text-fg truncate text-sm font-bold">{guide.title}</h3>
                  <p className="text-fg-muted truncate text-xs">{guide.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(false)}
                  aria-label="Đóng ảnh hướng dẫn"
                  className="text-fg-muted hover:bg-surface-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
                <div className="overflow-hidden rounded-xl border border-black/8 bg-slate-100 dark:border-white/10 dark:bg-slate-900">
                  <img
                    src={screenshotSrc}
                    alt={`Ảnh chụp giao diện chi tiết: ${guide.title}`}
                    className="block h-auto w-full"
                  />
                </div>

                <div className="space-y-2">
                  {guide.steps.map((step, index) => (
                    <div
                      key={step.stepNumber}
                      className="bg-surface-2/70 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="bg-drive-blue text-drive-blue-on mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                          {step.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="text-fg text-xs font-bold">{step.title}</p>
                          <p className="text-fg-muted mt-0.5 text-xs leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="drive-tonal"
                        shape="pill"
                        size="sm"
                        onClick={() => {
                          setIsZoomOpen(false);
                          startTour(guide, index, conversationId);
                        }}
                      >
                        Chỉ đường bước này
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
