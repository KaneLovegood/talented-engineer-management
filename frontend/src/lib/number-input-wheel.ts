'use client';

import * as React from 'react';

/**
 * Rounds a floating point number to the decimal precision defined by the step.
 */
function roundToStep(value: number, step: number): number {
  const stepDecimals = step.toString().split('.')[1]?.length || 0;
  return Number(value.toFixed(stepDecimals));
}

/**
 * Attaches a non-passive wheel event listener on an input or input group container.
 * When the user scrolls the mouse wheel over the hitbox:
 * 1. e.preventDefault() stops the window/page from scrolling.
 * 2. Increments/decrements the number by `step` within `min` and `max`.
 * 3. Dispatches native 'input' and 'change' events so React state updates smoothly.
 */
export function setupNumberInputWheel(target: HTMLElement | null): (() => void) | undefined {
  if (!target || typeof window === 'undefined') {
    return undefined;
  }

  let accumulatedDelta = 0;
  let resetTimer: ReturnType<typeof setTimeout> | null = null;
  const THRESHOLD = 30;

  const handleWheel = (e: WheelEvent) => {
    // 1. Identify the targeted number input element
    const hoveredInput =
      e.target instanceof Element ? e.target.closest('input[type="number"]') : null;
    const el = (hoveredInput ||
      (target instanceof HTMLInputElement && target.type === 'number'
        ? target
        : target.querySelector('input[type="number"]'))) as HTMLInputElement | null;

    if (!el || el.disabled || el.readOnly) {
      return;
    }

    // 2. Crucial: Stop surrounding page/window from scrolling
    e.preventDefault();
    e.stopPropagation();

    if (resetTimer) {
      clearTimeout(resetTimer);
    }
    resetTimer = setTimeout(() => {
      accumulatedDelta = 0;
    }, 200);

    // Reset when scroll direction flips
    if ((e.deltaY > 0 && accumulatedDelta < 0) || (e.deltaY < 0 && accumulatedDelta > 0)) {
      accumulatedDelta = 0;
    }

    accumulatedDelta += e.deltaY;

    if (Math.abs(accumulatedDelta) < THRESHOLD) {
      return;
    }

    // Scrolling UP (deltaY < 0) increments (+1), scrolling DOWN decrements (-1)
    const direction = accumulatedDelta < 0 ? 1 : -1;
    accumulatedDelta = 0;

    const step = (el.step && el.step !== 'any' ? Number(el.step) : 1) || 1;
    const min = el.min !== '' ? Number(el.min) : -Infinity;
    const max = el.max !== '' ? Number(el.max) : Infinity;

    const currentVal = el.value.trim() !== '' ? Number(el.value) : min !== -Infinity ? min : 0;
    if (Number.isNaN(currentVal)) {
      return;
    }

    const rawNext = currentVal + direction * step;
    const clamped = Math.min(max, Math.max(min, rawNext));
    const nextVal = roundToStep(clamped, step);

    if (nextVal !== Number(el.value) || el.value === '') {
      const lastValue = el.value;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      nativeSetter?.call(el, String(nextVal));

      // Notify React's internal value tracker
      const tracker = (el as unknown as { _valueTracker?: { setValue: (val: string) => void } })
        ._valueTracker;
      if (tracker) {
        tracker.setValue(lastValue);
      }

      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  target.addEventListener('wheel', handleWheel, { passive: false });
  return () => {
    target.removeEventListener('wheel', handleWheel);
    if (resetTimer) {
      clearTimeout(resetTimer);
    }
  };
}

/**
 * React callback ref hook to easily attach number wheel handling to any container or input element.
 */
export function useNumberInputWheel<T extends HTMLElement = HTMLElement>() {
  const cleanupRef = React.useRef<(() => void) | undefined>(undefined);

  return React.useCallback((node: T | null) => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = undefined;
    }
    if (node) {
      cleanupRef.current = setupNumberInputWheel(node);
    }
  }, []);
}
