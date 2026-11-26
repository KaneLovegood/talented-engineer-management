'use client';

import { Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { CriterionSectionBlock } from '@/features/scoring/types/scoring.types';

import {
  GoogleFormCard,
  GoogleFormUnderlineInput,
  GoogleFormUnderlineTextarea,
} from './builder/ui/google-form-primitives';

export interface FormSectionCardProps {
  block: CriterionSectionBlock;
  isActive: boolean;
  isDragging?: boolean;
  onSelect: () => void;
  onUpdate: (updated: CriterionSectionBlock) => void;
  onDelete: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export function FormSectionCard({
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
}: FormSectionCardProps) {
  const [isHandleHovered, setIsHandleHovered] = useState(false);
  const canDrag = isHandleHovered || Boolean(isDragging);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => {
        titleInputRef.current?.focus();
        if (block.title === 'Phần mới không có tiêu đề') {
          titleInputRef.current?.select();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isActive, block.title]);

  return (
    <div>
      {/* Google Forms attached section pill tab */}
      <div className="bg-accent text-accent-on inline-flex items-center rounded-t-lg px-4 py-1.5 text-xs font-medium tracking-wide">
        Phần biểu mẫu
      </div>

      <GoogleFormCard
        ref={cardRef}
        accentTopBand
        accentTopThickness="section"
        isActive={isActive}
        isDragging={isDragging}
        showDragHandle
        draggable={canDrag}
        ariaLabel={`Phần: ${block.title || 'Chưa đặt tên'}`}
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
        className="rounded-tl-none"
      >
        {isActive ? (
          <div className="space-y-3">
            <GoogleFormUnderlineInput
              ref={titleInputRef}
              type="text"
              value={block.title}
              onChange={(e) => onUpdate({ ...block, title: e.target.value })}
              placeholder="Phần không có tiêu đề"
              aria-label="Tiêu đề phần"
              className="text-xl font-normal"
            />
            <GoogleFormUnderlineTextarea
              value={block.description ?? ''}
              onChange={(e) => onUpdate({ ...block, description: e.target.value })}
              placeholder="Mô tả (tùy chọn)"
              aria-label="Mô tả phần"
              subtleRestingLine
            />
            <div className="border-line/60 mt-4 flex items-center justify-end border-t pt-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                title="Xóa phần này"
                aria-label="Xóa phần này"
                className="text-fg-muted hover:bg-danger-soft/60 hover:text-danger flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex cursor-pointer items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="text-fg text-xl leading-snug font-normal">
                {block.title || 'Phần không có tiêu đề'}
              </h3>
              {block.description && (
                <p className="text-fg-muted mt-1.5 text-sm leading-relaxed whitespace-pre-line">
                  {block.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title="Xóa phần này"
              aria-label="Xóa phần này"
              className="text-fg-subtle hover:bg-danger-soft/60 hover:text-danger flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-0 transition-all group-hover/gcard:opacity-100 focus-visible:opacity-100"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </GoogleFormCard>
    </div>
  );
}
