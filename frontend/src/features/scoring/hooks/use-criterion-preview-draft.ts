'use client';

import { useEffect, useState } from 'react';

import {
  CRITERION_PREVIEW_STORAGE_KEY,
  type CriterionPreviewDraftData,
} from '@/features/scoring/utils/criterion-preview';

export function useCriterionPreviewDraft() {
  const [draft, setDraft] = useState<CriterionPreviewDraftData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadDraft = () => {
      try {
        const raw = localStorage.getItem(CRITERION_PREVIEW_STORAGE_KEY);
        setDraft(raw ? (JSON.parse(raw) as CriterionPreviewDraftData) : null);
      } catch {
        setDraft(null);
      } finally {
        setIsLoading(false);
      }
    };
    loadDraft();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === CRITERION_PREVIEW_STORAGE_KEY) {
        loadDraft();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return { draft, isLoading };
}
