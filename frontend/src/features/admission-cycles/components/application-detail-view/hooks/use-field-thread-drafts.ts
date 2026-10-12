'use client';

import { useCallback, useEffect, useState } from 'react';

import type { FieldThread } from '@/features/admission-cycles/components/application-detail-view/lib/application-detail-helpers';

function loadDrafts(applicationId: string): Record<string, FieldThread[]> {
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
}

export function useFieldThreadDrafts(applicationId: string) {
  const [fieldThreads, setFieldThreads] = useState<Record<string, FieldThread[]>>(() =>
    loadDrafts(applicationId),
  );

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

  /** Chấm đạt/không đạt sẽ xóa bình luận nháp của tiêu chí (đã xác nhận ở menu). */
  const clearThreadsForCode = useCallback((code: string) => {
    setFieldThreads((prev) => {
      if (!prev[code]) {
        return prev;
      }
      const next = { ...prev };
      delete next[code];
      return next;
    });
  }, []);

  const saveThread = useCallback(
    (code: string, field: { key: string; label: string }, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      setFieldThreads((prev) => ({
        ...prev,
        [code]: [
          ...(prev[code] ?? []),
          { fieldKey: field.key, fieldLabel: field.label, text: trimmed, at: Date.now() },
        ],
      }));
    },
    [],
  );

  /** Xóa bình luận inline của 1 trường/tệp (index trong danh sách của trường đó). */
  const deleteFieldThreadAt = useCallback(
    (code: string, fieldKey: string, indexInField: number) => {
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
    },
    [],
  );

  const deleteThreadAt = useCallback((code: string, index: number) => {
    setFieldThreads((prev) => ({
      ...prev,
      [code]: (prev[code] ?? []).filter((_, i) => i !== index),
    }));
  }, []);

  return {
    clearThreadsForCode,
    deleteFieldThreadAt,
    deleteThreadAt,
    fieldThreads,
    saveThread,
    setFieldThreads,
  };
}

export type FieldThreadDrafts = ReturnType<typeof useFieldThreadDrafts>;
