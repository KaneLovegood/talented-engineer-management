'use client';

import { useEffect, useRef, useState } from 'react';

import { hasModalDialogAboveFullscreen } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-preview-modal';

interface UseCanvasShortcutsArgs {
  canRedo: boolean;
  canUndo: boolean;
  isDraft: boolean;
  isFullscreenOpen: boolean;
  isResetModalOpen: boolean;
  onRedo: () => void;
  onUndo: () => void;
}

/**
 * Phím tắt Undo/Redo (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+Z`) trong trình chỉnh sửa toàn màn hình
 * và điều phối cuộn mượt + focus đúng mục trên tờ A4.
 */
export function useCanvasShortcuts({
  canRedo,
  canUndo,
  isDraft,
  isFullscreenOpen,
  isResetModalOpen,
  onRedo,
  onUndo,
}: UseCanvasShortcutsArgs) {
  const [pendingScrollTarget, setPendingScrollTarget] = useState<{
    blockId: string;
    seq: number;
  } | null>(null);

  const requestScrollToBlock = (blockId: string | null) => {
    if (!blockId) {
      return;
    }
    setPendingScrollTarget((prev) => ({ blockId, seq: (prev?.seq ?? 0) + 1 }));
  };

  const undoRedoRef = useRef({ canRedo, canUndo, onRedo, onUndo });
  useEffect(() => {
    undoRedoRef.current = { canRedo, canUndo, onRedo, onUndo };
  }, [canRedo, canUndo, onRedo, onUndo]);

  useEffect(() => {
    if (!isDraft || !isFullscreenOpen || isResetModalOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') {
        return;
      }
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        !activeEl.isContentEditable &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT')
      ) {
        return;
      }
      if (hasModalDialogAboveFullscreen()) {
        return;
      }
      const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
      if (isRedo) {
        if (undoRedoRef.current.canRedo) {
          event.preventDefault();
          undoRedoRef.current.onRedo();
        }
      } else if (undoRedoRef.current.canUndo) {
        event.preventDefault();
        undoRedoRef.current.onUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDraft, isFullscreenOpen, isResetModalOpen]);

  useEffect(() => {
    if (!pendingScrollTarget || !isFullscreenOpen) {
      return;
    }
    const { blockId } = pendingScrollTarget;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) {
        return;
      }
      const root = document.querySelector<HTMLElement>('[data-canvas-fullscreen-root="true"]');
      if (!root) {
        return;
      }
      const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(blockId) : blockId;
      const target = root.querySelector<HTMLElement>(`[data-block-id="${escapedId}"]`);
      if (!target) {
        return;
      }
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      const editable = target.querySelector<HTMLElement>('[contenteditable="true"]');
      editable?.focus({ preventScroll: true });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [isFullscreenOpen, pendingScrollTarget]);

  return { requestScrollToBlock };
}
