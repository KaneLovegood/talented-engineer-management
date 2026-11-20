'use client';

import { Expand, MapPin, Navigation, X } from 'lucide-react';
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
    <div className="border-line/80 bg-surface mt-2.5 space-y-2.5 rounded-xl border p-2.5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <MapPin className="text-drive-blue size-3.5 shrink-0" />
          <span className="text-fg truncate text-[11px] font-bold">
            Ảnh chụp giao diện & vị trí cần bấm
          </span>
        </div>

        {!imageError && (
          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            className="text-drive-blue hover:bg-drive-blue-container/60 focus-visible:ring-surface-tint/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors outline-none focus-visible:ring-2"
          >
            <Expand className="size-3" />
            <span>Phóng to</span>
          </button>
        )}
      </div>

      {/* Real Screenshot Captured from Main Interface */}
      {!imageError && (
        <button
          type="button"
          onClick={() => setIsZoomOpen(true)}
          aria-label={`Phóng to ảnh hướng dẫn: ${guide.title}`}
          className="border-line/80 bg-drive-bg group relative block w-full cursor-zoom-in overflow-hidden rounded-xl border focus-visible:ring-2 focus-visible:ring-[#0B57D0]/40 focus-visible:outline-none"
        >
          <img
            src={screenshotSrc}
            alt={`Ảnh chụp giao diện: ${guide.title}`}
            onError={() => setImageError(true)}
            className="block h-auto w-full object-cover transition-transform duration-200 group-hover:scale-[1.01]"
          />
          <span className="bg-surface/90 text-fg border-line/70 pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-xs backdrop-blur-xs">
            <Expand className="size-2.5" />
            Nhấn để phóng to
          </span>
        </button>
      )}

      {/* Clickable Step-by-Step Breadcrumb */}
      <div className="space-y-1">
        {guide.steps.map((step, index) => (
          <button
            key={step.stepNumber}
            type="button"
            onClick={() => startTour(guide, index, conversationId)}
            className="hover:bg-surface-2 focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1 text-left transition-colors outline-none focus-visible:ring-2"
          >
            <span className="bg-drive-blue-container text-drive-blue-on-container mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
              {step.stepNumber}
            </span>
            <span className="min-w-0 flex-1 text-[11px] leading-snug">
              <strong className="text-fg font-semibold">{step.hotspotLabel}:</strong>{' '}
              <span className="text-fg-muted">{step.title}</span>
            </span>
          </button>
        ))}
      </div>

      <Button
        type="button"
        variant="drive-primary"
        shape="pill"
        size="pill-sm"
        onClick={() => startTour(guide, 0, conversationId)}
        className="w-full"
      >
        <Navigation className="size-3.5" />
        <span>Chỉ đường trực tiếp trên giao diện</span>
      </Button>

      {isZoomOpen &&
        !imageError &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={guide.title}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
            onClick={() => setIsZoomOpen(false)}
          >
            <div
              className="border-line bg-surface flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="border-line flex items-center justify-between border-b px-4 py-3">
                <div className="min-w-0">
                  <h3 className="text-fg truncate text-sm font-bold">{guide.title}</h3>
                  <p className="text-fg-muted truncate text-xs">{guide.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(false)}
                  aria-label="Đóng ảnh hướng dẫn"
                  className="text-fg-muted hover:bg-surface-3 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
                <div className="border-line overflow-hidden rounded-xl border bg-slate-100 dark:bg-slate-900">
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
                      className="border-line/70 bg-drive-bg flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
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
