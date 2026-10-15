'use client';

import { useMemo } from 'react';

export function useSelectedCriterion({
  orderedCriteria,
  selectedCode,
}: {
  orderedCriteria: any[];
  selectedCode: string | null;
}) {
  const selectedItem = useMemo(
    () => orderedCriteria.find((item: any) => item.criterion.code === selectedCode) ?? null,
    [orderedCriteria, selectedCode],
  );
  const selectedCriterion = selectedItem?.criterion ?? null;
  const selectedAch = selectedItem?.matchedAch ?? null;
  const selectedSnap = selectedAch?.snapshot || {};
  const formAttributes: Record<string, unknown> = useMemo(() => {
    const attrs = selectedSnap.attributes;
    return attrs && typeof attrs === 'object' && !Array.isArray(attrs) ? attrs : {};
  }, [selectedSnap]);
  const evidenceFiles: any[] = useMemo(() => {
    const files = selectedSnap.files ?? selectedSnap.evidenceFiles ?? [];
    return Array.isArray(files) ? files : [];
  }, [selectedSnap]);

  return {
    evidenceFiles,
    formAttributes,
    selectedAch,
    selectedCriterion,
    selectedItem,
    selectedSnap,
  };
}
