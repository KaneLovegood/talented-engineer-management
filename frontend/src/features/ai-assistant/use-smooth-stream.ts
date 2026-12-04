'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const FIRST_TOKEN_SYNC_MAX_CHARS = 24;
const INSTANT_FLUSH_REMAINING = 300;
const SMALL_REMAINING_FLUSH = 6;
const NOMINAL_FRAME_MS = 16.67;
const MIN_FRAME_MS = 4;
const MAX_FRAME_MS = 64;
const MIN_DRAIN_RATIO = 0.22;
const MAX_DRAIN_RATIO = 0.42;
const BACKLOG_SATURATION_CHARS = 180;
const MIN_STRIDE = 3;
const MAX_STRIDE = 44;
const WORD_SNAP_LOOKAHEAD = 10;

function isWhitespaceChar(char: string | undefined): boolean {
  return char !== undefined && /\s/.test(char);
}

function avoidSurrogateSplit(text: string, index: number): number {
  if (index <= 0 || index >= text.length) {
    return index;
  }
  const prevCode = text.charCodeAt(index - 1);
  if (prevCode >= 0xd800 && prevCode <= 0xdbff) {
    return Math.min(text.length, index + 1);
  }
  return index;
}

function shouldFlushImmediately(): boolean {
  if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
    return true;
  }
  if (typeof document !== 'undefined' && document.hidden) {
    return true;
  }
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findInitialRevealLength(text: string): number {
  if (text.length <= FIRST_TOKEN_SYNC_MAX_CHARS) {
    return text.length;
  }

  let idx = 0;
  while (idx < text.length && isWhitespaceChar(text[idx])) {
    idx += 1;
  }

  const limit = Math.min(text.length, idx + FIRST_TOKEN_SYNC_MAX_CHARS);
  while (idx < limit && !isWhitespaceChar(text[idx])) {
    idx += 1;
  }

  if (idx < text.length && text[idx] === ' ') {
    idx += 1;
  }

  return avoidSurrogateSplit(text, Math.max(1, idx));
}

function snapToWordBoundary(text: string, currentLen: number, rawNextLen: number): number {
  if (rawNextLen >= text.length) {
    return text.length;
  }

  if (isWhitespaceChar(text[rawNextLen - 1]) || isWhitespaceChar(text[rawNextLen])) {
    return avoidSurrogateSplit(text, rawNextLen);
  }

  const lookaheadLimit = Math.min(text.length, rawNextLen + WORD_SNAP_LOOKAHEAD);
  for (let i = rawNextLen; i < lookaheadLimit; i += 1) {
    if (isWhitespaceChar(text[i])) {
      return avoidSurrogateSplit(text, i);
    }
  }

  const lookbackLimit = Math.max(currentLen + MIN_STRIDE, rawNextLen - WORD_SNAP_LOOKAHEAD);
  for (let i = rawNextLen - 1; i >= lookbackLimit; i -= 1) {
    if (isWhitespaceChar(text[i])) {
      return avoidSurrogateSplit(text, i + 1);
    }
  }

  return avoidSurrogateSplit(text, rawNextLen);
}

/**
 * Smoothly reveals incoming streamed text with zero first-token startup delay.
 * - First streamed token paints synchronously (no initial rAF wait).
 * - Subsequent tokens drain smoothly at frame-time-normalized, word-snapped velocity.
 * - Background tabs, reduced-motion users, and large bursts (>300 chars) flush instantly.
 */
export function useSmoothStreamText() {
  const [displayedText, setDisplayedText] = useState<string | null>(null);
  const targetRef = useRef('');
  const displayedLenRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const scheduleDrain = useCallback(() => {
    if (rafRef.current !== null) {
      return;
    }

    const stepFrame = (timestamp: number) => {
      const target = targetRef.current;
      const currentLen = displayedLenRef.current;

      if (currentLen >= target.length) {
        rafRef.current = null;
        lastFrameTimeRef.current = null;
        return;
      }

      const remaining = target.length - currentLen;
      let nextLen: number;

      if (
        remaining <= SMALL_REMAINING_FLUSH ||
        remaining > INSTANT_FLUSH_REMAINING ||
        shouldFlushImmediately()
      ) {
        nextLen = target.length;
      } else {
        const elapsedMs =
          lastFrameTimeRef.current !== null
            ? Math.min(MAX_FRAME_MS, Math.max(MIN_FRAME_MS, timestamp - lastFrameTimeRef.current))
            : NOMINAL_FRAME_MS;
        const frameScale = elapsedMs / NOMINAL_FRAME_MS;
        const backlogFactor = Math.min(1, remaining / BACKLOG_SATURATION_CHARS);
        const drainRatio = MIN_DRAIN_RATIO + backlogFactor * (MAX_DRAIN_RATIO - MIN_DRAIN_RATIO);
        const stride = Math.max(
          MIN_STRIDE,
          Math.min(MAX_STRIDE, Math.ceil(remaining * drainRatio * frameScale)),
        );
        nextLen = snapToWordBoundary(
          target,
          currentLen,
          Math.min(target.length, currentLen + stride),
        );
      }

      lastFrameTimeRef.current = timestamp;
      displayedLenRef.current = nextLen;
      setDisplayedText(target.slice(0, nextLen));

      if (nextLen < target.length) {
        rafRef.current = requestAnimationFrame(stepFrame);
      } else {
        rafRef.current = null;
        lastFrameTimeRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(stepFrame);
  }, []);

  const appendDelta = useCallback(
    (delta: string) => {
      if (!delta) {
        return;
      }

      targetRef.current += delta;
      const target = targetRef.current;

      if (displayedLenRef.current === 0 && target.trim().length === 0) {
        return;
      }

      const remaining = target.length - displayedLenRef.current;

      if (remaining > INSTANT_FLUSH_REMAINING || shouldFlushImmediately()) {
        stopLoop();
        displayedLenRef.current = target.length;
        setDisplayedText(target);
        return;
      }

      if (displayedLenRef.current === 0) {
        const initialLen = findInitialRevealLength(target);
        displayedLenRef.current = initialLen;
        setDisplayedText(target.slice(0, initialLen));
        if (initialLen < target.length) {
          scheduleDrain();
        }
        return;
      }

      scheduleDrain();
    },
    [scheduleDrain, stopLoop],
  );

  const flushAndClear = useCallback(() => {
    stopLoop();
    targetRef.current = '';
    displayedLenRef.current = 0;
    setDisplayedText(null);
  }, [stopLoop]);

  useEffect(() => stopLoop, [stopLoop]);

  return {
    appendDelta,
    displayedText,
    flushAndClear,
  };
}
