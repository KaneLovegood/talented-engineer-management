'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { consumeCycleApplicationsReturn } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';

export type CycleDetailStage = 'overview' | 'applications';

const STAGE_SWITCH_COOLDOWN_MS = 460;
const BOUNDARY_SETTLE_MS = 220;
const WHEEL_TRIGGER_THRESHOLD = 20;
const TOUCH_SWIPE_THRESHOLD = 48;

function hasOpenModalOrMenu(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  return Boolean(
    document.querySelector(
      '[role="dialog"], [aria-modal="true"], [data-slot="dropdown-menu-content"]',
    ),
  );
}

function isDesktopViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth >= 1024;
}

function findNestedScrollableBlocking(
  target: EventTarget | null,
  knownContainer: HTMLElement | null,
  stopAt: HTMLElement,
  direction: 'up' | 'down',
): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  let el: HTMLElement | null = target;
  while (el && el !== stopAt) {
    if (el !== knownContainer) {
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      const isScrollable = overflowY === 'auto' || overflowY === 'scroll';
      if (isScrollable && el.scrollHeight > el.clientHeight + 2) {
        if (direction === 'down' && el.scrollTop + el.clientHeight < el.scrollHeight - 2) {
          return true;
        }
        if (direction === 'up' && el.scrollTop > 2) {
          return true;
        }
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Manages the 2-page iPhone Control Center-style vertical pager (`overview` <-> `applications`)
 * for an admission cycle detail workspace via mouse wheel, touch swipe, or direct controls.
 */
export function useCycleDetailStage(cycleId: string, isEditing: boolean) {
  const searchParams = useSearchParams();
  const hasAppDeepLink = Boolean(
    searchParams.get('id') ||
    searchParams.get('appId') ||
    searchParams.get('appTab') ||
    searchParams.get('tab') === 'criteria' ||
    searchParams.get('view') === 'applications',
  );

  const [stage, setStage] = useState<CycleDetailStage>(() =>
    hasAppDeepLink ? 'applications' : 'overview',
  );

  const [stageRootEl, setStageRootEl] = useState<HTMLDivElement | null>(null);
  const overviewScrollRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const lastSwitchAtRef = useRef(0);
  const wheelAccRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const overviewWasScrolledUpRef = useRef(false);
  const overviewHitBottomAtRef = useRef(0);
  const tableWasScrolledDownRef = useRef(false);
  const tableHitTopAtRef = useRef(0);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    atBottom: boolean;
    atTop: boolean;
  } | null>(null);

  // Restore `'applications'` stage once when returning from inspecting an application.
  useEffect(() => {
    if (!cycleId || isEditing) {
      return;
    }
    if (consumeCycleApplicationsReturn(cycleId)) {
      setStage('applications');
    }
  }, [cycleId, isEditing]);

  useEffect(() => {
    if (hasAppDeepLink && !isEditing) {
      setStage('applications');
    }
  }, [hasAppDeepLink, isEditing]);

  const isOverviewAtBottom = useCallback((): boolean => {
    if (isDesktopViewport()) {
      const overviewEl = overviewScrollRef.current;
      if (!overviewEl || overviewEl.scrollHeight <= overviewEl.clientHeight + 4) {
        return true;
      }
      return overviewEl.scrollTop + overviewEl.clientHeight >= overviewEl.scrollHeight - 10;
    }
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 16;
  }, []);

  const isApplicationsAtTop = useCallback((): boolean => {
    const tableEl = tableScrollRef.current;
    const tableAtTop = !tableEl || tableEl.scrollTop <= 2;
    if (isDesktopViewport()) {
      return tableAtTop;
    }
    return tableAtTop && window.scrollY <= 2;
  }, []);

  const switchStage = useCallback(
    (nextStage: CycleDetailStage) => {
      if (isEditing && nextStage === 'applications') {
        return;
      }
      setStage((prev) => {
        if (prev === nextStage) {
          return prev;
        }
        lastSwitchAtRef.current = performance.now();
        wheelAccRef.current = 0;
        overviewWasScrolledUpRef.current = false;
        overviewHitBottomAtRef.current = 0;
        tableWasScrolledDownRef.current = false;
        tableHitTopAtRef.current = 0;
        return nextStage;
      });

      if (nextStage === 'overview' && overviewScrollRef.current) {
        overviewScrollRef.current.scrollTop = 0;
      }
      if (nextStage === 'applications' && tableScrollRef.current) {
        tableScrollRef.current.scrollTop = 0;
      }
      if (!isDesktopViewport() && typeof window !== 'undefined') {
        window.scrollTo({ top: 0 });
      }
    },
    [isEditing],
  );

  // Track boundary dwell inside both desktop panes and mobile window so fast flicks settle cleanly.
  useEffect(() => {
    const rootEl = stageRootEl;
    if (!rootEl || isEditing) {
      return;
    }

    const handleScrollUpdate = (target: EventTarget | null) => {
      if (stage === 'overview') {
        if (isDesktopViewport() && target !== overviewScrollRef.current) {
          return;
        }
        if (!isOverviewAtBottom()) {
          overviewWasScrolledUpRef.current = true;
          overviewHitBottomAtRef.current = 0;
        } else if (overviewWasScrolledUpRef.current) {
          overviewHitBottomAtRef.current = performance.now();
          overviewWasScrolledUpRef.current = false;
        }
        return;
      }

      if (target !== tableScrollRef.current && target !== window && target !== document) {
        return;
      }
      if (!isApplicationsAtTop()) {
        tableWasScrolledDownRef.current = true;
        tableHitTopAtRef.current = 0;
      } else if (tableWasScrolledDownRef.current) {
        tableHitTopAtRef.current = performance.now();
        tableWasScrolledDownRef.current = false;
      }
    };

    const onCapturedScroll = (event: Event) => handleScrollUpdate(event.target);
    const onWindowScroll = () => handleScrollUpdate(window);

    rootEl.addEventListener('scroll', onCapturedScroll, { capture: true, passive: true });
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    return () => {
      rootEl.removeEventListener('scroll', onCapturedScroll, { capture: true });
      window.removeEventListener('scroll', onWindowScroll);
    };
  }, [isApplicationsAtTop, isEditing, isOverviewAtBottom, stage, stageRootEl]);

  // Switch between full-viewport pages on wheel or touch swipe at boundaries.
  useEffect(() => {
    const rootEl = stageRootEl;
    if (!rootEl || isEditing) {
      return;
    }

    const resetWheelAccSoon = () => {
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccRef.current = 0;
      }, 220);
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || hasOpenModalOrMenu()) {
        return;
      }
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        return;
      }
      const now = performance.now();
      if (now - lastSwitchAtRef.current < STAGE_SWITCH_COOLDOWN_MS) {
        return;
      }

      if (stage === 'overview') {
        if (event.deltaY <= 0) {
          wheelAccRef.current = 0;
          return;
        }
        if (
          !isOverviewAtBottom() ||
          findNestedScrollableBlocking(event.target, overviewScrollRef.current, rootEl, 'down')
        ) {
          wheelAccRef.current = 0;
          return;
        }
        if (
          overviewHitBottomAtRef.current > 0 &&
          now - overviewHitBottomAtRef.current < BOUNDARY_SETTLE_MS
        ) {
          return;
        }

        wheelAccRef.current += event.deltaY;
        resetWheelAccSoon();
        if (wheelAccRef.current >= WHEEL_TRIGGER_THRESHOLD) {
          event.preventDefault();
          switchStage('applications');
        }
        return;
      }

      if (event.deltaY >= 0) {
        wheelAccRef.current = 0;
        return;
      }
      if (
        !isApplicationsAtTop() ||
        findNestedScrollableBlocking(event.target, tableScrollRef.current, rootEl, 'up')
      ) {
        wheelAccRef.current = 0;
        return;
      }
      if (tableHitTopAtRef.current > 0 && now - tableHitTopAtRef.current < BOUNDARY_SETTLE_MS) {
        return;
      }

      wheelAccRef.current += Math.abs(event.deltaY);
      resetWheelAccSoon();
      if (wheelAccRef.current >= WHEEL_TRIGGER_THRESHOLD) {
        event.preventDefault();
        switchStage('overview');
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || hasOpenModalOrMenu()) {
        touchStartRef.current = null;
        return;
      }
      const touch = event.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        atBottom: isOverviewAtBottom(),
        atTop: isApplicationsAtTop(),
      };
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || event.changedTouches.length !== 1 || hasOpenModalOrMenu()) {
        return;
      }
      if (performance.now() - lastSwitchAtRef.current < STAGE_SWITCH_COOLDOWN_MS) {
        return;
      }
      const touch = event.changedTouches[0];
      const dy = start.y - touch.clientY;
      const dx = start.x - touch.clientX;
      if (Math.abs(dx) > Math.abs(dy)) {
        return;
      }

      if (stage === 'overview' && dy >= TOUCH_SWIPE_THRESHOLD && start.atBottom) {
        switchStage('applications');
      } else if (stage === 'applications' && dy <= -TOUCH_SWIPE_THRESHOLD && start.atTop) {
        switchStage('overview');
      }
    };

    rootEl.addEventListener('wheel', handleWheel, { passive: false });
    rootEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    rootEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      rootEl.removeEventListener('wheel', handleWheel);
      rootEl.removeEventListener('touchstart', handleTouchStart);
      rootEl.removeEventListener('touchend', handleTouchEnd);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
    };
  }, [isApplicationsAtTop, isEditing, isOverviewAtBottom, stage, stageRootEl, switchStage]);

  const effectiveStage: CycleDetailStage = isEditing ? 'overview' : stage;

  return {
    effectiveStage,
    overviewScrollRef,
    stageRootRef: setStageRootEl,
    switchStage,
    tableScrollRef,
  };
}
