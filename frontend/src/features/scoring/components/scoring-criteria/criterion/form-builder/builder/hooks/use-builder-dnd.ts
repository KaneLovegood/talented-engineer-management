'use client';

import { useEffect, useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionFormLayout,
  CriterionQuestionBlock,
} from '@/features/scoring/types/scoring.types';

import { normalizeFormLayout } from '../../form-layout.adapter';

export function useBuilderDragAndDrop(
  resolvedLayout: CriterionFormLayout,
  fields: AchievementAttributeField[],
  fieldsMap: Map<string, AchievementAttributeField>,
  setFormLayout: React.Dispatch<React.SetStateAction<CriterionFormLayout>>,
) {
  const [draggedBlockIndex, setDraggedBlockIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const findFileIndex = (blocks: CriterionFormLayout['blocks']) =>
    blocks.findIndex(
      (b) =>
        b.type === 'QUESTION' &&
        fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
    );

  const handleDragStart = (e: React.DragEvent, index: number) => {
    const targetBlock = resolvedLayout.blocks[index];
    if (
      targetBlock &&
      targetBlock.type === 'QUESTION' &&
      fieldsMap.get((targetBlock as CriterionQuestionBlock).fieldKey)?.type === 'file'
    ) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'BUTTON' ||
        target.isContentEditable)
    ) {
      e.preventDefault();
      return;
    }
    setDraggedBlockIndex(index);
    setDropIndex(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragEnd = () => {
    setDraggedBlockIndex(null);
    setDropIndex(null);
  };

  const handleCardDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedBlockIndex === null) {
      return;
    }
    const fileIndex = findFileIndex(resolvedLayout.blocks);
    const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;
    const targetBlock = resolvedLayout.blocks[index];
    const isTargetFile =
      targetBlock?.type === 'QUESTION' &&
      fieldsMap.get((targetBlock as CriterionQuestionBlock).fieldKey)?.type === 'file';
    let targetDropIndex: number;
    if (isTargetFile) {
      targetDropIndex = index;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      targetDropIndex = e.clientY < midY ? index : index + 1;
    }
    if (targetDropIndex > maxDropIndex) {
      targetDropIndex = maxDropIndex;
    }
    if (targetDropIndex !== dropIndex) {
      setDropIndex(targetDropIndex);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedBlockIndex === null || dropIndex === null) {
      handleDragEnd();
      return;
    }
    const fileIndex = findFileIndex(resolvedLayout.blocks);
    const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;
    const clampedDropIndex = Math.min(dropIndex, maxDropIndex);
    let targetIndex = clampedDropIndex;
    if (draggedBlockIndex < clampedDropIndex) {
      targetIndex = clampedDropIndex - 1;
    }
    if (targetIndex !== draggedBlockIndex) {
      setFormLayout((prev) => {
        const blocks = [...prev.blocks];
        const [dragged] = blocks.splice(draggedBlockIndex, 1);
        blocks.splice(targetIndex, 0, dragged);
        return normalizeFormLayout({ version: 1, blocks }, fields);
      });
    }
    handleDragEnd();
  };

  const showIndicator =
    draggedBlockIndex !== null &&
    dropIndex !== null &&
    dropIndex !== draggedBlockIndex &&
    dropIndex !== draggedBlockIndex + 1;

  useEffect(() => {
    if (draggedBlockIndex === null) {
      return;
    }
    let animId: number;
    let lastY: number | null = null;
    let lastX: number | null = null;

    const updateDropFromCoords = (clientX: number, clientY: number) => {
      const fileIndex = findFileIndex(resolvedLayout.blocks);
      const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;
      const el = document.elementFromPoint(clientX, clientY)?.closest('[data-block-index]');
      if (el) {
        const idx = Number(el.getAttribute('data-block-index'));
        if (!Number.isNaN(idx)) {
          const rect = el.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          const targetDropIndex = Math.min(clientY < midY ? idx : idx + 1, maxDropIndex);
          setDropIndex(targetDropIndex);
          return;
        }
      }
      const allBlocks = document.querySelectorAll('[data-block-index]');
      if (allBlocks.length > 0) {
        const firstRect = allBlocks[0].getBoundingClientRect();
        if (clientY < firstRect.top) {
          setDropIndex(0);
          return;
        }
        const lastRect = allBlocks[allBlocks.length - 1].getBoundingClientRect();
        if (clientY > lastRect.bottom) {
          setDropIndex(maxDropIndex);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      window.scrollBy({ top: e.deltaY, behavior: 'auto' });
      updateDropFromCoords(e.clientX, e.clientY);
    };

    const handleGlobalDragOver = (e: DragEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const handleGlobalDragEnd = () => {
      setDraggedBlockIndex(null);
      setDropIndex(null);
    };

    const autoScrollLoop = () => {
      if (lastY !== null && lastX !== null) {
        const edgeSize = 100;
        const viewHeight = window.innerHeight;
        let speed = 0;
        if (lastY < edgeSize) {
          speed = -Math.ceil(((edgeSize - lastY) / edgeSize) * 15);
        } else if (lastY > viewHeight - edgeSize) {
          speed = Math.ceil(((lastY - (viewHeight - edgeSize)) / edgeSize) * 15);
        }
        if (speed !== 0) {
          window.scrollBy({ top: speed, behavior: 'auto' });
          updateDropFromCoords(lastX, lastY);
        }
      }
      animId = requestAnimationFrame(autoScrollLoop);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('dragover', handleGlobalDragOver);
    window.addEventListener('dragend', handleGlobalDragEnd);
    animId = requestAnimationFrame(autoScrollLoop);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('dragover', handleGlobalDragOver);
      window.removeEventListener('dragend', handleGlobalDragEnd);
      cancelAnimationFrame(animId);
    };
  }, [draggedBlockIndex]);

  return {
    draggedBlockIndex,
    dropIndex,
    handleCardDragOver,
    handleDragEnd,
    handleDragStart,
    handleDrop,
    setDropIndex,
    showIndicator,
  };
}
