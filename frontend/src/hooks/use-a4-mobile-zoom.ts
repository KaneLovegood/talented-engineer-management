'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

export const A4_WIDTH_PX = 794;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.25;
const FIT_SNAP_EPSILON = 0.02;

export interface UseA4MobileZoomOptions {
  /** True A4 layout width in CSS pixels (210mm @ 96dpi ≈ 794px). */
  documentWidth?: number;
  /** Disable transform scaling & touch zoom gestures (e.g., in mobile reflow mode). */
  enabled?: boolean;
  /** Optional key that resets zoom back to fit when changed (e.g., template id). */
  resetKey?: string | number;
  /** Optional external viewport container ref to measure available width from. */
  viewportRef?: RefObject<HTMLDivElement | null>;
}

function getTouchDistance(t1: Touch, t2: Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, label, [role="button"], [contenteditable="true"]',
    ),
  );
}

/**
 * Google Docs Mobile-style A4 viewport zoom & fit-to-width engine:
 * - Auto-scales 794px A4 documents proportionally to fit narrow viewports without reflowing/breaking pagination
 * - Supports 2-finger pinch-to-zoom, double-tap (Fit ↔ 100%+), and explicit zoom buttons
 * - Tracks unscaled content height so the outer scroll container matches the scaled height cleanly
 */
