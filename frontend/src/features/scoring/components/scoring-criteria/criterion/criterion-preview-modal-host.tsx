'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import {
  type CriterionPreviewDraftData,
  subscribeCriterionPreviewModal,
} from '@/features/scoring/utils/criterion-preview';

const CriterionPreviewModalContent = dynamic(
  () => import('./criterion-preview-modal').then((m) => m.CriterionPreviewModalContent),
  { ssr: false },
);

/**
 * Lightweight global listener that defers loading the scoring form renderer
 * until a criterion preview modal is actually requested.
 */
export function CriterionPreviewModalHost() {
  const [draft, setDraft] = useState<CriterionPreviewDraftData | null>(null);

  useEffect(() => {
    return subscribeCriterionPreviewModal((nextDraft) => {
      setDraft(nextDraft);
    });
  }, []);

  if (!draft || typeof document === 'undefined') {
    return null;
  }

  return (
    <CriterionPreviewModalContent
      key={draft.timestamp ?? draft.id ?? 'criterion-preview'}
      draft={draft}
      onClose={() => setDraft(null)}
    />
  );
}
