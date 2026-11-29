'use client';

import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react';

import { getApplicationFormPageGuides } from '@/features/admission-cycles/lib/application-form-page-guides';
import {
  AVAILABLE_FORM_VARIABLES,
  type CanvasBlockStyle,
  type CanvasDocumentBlock,
  type FormVariableItem,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { CanvasSidebarTab } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { notification } from '@/lib/notification';

// Công cụ soạn thảo (rich text / biến / xem trước / thanh bên),
// tách từ application-form-canvas.tsx (không đổi logic).
export function useCanvasTools({
  activeBlockId,
  updateActiveBlockStyle,
}: {
  activeBlockId: string | null;
  updateActiveBlockStyle: (partial: Partial<CanvasBlockStyle>) => void;
}) {
  // State chế độ xem trước với dữ liệu mẫu (Live Preview Mode)
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const [pageGuideOffsets, setPageGuideOffsets] = useState<number[]>([]);

  useEffect(() => {
    const paper = paperRef.current;
    if (!paper) {
      return;
    }

    const updatePageGuides = () => {
      const { width, height } = paper.getBoundingClientRect();
      const next = getApplicationFormPageGuides(width, height);
      setPageGuideOffsets((previous) =>
        previous.length === next.length && previous.every((offset, index) => offset === next[index])
          ? previous
          : next,
      );
    };

    updatePageGuides();
    const observer = new ResizeObserver(updatePageGuides);
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  // Tab chức năng thanh công cụ bên phải ('BLOCKS' | 'VARIABLES' | 'STYLE')
  const [activeSidebarTab, setActiveSidebarTab] = useState<CanvasSidebarTab>('BLOCKS');

  // Bộ lọc danh mục biến
  const [activeVariableCategory, setActiveVariableCategory] = useState<
    'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM'
  >('ALL');

  // Thực thi lệnh Rich Text (in đậm, in nghiêng, gạch chân, xóa định dạng) cho vùng chọn bôi đen
  const executeRichCommand = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  // Thay đổi cỡ chữ
  const handleFontSizeChange = (sizePt: number) => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const span = document.createElement('span');
      span.style.fontSize = `${sizePt}pt`;
      try {
        span.appendChild(range.extractContents());
        range.insertNode(span);
        selection.removeAllRanges();
        const newRange = document.createRange();
        newRange.selectNodeContents(span);
        selection.addRange(newRange);
      } catch (e) {
        console.error('Error applying font size:', e);
      }
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.isContentEditable) {
        activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else {
      updateActiveBlockStyle({ fontSize: sizePt });
    }
  };

  // Chèn mã biến động vào vị trí con trỏ hoặc nối vào khối đang chọn
  const insertVariableToCanvas = (
    variable: FormVariableItem,
    setBlocks: Dispatch<SetStateAction<CanvasDocumentBlock[]>>,
  ) => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && activeEl.isContentEditable) {
      document.execCommand('insertText', false, ` ${variable.key} `);
      notification.success(`Đã chèn biến "${variable.label}" vào vị trí con trỏ!`);
      return;
    }

    if (activeBlockId) {
      setBlocks((prev) =>
        prev.map((blk) => {
          if (blk.id !== activeBlockId) {
            return blk;
          }
          return {
            ...blk,
            content: blk.content ? `${blk.content} ${variable.key}` : variable.key,
          };
        }),
      );
      void navigator.clipboard.writeText(variable.key);
      notification.success(
        `Đã chèn và sao chép mã biến "${variable.key}". Bạn có thể dán (Ctrl+V) vào bất kỳ vị trí nào!`,
      );
      return;
    }

    void navigator.clipboard.writeText(variable.key);
    notification.success(
      `Đã sao chép mã biến "${variable.key}". Bạn có thể dán (Ctrl+V) vào mục mong muốn!`,
    );
  };

  // Lọc biến theo danh mục
  const filteredVariables = AVAILABLE_FORM_VARIABLES.filter((v) => {
    if (activeVariableCategory === 'ALL') {
      return true;
    }
    return v.category === activeVariableCategory;
  });

  return {
    activeSidebarTab,
    activeVariableCategory,
    executeRichCommand,
    filteredVariables,
    handleFontSizeChange,
    insertVariableToCanvas,
    isPreviewWithSample,
    pageGuideOffsets,
    paperRef,
    setActiveSidebarTab,
    setActiveVariableCategory,
    setIsPreviewWithSample,
  };
}

export type CanvasTools = ReturnType<typeof useCanvasTools>;
