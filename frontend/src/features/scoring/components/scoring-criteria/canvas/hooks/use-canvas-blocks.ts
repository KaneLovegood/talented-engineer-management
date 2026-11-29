'use client';

import { useMutation } from '@tanstack/react-query';
import { type DragEvent, useState } from 'react';

import {
  type CanvasBlockStyle,
  type CanvasBlockType,
  type CanvasDocumentBlock,
  type CriterionFieldSeparator,
  DEFAULT_CANVAS_BLOCKS,
  escapeHtml,
} from '@/features/admission-cycles/types/application-form-template.types';
import { useCanvasHistory } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-history';
import { findAchievementInsertIndex } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { criterionPlaceholder } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import { notification } from '@/lib/notification';

interface UseCanvasBlocksArgs {
  initialBlocks?: CanvasDocumentBlock[] | null;
  onSave: (blocks: CanvasDocumentBlock[]) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
}

function createBlockByType(type: CanvasBlockType, id: string): CanvasDocumentBlock {
  switch (type) {
    case 'CUSTOM_LINE_1COL':
      return {
        id,
        type: 'CUSTOM_LINE_1COL',
        content: 'Thông tin bổ sung:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'CUSTOM_LINE_2COL':
      return {
        id,
        type: 'CUSTOM_LINE_2COL',
        leftTitle: 'Thông tin 1:',
        rightTitle: 'Thông tin 2:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'ACHIEVEMENT_CUSTOM':
      return {
        id,
        type: 'ACHIEVEMENT_CUSTOM',
        content: 'Tiêu chí / Thành tích:',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 2,
          marginBottom: 4,
        },
      };

    case 'LOCATION_DATE':
      return {
        id,
        type: 'LOCATION_DATE',
        content: 'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...',
        style: {
          align: 'right',
          fontSize: 11,
          fontWeight: 'normal',
          fontStyle: 'italic',
          textDecoration: 'none',
          marginTop: 8,
          marginBottom: 8,
        },
      };

    case 'SIGNATURE':
      return {
        id,
        type: 'SIGNATURE',
        leftTitle: '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>',
        leftSubtitle: '<em>(Ký và ghi rõ họ tên)</em>',
        leftAlign: 'center',
        rightTitle: '<strong>Kính đơn</strong>',
        rightSubtitle: '<em>(Sinh viên ký và ghi rõ họ tên)</em>',
        rightAlign: 'center',
        style: {
          align: 'center',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 4,
          marginBottom: 10,
        },
      };

    case 'DIVIDER':
      return {
        id,
        type: 'DIVIDER',
        style: {
          align: 'center',
          fontSize: 11,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 8,
          marginBottom: 8,
        },
      };

    case 'CUSTOM_TEXT':
    default:
      return {
        id,
        type: 'CUSTOM_TEXT',
        content: 'Đoạn văn bản ghi chú hoặc lời cam kết mới...',
        style: {
          align: 'left',
          fontSize: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          textDecoration: 'none',
          marginTop: 4,
          marginBottom: 4,
        },
      };
  }
}

// State mục + lịch sử Undo/Redo + CRUD/chèn đúng vị trí/sắp xếp/kéo-thả/lưu.
export function useCanvasBlocks({ initialBlocks, onSave, onSaved }: UseCanvasBlocksArgs) {
  // Khởi tạo danh sách mục từ template hiện tại hoặc template mặc định đã chuẩn hóa
  const { blocks, canRedo, canUndo, redo, setBlocks, setBlocksCoalesced, undo } = useCanvasHistory(
    () => {
      const sourceBlocks = initialBlocks;
      if (sourceBlocks && sourceBlocks.length > 0) {
        const hasOldGroupedBlock = sourceBlocks.some(
          (b) => b.type === 'STUDENT_INFO' || b.type === 'ACHIEVEMENT_LIST',
        );
        if (hasOldGroupedBlock) {
          return DEFAULT_CANVAS_BLOCKS;
        }
        return sourceBlocks;
      }
      return DEFAULT_CANVAS_BLOCKS;
    },
  );

  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);

  const activeBlock = blocks.find((b) => b.id === activeBlockId);
  const activeBlockIndex = blocks.findIndex((b) => b.id === activeBlockId);

  // State hỗ trợ Drag & Drop Native
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // State xác nhận khôi phục mẫu chuẩn (Popup modal thay cho browser alert/confirm)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Mutation lưu mẫu đơn
  const saveMutation = useMutation({
    mutationFn: (newBlocks: CanvasDocumentBlock[]) => onSave(newBlocks),
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Không thể lưu mẫu đơn xét tuyển.';
      notification.error(Array.isArray(msg) ? msg.join(' ') : msg);
    },
    onSuccess: (result) => {
      onSaved?.(result);
    },
  });

  // Cập nhật style cho block đang chọn
  const updateActiveBlockStyle = (partialStyle: Partial<CanvasBlockStyle>) => {
    if (!activeBlockId) {
      return;
    }
    setBlocks((prev) =>
      prev.map((blk) =>
        blk.id === activeBlockId
          ? {
              ...blk,
              style: {
                ...blk.style,
                ...partialStyle,
              },
            }
          : blk,
      ),
    );
  };

  // Cập nhật nội dung cho block (gom nhóm gõ chữ liên tiếp trong 600ms thành 1 bước Undo)
  const updateBlockContent = (id: string, partial: Partial<CanvasDocumentBlock>) => {
    setBlocksCoalesced(
      (prev) => prev.map((blk) => (blk.id === id ? { ...blk, ...partial } : blk)),
      `text:${id}`,
    );
  };

  const setFieldLabelVisible = (
    blockId: string,
    code: string,
    fieldKey: string,
    visible: boolean,
  ) => {
    setBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== blockId) {
          return block;
        }
        const normalizedCode = code.toUpperCase();
        const hidden = block.hiddenFieldLabels?.[normalizedCode] ?? [];
        const nextHidden = visible
          ? hidden.filter((key) => key !== fieldKey)
          : Array.from(new Set([...hidden, fieldKey]));
        return {
          ...block,
          hiddenFieldLabels: { ...block.hiddenFieldLabels, [normalizedCode]: nextHidden },
        };
      }),
    );
  };

  const updateCriterionDisplay = (
    blockId: string,
    code: string,
    config: { hiddenFieldKeys: string[]; separator: CriterionFieldSeparator },
  ) => {
    setBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== blockId) {
          return block;
        }
        const normalizedCode = code.toUpperCase();
        const nextHiddenMap: Record<string, string[]> = { ...(block.hiddenFieldLabels ?? {}) };
        if (config.hiddenFieldKeys.length > 0) {
          nextHiddenMap[normalizedCode] = Array.from(new Set(config.hiddenFieldKeys));
        } else {
          delete nextHiddenMap[normalizedCode];
        }

        const nextSeparatorMap: Record<string, CriterionFieldSeparator> = {
          ...(block.fieldSeparators ?? {}),
        };
        if (config.separator !== 'comma') {
          nextSeparatorMap[normalizedCode] = config.separator;
        } else {
          delete nextSeparatorMap[normalizedCode];
        }

        return {
          ...block,
          fieldSeparators: Object.keys(nextSeparatorMap).length > 0 ? nextSeparatorMap : undefined,
          hiddenFieldLabels: Object.keys(nextHiddenMap).length > 0 ? nextHiddenMap : undefined,
        };
      }),
    );
  };

  // Di chuyển khối Lên / Xuống
  const moveBlock = (index: number, direction: 'UP' | 'DOWN') => {
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) {
      return;
    }

    const newBlocks = [...blocks];
    const [moved] = newBlocks.splice(index, 1);
    newBlocks.splice(targetIndex, 0, moved);
    setBlocks(newBlocks);
  };

  // Drag & Drop handlers
  const handleDragStart = (e: DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const newBlocks = [...blocks];
    const [draggedItem] = newBlocks.splice(draggedIndex, 1);
    newBlocks.splice(index, 0, draggedItem);

    setBlocks(newBlocks);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setActiveBlockId(draggedItem.id);
  };

  // Xóa mục
  const deleteBlock = (id: string) => {
    if (blocks.length <= 1) {
      notification.warning('Tờ đơn cần giữ lại ít nhất một mục nội dung.');
      return;
    }
    const newBlocks = blocks.filter((b) => b.id !== id);
    setBlocks(newBlocks);
    if (activeBlockId === id) {
      setActiveBlockId(null);
    }
  };

  // Nhân bản mục
  const duplicateBlock = (block: CanvasDocumentBlock, index: number) => {
    const newId = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const duplicated: CanvasDocumentBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: newId,
    };
    const newBlocks = [...blocks];
    newBlocks.splice(index + 1, 0, duplicated);
    setBlocks(newBlocks);
    setActiveBlockId(newId);
    return newId;
  };

  // Chèn mục mới vào đúng vị trí chỉ định trên tờ đơn
  const insertBlockAt = (type: CanvasBlockType, insertIndex: number) => {
    const newId = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newBlock = createBlockByType(type, newId);

    setBlocks((prev) => {
      const safeIndex = Math.max(0, Math.min(insertIndex, prev.length));
      const next = [...prev];
      next.splice(safeIndex, 0, newBlock);
      return next;
    });
    setActiveBlockId(newId);
    return newId;
  };

  // Thêm mục mới vào cuối đơn (giữ tương thích)
  const addNewBlock = (type: CanvasBlockType) => {
    return insertBlockAt(type, Number.MAX_SAFE_INTEGER);
  };

  // Tự động tạo các mục tiêu chí cho danh sách tiêu chí chưa gắn và chèn ngay sau vùng thành tích
  const insertAchievementBlocksForCriteria = (
    criteriaList: readonly AssignableCriterionOption[],
  ): string | null => {
    if (criteriaList.length === 0) {
      return null;
    }
    const baseTs = Date.now();
    const createdBlocks: CanvasDocumentBlock[] = criteriaList.map((item, idx) => ({
      id: `blk-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'ACHIEVEMENT_CUSTOM',
      content: `${escapeHtml(item.name)}: ${criterionPlaceholder(item.code)}`,
      style: {
        align: 'left',
        fontSize: 12,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
        marginTop: 2,
        marginBottom: 4,
      },
    }));

    setBlocks((prev) => {
      const insertIndex = findAchievementInsertIndex(prev);
      const next = [...prev];
      next.splice(insertIndex, 0, ...createdBlocks);
      return next;
    });
    const firstId = createdBlocks[0]?.id ?? null;
    if (firstId) {
      setActiveBlockId(firstId);
    }
    return firstId;
  };

  const handleUndo = () => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      activeEl.blur();
    }
    undo();
  };

  const handleRedo = () => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      activeEl.blur();
    }
    redo();
  };

  // Khôi phục mặc định về mẫu chuẩn Phụ lục 1 (có lưu lịch sử để Hoàn tác nếu bấm nhầm)
  const handleResetToDefault = () => {
    setIsResetModalOpen(true);
  };

  const handleConfirmReset = () => {
    setBlocks(DEFAULT_CANVAS_BLOCKS);
    setActiveBlockId(null);
    setIsResetModalOpen(false);
    notification.info(
      'Đã khôi phục mặc định về bố cục chuẩn Phụ lục 1. Bạn vẫn có thể bấm Hoàn tác.',
    );
  };

  return {
    activeBlock,
    activeBlockId,
    activeBlockIndex,
    addNewBlock,
    blocks,
    canRedo,
    canUndo,
    deleteBlock,
    dragOverIndex,
    draggedIndex,
    duplicateBlock,
    handleConfirmReset,
    handleDragOver,
    handleDragStart,
    handleDrop,
    handleRedo,
    handleResetToDefault,
    handleUndo,
    insertAchievementBlocksForCriteria,
    insertBlockAt,
    isResetModalOpen,
    moveBlock,
    saveMutation,
    setActiveBlockId,
    setBlocks,
    setDragOverIndex,
    setDraggedIndex,
    setFieldLabelVisible,
    setIsResetModalOpen,
    updateActiveBlockStyle,
    updateBlockContent,
    updateCriterionDisplay,
  };
}

export type CanvasBlocks = ReturnType<typeof useCanvasBlocks>;
