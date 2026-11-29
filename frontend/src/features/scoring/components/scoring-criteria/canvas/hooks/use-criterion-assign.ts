'use client';

import { type Dispatch, type DragEvent, type SetStateAction, useMemo, useState } from 'react';

import { buildCriterionPreviewItems } from '@/features/admission-cycles/lib/application-form-criterion-preview';
import {
  type CanvasDocumentBlock,
  extractCriterionCodes,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import {
  CRITERION_ASSIGNABLE_BLOCK_TYPES,
  criterionPlaceholder,
  LEGACY_ACHIEVEMENT_KEYS,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import { notification } from '@/lib/notification';

interface UseCriterionAssignArgs {
  blocks: CanvasDocumentBlock[];
  criteria?: AssignableCriterionOption[];
  isDraft: boolean;
  onCriterionAssigned?: (blockId: string, code: string) => void;
  setBlocks: Dispatch<SetStateAction<CanvasDocumentBlock[]>>;
  setDragOverIndex: (value: number | null) => void;
  setDraggedIndex: (value: number | null) => void;
}

// Gán tiêu chí vào khối bằng kéo-thả, tách từ application-form-canvas.tsx.
export function useCriterionAssign({
  blocks,
  criteria,
  isDraft,
  onCriterionAssigned,
  setBlocks,
  setDragOverIndex,
  setDraggedIndex,
}: UseCriterionAssignArgs) {
  // Chế độ gán tiêu chí (chỉ màn bộ tiêu chí truyền host.criteria): tab "Biến
  // tự động" thành panel kéo-thả, các trường thành tích thành vị trí thả.
  const criteriaMode = Boolean(criteria);
  const [draggedCriterionCode, setDraggedCriterionCode] = useState<string | null>(null);
  const [criterionOverBlockId, setCriterionOverBlockId] = useState<string | null>(null);

  const criteriaByCode = useMemo(() => {
    const map = new Map<string, AssignableCriterionOption>();
    for (const c of criteria ?? []) {
      map.set(c.code.toUpperCase(), c);
    }
    return map;
  }, [criteria]);

  const assignedByBlock = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const b of blocks) {
      if (CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(b.type)) {
        map.set(b.id, extractCriterionCodes(b.content ?? ''));
      }
    }
    return map;
  }, [blocks]);

  // Giá trị minh họa của các tiêu chí đã gán (dùng khi xem trước dữ liệu mẫu):
  // thông tin bên trong tiêu chí, ví dụ "Điểm GPA tích lũy: 4".
  const assignedSampleItems = (blockId: string) => {
    const codes = assignedByBlock.get(blockId) ?? [];
    return buildCriterionPreviewItems(codes, criteriaByCode);
  };

  function assignCriterionToBlock(blockId: string, code: string): boolean {
    const normalized = code.toUpperCase();
    const existingOnBlock = assignedByBlock.get(blockId) ?? [];
    if (existingOnBlock.includes(normalized)) {
      notification.warning(`Tiêu chí ${code} đã được gán vào mục này.`);
      return false;
    }

    setBlocks((prev) =>
      prev.map((blk) => {
        if (blk.id !== blockId) {
          return blk;
        }
        const existing = extractCriterionCodes(blk.content ?? '');
        if (existing.includes(normalized)) {
          return blk;
        }
        // Lần gán đầu tiên: bỏ biến legacy {{academicResult}}... để mục chỉ còn
        // "Nhãn: {{criterion:CODE}}" đúng ý đồ hiển thị.
        let base = blk.content ?? '';
        if (existing.length === 0) {
          base = base
            .replace(
              new RegExp(
                `\\s*<strong>\\s*\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}\\s*</strong>`,
                'gi',
              ),
              '',
            )
            .replace(new RegExp(`\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}`, 'gi'), '')
            .trim();
        }
        const spacer = base && !base.endsWith(' ') ? ' ' : '';
        return { ...blk, content: `${base}${spacer}${criterionPlaceholder(code)}` };
      }),
    );
    onCriterionAssigned?.(blockId, normalized);
    return true;
  }

  function removeCriterionFromBlock(blockId: string, code: string) {
    const normalized = code.toUpperCase();
    setBlocks((prev) =>
      prev.map((blk) => {
        if (blk.id !== blockId) {
          return blk;
        }
        const pattern = new RegExp(`\\s*\\{\\{\\s*criterion\\s*:\\s*${code}\\s*\\}\\}`, 'gi');
        const nextHidden = blk.hiddenFieldLabels ? { ...blk.hiddenFieldLabels } : undefined;
        if (nextHidden) {
          delete nextHidden[normalized];
        }
        const nextSeparators = blk.fieldSeparators ? { ...blk.fieldSeparators } : undefined;
        if (nextSeparators) {
          delete nextSeparators[normalized];
        }
        return {
          ...blk,
          content: (blk.content ?? '').replace(pattern, '').trim(),
          fieldSeparators:
            nextSeparators && Object.keys(nextSeparators).length > 0 ? nextSeparators : undefined,
          hiddenFieldLabels:
            nextHidden && Object.keys(nextHidden).length > 0 ? nextHidden : undefined,
        };
      }),
    );
  }

  // Props dùng chung cho hàng drop-target gán tiêu chí trong canvas thiết kế.
  function criterionDropProps(blockId: string) {
    if (!criteriaMode || !isDraft) {
      return {};
    }
    return {
      onDragOver: (e: DragEvent) => {
        if (!draggedCriterionCode) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        if (criterionOverBlockId !== blockId) {
          setCriterionOverBlockId(blockId);
        }
      },
      onDragLeave: () => {
        if (criterionOverBlockId === blockId) {
          setCriterionOverBlockId(null);
        }
      },
      onDrop: (e: DragEvent) => {
        if (!draggedCriterionCode) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const code = draggedCriterionCode || e.dataTransfer.getData('text/plain') || '';
        setCriterionOverBlockId(null);
        setDraggedCriterionCode(null);
        // Xóa cả chỉ báo sắp xếp khối (viền trên) nếu con trỏ từng lướt qua
        // vùng đệm của khối khi đang kéo tiêu chí.
        setDragOverIndex(null);
        setDraggedIndex(null);
        if (code) {
          assignCriterionToBlock(blockId, code);
        }
      },
    };
  }

  function findBlockIdByCriterionCode(code: string): string | null {
    const normalized = code.toUpperCase();
    for (const block of blocks) {
      const assigned = assignedByBlock.get(block.id);
      if (assigned && assigned.includes(normalized)) {
        return block.id;
      }
    }
    return null;
  }

  function findFirstOrphanBlockId(): string | null {
    for (const block of blocks) {
      const assigned = assignedByBlock.get(block.id) ?? [];
      for (const code of assigned) {
        if (!criteriaByCode.has(code.toUpperCase())) {
          return block.id;
        }
      }
    }
    return null;
  }

  return {
    assignCriterionToBlock,
    assignedByBlock,
    assignedSampleItems,
    criteriaByCode,
    criteriaMode,
    criterionDropProps,
    criterionOverBlockId,
    draggedCriterionCode,
    findBlockIdByCriterionCode,
    findFirstOrphanBlockId,
    removeCriterionFromBlock,
    setCriterionOverBlockId,
    setDraggedCriterionCode,
  };
}

export type CriterionAssign = ReturnType<typeof useCriterionAssign>;
