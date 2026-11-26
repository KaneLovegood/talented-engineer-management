'use client';

import { Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { CriterionTextBlock } from '@/features/scoring/types/scoring.types';

import {
  GoogleFormCard,
  GoogleFormUnderlineInput,
  GoogleFormUnderlineTextarea,
} from './builder/ui/google-form-primitives';

export interface FormTextBlockProps {
  block: CriterionTextBlock;
  isActive: boolean;
  isDragging?: boolean;
  onSelect: () => void;
  onUpdate: (updated: CriterionTextBlock) => void;
  onDelete: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export function FormTextBlock({
  block,
  isActive,
  isDragging,
  onDelete,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onSelect,
  onUpdate,
}: FormTextBlockProps) {
  const [isHandleHovered, setIsHandleHovered] = useState(false);
  const canDrag = isHandleHovered || Boolean(isDragging);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => {
        titleInputRef.current?.focus();
        if (block.title === 'Tiêu đề ghi chú') {
          titleInputRef.current?.select();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isActive, block.title]);

  return (
    <GoogleFormCard
      ref={cardRef}
      isActive={isActive}
      isDragging={isDragging}
      showDragHandle
      draggable={canDrag}
      ariaLabel={`Ghi chú: ${block.title ?? 'Tiêu đề ghi chú'}`}
      onSelect={onSelect}
      onDragHandleEnter={() => setIsHandleHovered(true)}
      onDragHandleLeave={() => setIsHandleHovered(false)}
      onDragHandleMouseDown={() => setIsHandleHovered(true)}
      onDragStart={onDragStart}
      onDragEnd={(e) => {
        setIsHandleHovered(false);
        onDragEnd?.(e);
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {isActive ? (
        <div className="space-y-3">
          <GoogleFormUnderlineInput
            ref={titleInputRef}
            type="text"
            value={block.title ?? ''}
            onChange={(e) => onUpdate({ ...block, title: e.target.value })}
            placeholder="Tiêu đề hướng dẫn (tùy chọn)"
            aria-label="Tiêu đề khối văn bản"
            className="text-base font-medium"
          />
          <GoogleFormUnderlineTextarea
            value={block.description}
            onChange={(e) => onUpdate({ ...block, description: e.target.value })}
            placeholder="Nhập nội dung thông tin, lưu ý cho sinh viên..."
            aria-label="Nội dung hướng dẫn"
            subtleRestingLine
          />
          <div className="border-line/60 mt-4 flex items-center justify-end border-t pt-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title="Xóa khối này"
              aria-label="Xóa khối này"
              className="text-fg-muted hover:bg-danger-soft/60 hover:text-danger flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex cursor-pointer items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            {block.title && (
              <h4 className="text-fg text-base leading-snug font-medium">{block.title}</h4>
            )}
            <p className="text-fg-muted mt-1 text-sm leading-relaxed whitespace-pre-line">
              {block.description || 'Chưa có nội dung mô tả.'}
            </p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Xóa khối này"
            aria-label="Xóa khối này"
            className="text-fg-subtle hover:bg-danger-soft/60 hover:text-danger flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-0 transition-all group-hover/gcard:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </GoogleFormCard>
  );
}
