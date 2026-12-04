'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface UseChatAutoScrollOptions {
  conversationKey: string | null;
  enabled: boolean;
  isBusy: boolean;
  lastMessageId: string | null;
  messageCount: number;
  streamingContent: string | null;
}

export function useChatAutoScroll({
  conversationKey,
  enabled,
  isBusy,
  lastMessageId,
  messageCount,
  streamingContent,
}: UseChatAutoScrollOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const needsBottomSnapRef = useRef(true);
  const userScrolledUpRef = useRef(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const snapToBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
    userScrolledUpRef.current = false;
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (enabled) {
      needsBottomSnapRef.current = true;
      userScrolledUpRef.current = false;
    }
  }, [enabled, conversationKey]);

  useIsomorphicLayoutEffect(() => {
    if (!enabled) {
      return;
    }
    if (needsBottomSnapRef.current && messageCount > 0) {
      needsBottomSnapRef.current = false;
      snapToBottom();
      const rafId = requestAnimationFrame(snapToBottom);
      return () => cancelAnimationFrame(rafId);
    }
    if (!userScrolledUpRef.current && (messageCount > 0 || Boolean(streamingContent) || isBusy)) {
      snapToBottom();
    }
  }, [enabled, messageCount, lastMessageId, isBusy, streamingContent, snapToBottom]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const contentEl = contentRef.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (!userScrolledUpRef.current) {
        const container = containerRef.current;
        if (container) {
          container.scrollTop = container.scrollHeight;
        }
      }
    });
    observer.observe(contentEl);
    return () => observer.disconnect();
  }, [enabled]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el || needsBottomSnapRef.current) {
      return;
    }
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceToBottom > 96;
    userScrolledUpRef.current = scrolledUp;
    setShowScrollBottom(scrolledUp && messageCount > 0);
  }, [messageCount]);

  const scrollToBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    userScrolledUpRef.current = false;
    setShowScrollBottom(false);
    container.scrollTo({ behavior: 'smooth', top: container.scrollHeight });
  }, []);

  const resetScrollState = useCallback(() => {
    needsBottomSnapRef.current = false;
    userScrolledUpRef.current = false;
    setShowScrollBottom(false);
  }, []);

  return {
    containerRef,
    contentRef,
    handleScroll,
    resetScrollState,
    scrollToBottom,
    showScrollBottom,
  };
}
