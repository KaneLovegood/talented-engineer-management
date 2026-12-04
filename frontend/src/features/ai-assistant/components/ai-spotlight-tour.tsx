'use client';

import { ArrowLeft, ArrowRight, Check, Navigation, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

import { useAiAssistantStore } from '../ai-assistant.store';
import type { AiVisualStep } from '../types';
import { AiTourStepChat } from './ai-tour-step-chat';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface MeasuredRect {
  height: number;
  left: number;
  top: number;
  width: number;
}

function isElementVisible(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function findTargetElement(step: AiVisualStep): HTMLElement | null {
  if (step.selector) {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(step.selector));
    const visible = candidates.find(isElementVisible);
    if (visible) {
      return visible;
    }
  }

  if (step.textMatch) {
    const scope =
      step.targetArea === 'main'
        ? (document.querySelector('main') ?? document.body)
        : document.body;
    const lowerTarget = step.textMatch.toLowerCase();
    const controls = Array.from(
      scope.querySelectorAll<HTMLElement>('button, a, [role="tab"], [role="button"]'),
    );
    const matched = controls.find(
      (el) => isElementVisible(el) && (el.textContent ?? '').toLowerCase().includes(lowerTarget),
    );
    if (matched) {
      return matched;
    }
  }

  if (step.targetArea === 'sidebar') {
    const anyNavLink = Array.from(
      document.querySelectorAll<HTMLElement>(`nav a[href="${step.href}"]`),
    ).find(isElementVisible);
    if (anyNavLink) {
      return anyNavLink;
    }
    const mobileMenuBtn = document.querySelector<HTMLElement>(
      'button[aria-label="Mở menu điều hướng"]',
    );
    if (mobileMenuBtn && isElementVisible(mobileMenuBtn)) {
      return mobileMenuBtn;
    }
  }

  return null;
}

function computeCalloutPosition(
  rect: MeasuredRect | null,
  measuredCardHeight: number,
  hasInlineChat: boolean,
) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const cardWidth = Math.min(hasInlineChat ? 388 : 340, viewportW - 24);
  const cardHeight = Math.min(Math.max(measuredCardHeight, 220), viewportH - 24);

  if (!rect) {
    return {
      left: Math.max(12, Math.round((viewportW - cardWidth) / 2)),
      top: Math.max(12, Math.round((viewportH - cardHeight) / 2)),
      width: cardWidth,
    };
  }

  const spaceBelow = viewportH - (rect.top + rect.height);
  const spaceAbove = rect.top;
  const preferBelow = spaceBelow >= cardHeight + 16 || spaceBelow >= spaceAbove;
  const rawTop = preferBelow ? rect.top + rect.height + 14 : rect.top - cardHeight - 14;
  const top = Math.max(12, Math.min(Math.max(12, viewportH - cardHeight - 12), rawTop));
  const rawLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const left = Math.max(12, Math.min(Math.max(12, viewportW - cardWidth - 12), rawLeft));

  return { left, top, width: cardWidth };
}

