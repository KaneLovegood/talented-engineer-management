'use client';

import { ArrowLeft, ArrowRight, Check, Navigation, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { findTargetElement, matchesTourRoute } from '../lib/tour-target';
import type { AiVisualStep } from '../types';
import { AiTourFormButton } from './ai-tour-form-button';
import { AiTourStepChat } from './ai-tour-step-chat';
import { AssistantRobotIcon } from './assistant-robot-icon';

interface MeasuredRect {
  height: number;
  left: number;
  top: number;
  width: number;
}

function computeCalloutPosition(
  rect: MeasuredRect | null,
  measuredCardHeight: number,
  hasInlineChat: boolean,
) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 768;
  const cardWidth = Math.min(hasInlineChat ? 424 : 356, viewportW - 24);
  const cardHeight = Math.min(Math.max(measuredCardHeight, 220), viewportH - 24);

  if (!rect) {
    return {
      left: Math.max(12, viewportW - cardWidth - 12),
      top: Math.max(12, viewportH - cardHeight - 12),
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

  const tourTabId = useAiAssistantStore((state) => state.tourTabId);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const initializedTab = useRef<string | null>(null);
  const navigatedStep = useRef<AiVisualStep | null>(null);

  const calloutRef = useRef<HTMLDivElement>(null);
  const [expandedStepKey, setExpandedStepKey] = useState<string | null>(null);
  const [calloutHeight, setCalloutHeight] = useState(220);
  const [measurement, setMeasurement] = useState<{
    rect: MeasuredRect | null;
    stepKey: string;
  }>({ rect: null, stepKey: '' });

  const step = activeTour?.steps[tourStepIndex] ?? null;
  const stepKey =
    activeTour && step ? `${tourTabId}:${activeTour.topic}:${tourStepIndex}:${pathname}` : '';
  const hasInlineChat = expandedStepKey === stepKey;

  useEffect(() => {
    if (!activeTour || !step) {
      return;
    }

    if (activeTabId !== tourTabId) {
      stopTour(false);
      return;
    }
    if (initializedTab.current !== tourTabId) {
      initializedTab.current = tourTabId;
      navigatedStep.current = step;
      if (step.navigation !== 'manual' && !matchesTourRoute(pathname, step.href)) {
        router.push(step.href);
      }
    }
    if (navigatedStep.current !== step) {
      navigatedStep.current = step;
      if (step.navigation !== 'manual' && !matchesTourRoute(pathname, step.href)) {
        router.push(step.href);
        return;
      }
    }

    let cancelled = false;
    let scrolledKey = '';
    let observedTarget: HTMLElement | null = null;
    let resizeObserver: ResizeObserver | null = null;

    const measure = () => {
      if (cancelled) {
        return;
      }
      const onRoute = step.targetArea !== 'main' || matchesTourRoute(pathname, step.href);
      const element = onRoute ? findTargetElement(step) : null;
      if (element !== observedTarget) {
        resizeObserver?.disconnect();
        observedTarget = element;
        if (element) {
          resizeObserver?.observe(element);
        }
      }
      if (!element) {
        setMeasurement((previous) =>
          previous.stepKey === stepKey && !previous.rect ? previous : { rect: null, stepKey },
        );
        return;
      }
      if (scrolledKey !== stepKey) {
        scrolledKey = stepKey;
        element.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
          block: 'center',
          inline: 'nearest',
        });
      }
      const r = element.getBoundingClientRect();
      const nextMeasurement = {
        rect: {
          height: Math.round(r.height),
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
        },
        stepKey,
      };
      setMeasurement((previous) =>
        previous.stepKey === stepKey &&
        previous.rect?.height === nextMeasurement.rect.height &&
        previous.rect?.width === nextMeasurement.rect.width &&
        previous.rect?.left === nextMeasurement.rect.left &&
        previous.rect?.top === nextMeasurement.rect.top
          ? previous
          : nextMeasurement,
      );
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

    resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleMeasure) : null;
    const rafId = window.requestAnimationFrame(measure);
    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style', 'aria-expanded', 'aria-hidden', 'inert', 'hidden'],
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
      resizeObserver?.disconnect();
      window.clearInterval(fallbackTimerId);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [activeTour, step, stepKey, pathname, router, activeTabId, tourTabId, stopTour]);

  useEffect(() => {
    if (!activeTour) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      const target = event.target as HTMLElement | null;
      const isEditingInput =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable ||
        !!target?.closest('[role="combobox"], [role="listbox"], [role="slider"]');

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
      data-ai-assistant-overlay="true"
      className="pointer-events-none fixed inset-0 z-[120]"
      role="dialog"
      aria-label={step.title}
    >
      {/* 4-panel backdrop leaves real target element visible & interactive */}
      {paddedRect ? (
        <>
          <div
            className="pointer-events-auto fixed inset-x-0 top-0 bg-slate-950/40 transition-all duration-200"
            style={{ height: paddedRect.top }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed top-0 left-0 bg-slate-950/40 transition-all duration-200"
            style={{ height: paddedRect.height, top: paddedRect.top, width: paddedRect.left }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed right-0 bg-slate-950/40 transition-all duration-200"
            style={{
              height: paddedRect.height,
              left: paddedRect.left + paddedRect.width,
              top: paddedRect.top,
            }}
            onClick={() => stopTour(false)}
          />
          <div
            className="pointer-events-auto fixed inset-x-0 bottom-0 bg-slate-950/40 transition-all duration-200"
            style={{ top: paddedRect.top + paddedRect.height }}
            onClick={() => stopTour(false)}
          />

          {/* Spotlight Focus Frame */}
          <div
            aria-hidden="true"
            className="border-drive-blue pointer-events-none fixed rounded-xl border-2 shadow-[0_0_0_4px_rgba(11,87,208,0.22)] transition-all duration-200"
            style={{
              height: paddedRect.height,
              left: paddedRect.left,
              top: paddedRect.top,
              width: paddedRect.width,
            }}
          >
            <span className="bg-drive-blue text-drive-blue-on absolute -top-3 -left-2 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm">
              Bước {step.stepNumber}
            </span>
          </div>
        </>
      ) : (
        <div className="pointer-events-none fixed inset-0 bg-slate-950/10" />
      )}

      {/* Floating Tour Callout Card */}
      <div
        ref={calloutRef}
        className="bg-surface ai-msg-enter pointer-events-auto fixed flex max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-[22px] border border-black/8 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)] transition-[width,top,left] duration-200 dark:border-white/10"
        style={{
          left: calloutPos.left,
          top: calloutPos.top,
          width: calloutPos.width,
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4">
          {/* Header Row */}
          <div className="flex shrink-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="bg-drive-blue-container/75 text-drive-blue-on-container inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                <Navigation className="size-3" />
                Bước {tourStepIndex + 1}/{activeTour.steps.length}
              </span>
              <span className="text-fg-subtle truncate text-xs font-medium">
                {step.hotspotLabel}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeTour.steps.length > 1 && activeTour.steps.length <= 8 && (
                <div className="flex items-center gap-1" aria-hidden="true">
                  {activeTour.steps.map((s, idx) => (
                    <span
                      key={s.stepNumber}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        idx === tourStepIndex
                          ? 'bg-drive-blue w-4'
                          : idx < tourStepIndex
                            ? 'bg-drive-blue/40 w-1.5'
                            : 'bg-surface-3 w-1.5'
                      }`}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => stopTour(false)}
                aria-label="Thoát chỉ đường"
                className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Step Heading & Description */}
          <h3 className="text-fg mt-3 text-[15px] leading-snug font-semibold tracking-tight">
            {step.title}
          </h3>
          <p className="text-fg-muted mt-1 text-[13px] leading-relaxed">{step.description}</p>

          {!paddedRect && (
            <p className="text-fg-subtle bg-surface-2/80 mt-2.5 rounded-xl px-3 py-2 text-[11.5px] leading-relaxed">
              Chọn đúng chương trình, đợt hoặc hồ sơ bạn muốn thao tác trên trang. Hướng dẫn chỉ
              đánh dấu khi xác định được một mục phù hợp; mục chưa xuất hiện có thể phụ thuộc quyền
              truy cập hoặc trạng thái dữ liệu.
            </p>
          )}

          {/* In-tour interactive ask & inline answer area */}
          <AiTourFormButton key={`form:${stepKey}`} />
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

          {/* Footer Navigation */}
          <div className="mt-3.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-black/6 pt-3 dark:border-white/8">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stopTour(true)}
                className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
              >
                <AssistantRobotIcon className="size-4 shrink-0" />
                <span>Về Trợ lý ảo</span>
              </button>
              {!matchesTourRoute(pathname, step.href) && (
                <button
                  type="button"
                  onClick={() => router.push(step.href)}
                  className="bg-surface-2/85 text-fg hover:bg-surface-3 focus-visible:ring-surface-tint/40 inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  Đi tới trang
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {tourStepIndex > 0 && (
                <button
                  type="button"
                  onClick={prevTourStep}
                  className="bg-surface-2/85 text-fg hover:bg-surface-3 focus-visible:ring-surface-tint/40 inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Trước</span>
                </button>
              )}
              <Button
                type="button"
                variant="drive-primary"
                size="sm"
                shape="pill"
                className="h-8 px-3.5 text-xs font-semibold"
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
                    <Check className="size-3.5" />
                    Kết thúc hướng dẫn
                  </>
                ) : (
                  <>
                    Tiếp theo
                    <ArrowRight className="size-3.5" />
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
