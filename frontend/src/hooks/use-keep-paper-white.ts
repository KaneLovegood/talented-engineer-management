'use client';

import { useCallback, useState } from 'react';

const KEEP_PAPER_WHITE_KEY = 'kstn.canvas.keepPaperWhite';

function readInitialKeepPaperWhite(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(KEEP_PAPER_WHITE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Shared user preference syncing "Giữ màu giấy" (`kstn-paper-light`) across fullscreen A4 viewers. */
export function useKeepPaperWhite() {
  const [keepPaperWhite, setKeepPaperWhiteState] = useState<boolean>(readInitialKeepPaperWhite);

  const setKeepPaperWhite = useCallback((nextValue: boolean) => {
    try {
      localStorage.setItem(KEEP_PAPER_WHITE_KEY, String(nextValue));
    } catch {
      // Ignore storage quota or private-mode errors
    }
    setKeepPaperWhiteState(nextValue);
  }, []);

  return [keepPaperWhite, setKeepPaperWhite] as const;
}