export function AiSpotlightTour() {
  const pathname = usePathname();
  const router = useRouter();
  const activeTour = useAiAssistantStore((state) => state.activeTour);
  const tourStepIndex = useAiAssistantStore((state) => state.tourStepIndex);
  const nextTourStep = useAiAssistantStore((state) => state.nextTourStep);
  const prevTourStep = useAiAssistantStore((state) => state.prevTourStep);
  const stopTour = useAiAssistantStore((state) => state.stopTour);

  const calloutRef = useRef<HTMLDivElement>(null);
  const [expandedStepKey, setExpandedStepKey] = useState<string | null>(null);
  const [calloutHeight, setCalloutHeight] = useState(220);
  const [measurement, setMeasurement] = useState<{
    rect: MeasuredRect | null;
    stepKey: string;
  }>({ rect: null, stepKey: '' });

  const step = activeTour?.steps[tourStepIndex] ?? null;
  const stepKey = activeTour && step ? `${activeTour.topic}:${tourStepIndex}:${pathname}` : '';
  const hasInlineChat = expandedStepKey === stepKey;

  useEffect(() => {
    if (!activeTour || !step) {
      return;
    }

    const requiresRouteNav =
      step.targetArea === 'main' && step.href !== '/dashboard' && !pathname.startsWith(step.href);
    if (requiresRouteNav) {
      router.push(step.href);
    }

    let cancelled = false;
    let scrolledKey = '';

    const measure = () => {
      if (cancelled) {
        return;
      }
      const element = findTargetElement(step);
      if (!element) {
        setMeasurement({ rect: null, stepKey });
        return;
      }
      if (scrolledKey !== stepKey) {
        scrolledKey = stepKey;
        element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
      const r = element.getBoundingClientRect();
      setMeasurement({
        rect: {
          height: Math.round(r.height),
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
        },
        stepKey,
      });
    };

    let rafScheduled = false;
    const scheduleMeasure = () => {
      if (cancelled || rafScheduled) {
        return;
      }
      rafScheduled = true;
      window.requestAnimationFrame(() => {
        rafScheduled = false;
        measure();
      });
    };

    const rafId = window.requestAnimationFrame(measure);
    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style', 'aria-expanded', 'hidden'],
      childList: true,
      subtree: true,
    });
    const fallbackTimerId = window.setInterval(scheduleMeasure, 1000);
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.clearInterval(fallbackTimerId);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [activeTour, step, stepKey, pathname, router]);

  useEffect(() => {
    if (!activeTour) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      const isEditingInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (event.key === 'Escape') {
        stopTour(false);
      } else if (!isEditingInput && event.key === 'ArrowRight') {
        event.preventDefault();
        nextTourStep();
      } else if (!isEditingInput && event.key === 'ArrowLeft') {
        event.preventDefault();
        prevTourStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTour, nextTourStep, prevTourStep, stopTour]);

  useEffect(() => {
    const node = calloutRef.current;
    if (!activeTour || !node || typeof ResizeObserver === 'undefined') {
      return;
    }
    const updateHeight = () => {
      const nextHeight = Math.round(node.getBoundingClientRect().height);
      if (nextHeight > 0) {
        setCalloutHeight(nextHeight);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeTour, stepKey]);

  if (!activeTour || !step || typeof document === 'undefined') {
    return null;
  }

  const activeRect = measurement.stepKey === stepKey ? measurement.rect : null;
  const pad = 6;
  const paddedRect = activeRect
    ? {
        height: activeRect.height + pad * 2,
        left: Math.max(0, activeRect.left - pad),
        top: Math.max(0, activeRect.top - pad),
        width: activeRect.width + pad * 2,
      }
    : null;

  const calloutPos = computeCalloutPosition(paddedRect, calloutHeight, hasInlineChat);
  const isLastStep = tourStepIndex >= activeTour.steps.length - 1;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[120]"
      role="dialog"
      aria-label={step.title}
    >
      {/* 4-panel backdrop leaves real target element visible & interactive */}
      {paddedRect ? (
        <>
          <div
            className="pointer-events-auto fixed inset-x-0 top-0 bg-slate-950/45 transition-all"
            style={{ height: paddedRect.top }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed top-0 left-0 bg-slate-950/45 transition-all"
            style={{ height: paddedRect.height, top: paddedRect.top, width: paddedRect.left }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed right-0 bg-slate-950/45 transition-all"
            style={{
              height: paddedRect.height,
              left: paddedRect.left + paddedRect.width,
              top: paddedRect.top,
            }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed inset-x-0 bottom-0 bg-slate-950/45 transition-all"
            style={{ top: paddedRect.top + paddedRect.height }}
            onClick={() => stopTour(false)}
          />

          {/* Glowing Spotlight Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl border-2 border-[#0B57D0] ring-4 ring-[#0B57D0]/30 transition-all duration-200"
            style={{
              height: paddedRect.height,
              left: paddedRect.left,
              top: paddedRect.top,
              width: paddedRect.width,
            }}
          >
            <span className="bg-drive-blue text-drive-blue-on absolute -top-3 -left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-md">
              Bước {step.stepNumber}
            </span>
          </div>
        </>
      ) : (
        <div
          className="pointer-events-auto fixed inset-0 bg-slate-950/45"
          onClick={() => stopTour(false)}
        />
      )}

      {/* Floating Tour Callout Card */}
      <div
        ref={calloutRef}
        className="border-line/80 bg-surface pointer-events-auto fixed flex max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-[24px] border shadow-2xl transition-all duration-200"
        style={{
          left: calloutPos.left,
          top: calloutPos.top,
          width: calloutPos.width,
        }}
      >
        {/* Top Step Progress Strip */}
        <div className="bg-surface-2 h-1 w-full shrink-0 overflow-hidden" aria-hidden="true">
          <div
            className="bg-drive-blue h-full transition-all duration-300 ease-out"
            style={{
              width: `${Math.round(((tourStepIndex + 1) / Math.max(1, activeTour.steps.length)) * 100)}%`,
            }}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col p-4">
          <div className="flex shrink-0 items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                <Navigation className="size-3" />
                Bước {tourStepIndex + 1} / {activeTour.steps.length}
              </span>
              <span className="text-fg-subtle truncate text-[11px] font-medium">
                {step.hotspotLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => stopTour(false)}
              aria-label="Thoát chỉ đường"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <h3 className="text-fg mt-2.5 text-sm font-bold tracking-tight">{step.title}</h3>
          <p className="text-fg-muted mt-1 text-xs leading-relaxed">{step.description}</p>

          {!paddedRect && (
            <p className="text-fg-subtle bg-drive-bg border-line/60 mt-2 rounded-xl border px-2.5 py-1.5 text-[11px]">
              Gợi ý: Nếu chưa thấy nút trên màn hình này, bạn có thể nhấn &quot;Đi tới trang&quot;
              hoặc mở mục menu tương ứng.
            </p>
          )}

          {/* In-tour interactive ask & inline answer box */}
          <AiTourStepChat
            key={stepKey}
            activeTour={activeTour}
            step={step}
            pathname={pathname}
            onNavigate={() => stopTour(false)}
            onHasMessagesChange={(hasMsgs) => {
              if (hasMsgs) {
                setExpandedStepKey(stepKey);
              }
            }}
          />

          <div className="mt-3.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="drive-ghost"
                size="xs"
                shape="pill"
                onClick={() => stopTour(true)}
              >
                <AssistantRobotIcon className="size-3.5" />
                Về Trợ lý ảo
              </Button>
              {!pathname.startsWith(step.href) && (
                <Button
                  type="button"
                  variant="drive-outline"
                  size="xs"
                  shape="pill"
                  onClick={() => router.push(step.href)}
                >
                  Đi tới trang
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {tourStepIndex > 0 && (
                <Button
                  type="button"
                  variant="drive-outline"
                  size="xs"
                  shape="pill"
                  onClick={prevTourStep}
                >
                  <ArrowLeft className="size-3" />
                  Trước
                </Button>
              )}
              <Button
                type="button"
                variant="drive-primary"
                size="xs"
                shape="pill"
                onClick={() => {
                  if (isLastStep) {
                    stopTour(false);
                  } else {
                    nextTourStep();
                  }
                }}
              >
                {isLastStep ? (
                  <>
                    <Check className="size-3" />
                    Hoàn tất
                  </>
                ) : (
                  <>
                    Tiếp theo
                    <ArrowRight className="size-3" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
