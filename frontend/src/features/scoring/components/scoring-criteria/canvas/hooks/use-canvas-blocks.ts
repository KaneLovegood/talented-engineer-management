'use client';

import { useMutation } from '@tanstack/react-query';
import { type DragEvent, useState } from 'react';

import {
  type CanvasBlockStyle,
  type CanvasBlockType,
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';
import { notification } from '@/lib/notification';

interface UseCanvasBlocksArgs {
  initialBlocks?: CanvasDocumentBlock[] | null;
  onSave: (blocks: CanvasDocumentBlock[]) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
}

// State khối + CRUD/sắp xếp/kéo-thả/lưu, tách từ application-form-canvas.tsx.
export function useCanvasBlocks({ initialBlocks, onSave, onSaved }: UseCanvasBlocksArgs) {
  // Khởi tạo danh sách blocks từ template hiện tại hoặc template mặc định đã chuẩn hóa
  const [blocks, setBlocks] = useState<CanvasDocumentBlock[]>(() => {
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
  });

  const [activeBlockId, setActiveBlockId] = useState<string | null>(() => {
    return DEFAULT_CANVAS_BLOCKS[0]?.id || null;
  });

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

  // Cập nhật nội dung cho block
  const updateBlockContent = (id: string, partial: Partial<CanvasDocumentBlock>) => {
    setBlocks((prev) => prev.map((blk) => (blk.id === id ? { ...blk, ...partial } : blk)));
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

  // Xóa khối
  const deleteBlock = (id: string) => {
    if (blocks.length <= 1) {
      notification.warning('Tờ đơn cần giữ lại ít nhất một khối nội dung.');
      return;
    }
    const newBlocks = blocks.filter((b) => b.id !== id);
    setBlocks(newBlocks);
    if (activeBlockId === id) {
      setActiveBlockId(newBlocks[0]?.id || null);
    }
  };

  // Nhân bản khối
  const duplicateBlock = (block: CanvasDocumentBlock, index: number) => {
    const newId = `blk-${Date.now()}`;
    const duplicated: CanvasDocumentBlock = {
      ...JSON.parse(JSON.stringify(block)),
      id: newId,
    };
    const newBlocks = [...blocks];
    newBlocks.splice(index + 1, 0, duplicated);
    setBlocks(newBlocks);
    setActiveBlockId(newId);
  };

  // Thêm khối mới đa dạng
  const addNewBlock = (type: CanvasBlockType) => {
    const newId = `blk-${Date.now()}`;
    let newBlock: CanvasDocumentBlock;

    switch (type) {
      case 'CUSTOM_LINE_1COL':
        newBlock = {
          id: newId,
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
        break;

      case 'CUSTOM_LINE_2COL':
        newBlock = {
          id: newId,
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
        break;

      case 'ACHIEVEMENT_CUSTOM':
        newBlock = {
          id: newId,
          type: 'ACHIEVEMENT_CUSTOM',
          content: 'Tiêu chí / Thành tích bổ sung:',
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
        break;

      case 'LOCATION_DATE':
        newBlock = {
          id: newId,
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
        break;

      case 'SIGNATURE':
        newBlock = {
          id: newId,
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
        break;

      case 'DIVIDER':
        newBlock = {
          id: newId,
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
        break;

      case 'CUSTOM_TEXT':
      default:
        newBlock = {
          id: newId,
          type: 'CUSTOM_TEXT',
          content: 'Khối văn bản ghi chú hoặc cam kết mới...',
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

    setBlocks((prev) => [...prev, newBlock]);
    setActiveBlockId(newId);
    notification.success('Đã thêm khối mới vào tờ đơn.');
    return newId;
  };

  // Khôi phục mẫu chuẩn
  const handleResetToDefault = () => {
    setIsResetModalOpen(true);
  };

  const handleConfirmReset = () => {
    setBlocks(DEFAULT_CANVAS_BLOCKS);
    setActiveBlockId(DEFAULT_CANVAS_BLOCKS[0]?.id || null);
    setIsResetModalOpen(false);
    notification.info('Đã khôi phục bố cục chuẩn Phụ lục 1.');
  };

  return {
    activeBlock,
    activeBlockId,
    activeBlockIndex,
    addNewBlock,
    blocks,
    deleteBlock,
    dragOverIndex,
    draggedIndex,
    duplicateBlock,
    handleConfirmReset,
    handleDragOver,
    handleDragStart,
    handleDrop,
    handleResetToDefault,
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
  };
}

export type CanvasBlocks = ReturnType<typeof useCanvasBlocks>;
