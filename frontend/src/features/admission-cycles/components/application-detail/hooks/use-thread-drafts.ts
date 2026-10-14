'use client';

import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from 'react';

import type { FieldThread } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';

// Kho bình luận nháp theo từng tiêu chí (giữ lại khi lướt sang tiêu chí khác,
// lưu local để tải lại trang vẫn còn, chỉ mất khi đã chốt ở nút Xong).
// Tách riêng để useReviewDerived (cần fieldThreads) và useThreadDrafts
// (cần orderedCriteria từ useReviewDerived) không phụ thuộc vòng tròn nhau.
export function useDraftStore(applicationId: string) {
  const [fieldThreads, setFieldThreads] = useState<Record<string, FieldThread[]>>(() => {
    if (typeof window === 'undefined' || !applicationId) {
      return {};
    }
    try {
      const raw = localStorage.getItem(`kstn_comment_drafts:${applicationId}`);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return {};
      }
      const clean: Record<string, FieldThread[]> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (Array.isArray(value)) {
          clean[key] = value.filter(
            (item): item is FieldThread =>
              Boolean(item) &&
              typeof (item as FieldThread).text === 'string' &&
              typeof (item as FieldThread).fieldKey === 'string',
          );
        }
      }
      return clean;
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!applicationId) {
      return;
    }
    try {
      const key = `kstn_comment_drafts:${applicationId}`;
      const entries = Object.entries(fieldThreads).filter(([, list]) => list.length > 0);
      if (entries.length === 0) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(Object.fromEntries(entries)));
      }
    } catch {
      // Bỏ qua: nháp vẫn giữ trong state của phiên làm việc.
    }
  }, [fieldThreads, applicationId]);

  return { fieldThreads, setFieldThreads };
}

interface UseThreadDraftsArgs {
  fieldThreads: Record<string, FieldThread[]>;
  orderedCriteria: any[];
  selectedCode: string | null;
  setFieldThreads: Dispatch<SetStateAction<Record<string, FieldThread[]>>>;
}

// Dữ liệu phái sinh của tiêu chí đang chọn + thao tác nháp,
// tách từ application-detail-view.tsx (không đổi logic).
export function useThreadDrafts({
  fieldThreads,
  orderedCriteria,
  selectedCode,
  setFieldThreads,
}: UseThreadDraftsArgs) {
  const selectedItem = useMemo(
    () => orderedCriteria.find((c: any) => c.criterion.code === selectedCode) ?? null,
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
    const fromSnap = selectedSnap.files ?? selectedSnap.evidenceFiles ?? [];
    return Array.isArray(fromSnap) ? fromSnap : [];
  }, [selectedSnap]);

  const currentThreads = useMemo(
    () => (selectedCriterion ? (fieldThreads[selectedCriterion.code] ?? []) : []),
    [fieldThreads, selectedCriterion],
  );
  const annotateCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of currentThreads) {
      map[t.fieldKey] = (map[t.fieldKey] ?? 0) + 1;
    }
    return map;
  }, [currentThreads]);

  const threadsByField = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const t of currentThreads) {
      if (!map[t.fieldKey]) {
        map[t.fieldKey] = [];
      }
      map[t.fieldKey].push(t.text);
    }
    return map;
  }, [currentThreads]);

  /** Chấm đạt/không đạt sẽ xóa bình luận nháp của tiêu chí (đã xác nhận ở menu). */
  const clearCurrentThreads = () => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => {
      if (!prev[code]) {
        return prev;
      }
      const next = { ...prev };
      delete next[code];
      return next;
    });
  };

  const handleSaveThread = (
    activeAnnotateField: { key: string; label: string } | null,
    composerText: string,
  ) => {
    if (!selectedCriterion || !activeAnnotateField || !composerText.trim()) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: [
        ...(prev[code] ?? []),
        {
          fieldKey: activeAnnotateField.key,
          fieldLabel: activeAnnotateField.label,
          text: composerText.trim(),
          at: Date.now(),
        },
      ],
    }));
  };

  const handleDeleteThread = (index: number) => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: (prev[code] ?? []).filter((_, i) => i !== index),
    }));
  };

  /** Xóa bình luận inline của 1 trường/tệp (index trong danh sách của trường đó). */
  const handleDeleteFieldThread = (fieldKey: string, indexInField: number) => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    let seen = -1;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: (prev[code] ?? []).filter((t) => {
        if (t.fieldKey !== fieldKey) {
          return true;
        }
        seen += 1;
        return seen !== indexInField;
      }),
    }));
  };

  return {
    annotateCounts,
    clearCurrentThreads,
    currentThreads,
    evidenceFiles,
    formAttributes,
    handleDeleteFieldThread,
    handleDeleteThread,
    handleSaveThread,
    selectedAch,
    selectedCriterion,
    selectedItem,
    selectedSnap,
    threadsByField,
  };
}

export type ThreadDrafts = ReturnType<typeof useThreadDrafts>;
