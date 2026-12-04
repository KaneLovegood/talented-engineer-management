'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Smoothly reveals incoming streamed text at 60fps.
 * - Live small token deltas display almost instantaneously.
 * - Large bursts (cache hits / fast batches) glide across frames without a sudden wall-of-text snap.
 */
export function useSmoothStreamText() {
  const [displayedText, setDisplayedText] = useState<string | null>(null);
  const targetRef = useRef('');
  const displayedLenRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const appendDelta = useCallback((delta: string) => {
    if (!delta) {
      return;
    }
    targetRef.current += delta;

    if (rafRef.current !== null) {
      return;
    }

    const stepFrame = () => {
      const target = targetRef.current;
      const currentLen = displayedLenRef.current;

      if (currentLen >= target.length) {
        rafRef.current = null;
        return;
      }

      const remaining = target.length - currentLen;
      const stride =
        remaining <= 4 ? remaining : Math.max(3, Math.min(36, Math.ceil(remaining * 0.28)));
      const nextLen = Math.min(target.length, currentLen + stride);
      displayedLenRef.current = nextLen;
      setDisplayedText(target.slice(0, nextLen));

      if (nextLen < target.length) {
        rafRef.current = requestAnimationFrame(stepFrame);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(stepFrame);
  }, []);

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
