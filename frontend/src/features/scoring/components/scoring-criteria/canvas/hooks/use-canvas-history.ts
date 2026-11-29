'use client';

import { type SetStateAction, useCallback, useState } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';

const HISTORY_LIMIT = 50;
const COALESCE_WINDOW_MS = 600;

interface HistoryState {
  future: CanvasDocumentBlock[][];
  lastCoalesceAt: number;
  lastCoalesceKey: string | null;
  past: CanvasDocumentBlock[][];
  present: CanvasDocumentBlock[];
}

function cloneBlocks(blocks: CanvasDocumentBlock[]): CanvasDocumentBlock[] {
  if (typeof structuredClone === 'function') {
    return structuredClone(blocks);
  }
  return JSON.parse(JSON.stringify(blocks)) as CanvasDocumentBlock[];
}

function areBlocksEqual(a: CanvasDocumentBlock[], b: CanvasDocumentBlock[]): boolean {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Quản lý ngăn xếp lịch sử Undo / Redo (Forward) thuần cho danh sách mục mẫu đơn.
 * - Các thao tác cấu trúc (thêm/xóa/kéo/định dạng/gán tiêu chí/reset) ghi 1 bước riêng.
 * - Các thao tác gõ chữ liên tiếp cùng `coalesceKey` trong 600ms được gom thành 1 bước gọn.
 */
export function useCanvasHistory(initialFactory: () => CanvasDocumentBlock[]) {
  const [history, setHistory] = useState<HistoryState>(() => ({
    future: [],
    lastCoalesceAt: 0,
    lastCoalesceKey: null,
    past: [],
    present: cloneBlocks(initialFactory()),
  }));

  const commitBlocks = useCallback(
    (updater: SetStateAction<CanvasDocumentBlock[]>, options?: { coalesceKey?: string }) => {
      const now = Date.now();
      const coalesceKey = options?.coalesceKey ?? null;

      setHistory((prev) => {
        const nextRaw = typeof updater === 'function' ? updater(prev.present) : updater;
        if (areBlocksEqual(prev.present, nextRaw)) {
          return prev;
        }
        const next = cloneBlocks(nextRaw);

        if (
          coalesceKey &&
          prev.lastCoalesceKey === coalesceKey &&
          now - prev.lastCoalesceAt < COALESCE_WINDOW_MS
        ) {
          return {
            ...prev,
            future: [],
            lastCoalesceAt: now,
            present: next,
          };
        }

        const nextPast = [...prev.past, cloneBlocks(prev.present)];
        if (nextPast.length > HISTORY_LIMIT) {
          nextPast.splice(0, nextPast.length - HISTORY_LIMIT);
        }

        return {
          future: [],
          lastCoalesceAt: coalesceKey ? now : 0,
          lastCoalesceKey: coalesceKey,
          past: nextPast,
          present: next,
        };
      });
    },
    [],
  );

  const setBlocks = useCallback(
    (updater: SetStateAction<CanvasDocumentBlock[]>) => {
      commitBlocks(updater);
    },
    [commitBlocks],
  );

  const setBlocksCoalesced = useCallback(
    (updater: SetStateAction<CanvasDocumentBlock[]>, coalesceKey: string) => {
      commitBlocks(updater, { coalesceKey });
    },
    [commitBlocks],
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) {
        return prev;
      }
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      const nextFuture = [cloneBlocks(prev.present), ...prev.future];
      if (nextFuture.length > HISTORY_LIMIT) {
        nextFuture.length = HISTORY_LIMIT;
      }
      return {
        future: nextFuture,
        lastCoalesceAt: 0,
        lastCoalesceKey: null,
        past: nextPast,
        present: cloneBlocks(previous),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) {
        return prev;
      }
      const [next, ...restFuture] = prev.future;
      const nextPast = [...prev.past, cloneBlocks(prev.present)];
      if (nextPast.length > HISTORY_LIMIT) {
        nextPast.splice(0, nextPast.length - HISTORY_LIMIT);
      }
      return {
        future: restFuture,
        lastCoalesceAt: 0,
        lastCoalesceKey: null,
        past: nextPast,
        present: cloneBlocks(next),
      };
    });
  }, []);

  return {
    blocks: history.present,
    canRedo: history.future.length > 0,
    canUndo: history.past.length > 0,
    redo,
    setBlocks,
    setBlocksCoalesced,
    undo,
  };
}