export function useA4MobileZoom({
  documentWidth = A4_WIDTH_PX,
  enabled = true,
  resetKey,
  viewportRef: externalViewportRef,
}: UseA4MobileZoomOptions = {}) {
  const internalViewportRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = externalViewportRef ?? internalViewportRef;
  const contentRef = useRef<HTMLDivElement | null>(null);

  const [availableWidth, setAvailableWidth] = useState<number>(0);
  const [contentHeight, setContentHeight] = useState<number>(0);
  const [customZoom, setCustomZoom] = useState<number | null>(null);
  const [isPinching, setIsPinching] = useState(false);

  const fitScale =
    availableWidth > 0 ? Math.min(1, Number((availableWidth / documentWidth).toFixed(4))) : 1;
  const isCompact = availableWidth > 0 && availableWidth < documentWidth - 1;
  const minZoom = isCompact ? fitScale : 0.5;

  const effectiveScale =
    customZoom === null ? fitScale : Math.min(ZOOM_MAX, Math.max(minZoom, customZoom));
  const isFitMode = customZoom === null || Math.abs(effectiveScale - fitScale) < FIT_SNAP_EPSILON;
  const displayPercent = Math.round(effectiveScale * 100);
  const canZoomOut = effectiveScale > minZoom + FIT_SNAP_EPSILON;
  const canZoomIn = effectiveScale < ZOOM_MAX - FIT_SNAP_EPSILON;
  const shouldScale = enabled && (isCompact || !isFitMode);
  const isHorizontallyZoomed =
    shouldScale && availableWidth > 0 && documentWidth * effectiveScale > availableWidth + 2;

  const effectiveScaleRef = useRef(effectiveScale);
  const fitScaleRef = useRef(fitScale);
  const minZoomRef = useRef(minZoom);
  const isFitModeRef = useRef(isFitMode);

  useEffect(() => {
    effectiveScaleRef.current = effectiveScale;
    fitScaleRef.current = fitScale;
    minZoomRef.current = minZoom;
    isFitModeRef.current = isFitMode;
  }, [effectiveScale, fitScale, isFitMode, minZoom]);

  // Reset zoom when switching templates or leaving zoom mode
  useEffect(() => {
    setCustomZoom(null);
  }, [resetKey, enabled]);

  // Reset mobile custom zoom only when transitioning from compact to full desktop width
  const wasCompactRef = useRef(isCompact);
  useEffect(() => {
    const wasCompact = wasCompactRef.current;
    wasCompactRef.current = isCompact;
    if (wasCompact && !isCompact && customZoom !== null && customZoom < 1) {
      setCustomZoom(null);
    }
  }, [customZoom, isCompact]);

  // Measure available width of viewport container (excluding horizontal padding)
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    let rafId = 0;
    const measureViewport = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = viewportRef.current;
        if (!el) {
          return;
        }
        const style = window.getComputedStyle(el);
        const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
        const inner = Math.max(0, Math.floor(el.clientWidth - padX));
        if (inner > 0) {
          setAvailableWidth((prev) => (Math.abs(prev - inner) > 1 ? inner : prev));
        }
      });
    };

    measureViewport();
    const observer = new ResizeObserver(measureViewport);
    observer.observe(viewport);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [enabled, resetKey, viewportRef]);

  // Measure unscaled natural height of A4 content so outer sizer tracks exact scaled height
  useEffect(() => {
    const content = contentRef.current;
    if (!content) {
      return;
    }

    let rafId = 0;
    const measureContent = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = contentRef.current;
        if (!el) {
          return;
        }
        const nextHeight = el.offsetHeight;
        if (nextHeight > 0) {
          setContentHeight((prev) => (Math.abs(prev - nextHeight) > 1 ? nextHeight : prev));
        }
      });
    };

    measureContent();
    const observer = new ResizeObserver(measureContent);
    observer.observe(content);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [enabled, resetKey]);

  const resetToFit = useCallback(() => {
    setCustomZoom(null);
  }, []);

  const zoomIn = useCallback(() => {
    setCustomZoom((prev) => {
      const base = prev ?? fitScaleRef.current;
      return Math.min(ZOOM_MAX, Number((base + ZOOM_STEP).toFixed(2)));
    });
  }, []);

  const zoomOut = useCallback(() => {
    setCustomZoom((prev) => {
      const base = prev ?? fitScaleRef.current;
      const next = Number((base - ZOOM_STEP).toFixed(2));
      if (next <= fitScaleRef.current + FIT_SNAP_EPSILON && fitScaleRef.current < 1) {
        return null;
      }
      const clamped = Math.max(minZoomRef.current, next);
      if (Math.abs(clamped - fitScaleRef.current) < FIT_SNAP_EPSILON) {
        return null;
      }
      return clamped;
    });
  }, []);

  const toggleDoubleTapZoom = useCallback(() => {
    if (isFitModeRef.current) {
      const target = Math.min(
        ZOOM_MAX,
        Math.max(1, Number((fitScaleRef.current * 1.65).toFixed(2))),
      );
      setCustomZoom(target);
    } else {
      setCustomZoom(null);
    }
  }, []);

  // Touch gestures on compact screens: 2-finger pinch-to-zoom + double-tap Fit ↔ 100%
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !enabled || !isCompact) {
      return;
    }

    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        pinchStartDist = getTouchDistance(event.touches[0], event.touches[1]);
        pinchStartScale = effectiveScaleRef.current;
        setIsPinching(true);
        return;
      }

      if (event.touches.length === 1 && !isInteractiveTarget(event.target)) {
        const now = Date.now();
        const touch = event.touches[0];
        const dt = now - lastTapTime;
        const dist = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);
        if (dt > 0 && dt < 280 && dist < 32) {
          lastTapTime = 0;
          event.preventDefault();
          toggleDoubleTapZoom();
        } else {
          lastTapTime = now;
          lastTapX = touch.clientX;
          lastTapY = touch.clientY;
        }
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || pinchStartDist <= 0) {
        return;
      }
      event.preventDefault();
      const dist = getTouchDistance(event.touches[0], event.touches[1]);
      const ratio = dist / pinchStartDist;
      const next = Math.min(
        ZOOM_MAX,
        Math.max(fitScaleRef.current, Number((pinchStartScale * ratio).toFixed(3))),
      );
      setCustomZoom(next);
    };

    const handleTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2 && pinchStartDist > 0) {
        pinchStartDist = 0;
        setIsPinching(false);
        setCustomZoom((prev) => {
          if (prev !== null && Math.abs(prev - fitScaleRef.current) < FIT_SNAP_EPSILON) {
            return null;
          }
          return prev;
        });
      }
    };

    viewport.addEventListener('touchstart', handleTouchStart, { passive: false });
    viewport.addEventListener('touchmove', handleTouchMove, { passive: false });
    viewport.addEventListener('touchend', handleTouchEnd);
    viewport.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      viewport.removeEventListener('touchstart', handleTouchStart);
      viewport.removeEventListener('touchmove', handleTouchMove);
      viewport.removeEventListener('touchend', handleTouchEnd);
      viewport.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [enabled, isCompact, toggleDoubleTapZoom, viewportRef]);

  const scaledWidth = Math.round(documentWidth * effectiveScale);
  const scaledHeight = contentHeight > 0 ? Math.round(contentHeight * effectiveScale) : undefined;

  return {
    availableWidth,
    canZoomIn,
    canZoomOut,
    contentHeight,
    contentRef,
    displayPercent,
    documentWidth,
    effectiveScale,
    fitScale,
    isCompact,
    isFitMode,
    isHorizontallyZoomed,
    isPinching,
    resetToFit,
    scaledHeight,
    scaledWidth,
    setCustomZoom,
    shouldScale,
    toggleDoubleTapZoom,
    viewportRef,
    zoomIn,
    zoomOut,
  };
}

export type A4MobileZoomVM = ReturnType<typeof useA4MobileZoom>;
