'use client';

import { GripVertical, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { CriterionSectionBlock } from '@/features/scoring/types/scoring.types';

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
    <div
      ref={cardRef}
      role="region"
      aria-label={`Phần: ${block.title || 'Chưa đặt tên'}`}
      onClick={onSelect}
      onDragStart={onDragStart}
      onDragEnd={(e) => {
        setIsHandleHovered(false);
        onDragEnd?.(e);
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
      draggable={canDrag}
      className={`group relative rounded-xl border bg-white p-5 transition-all duration-200 sm:p-6 ${
        isDragging ? 'border-dashed border-slate-400 opacity-40' : ''
      } ${
        isActive
          ? 'border-accent ring-accent/15 shadow-md ring-2'
          : 'border-line hover:border-slate-300'
      }`}
    >
      {/* Top Drag Handle */}
      <div className="mb-2 flex items-center justify-center">
        <div
          title="Kéo để thay đổi thứ tự"
          onMouseEnter={() => setIsHandleHovered(true)}
          onMouseLeave={() => setIsHandleHovered(false)}
          onMouseDown={() => setIsHandleHovered(true)}
          className="group-hover:text-accent flex cursor-grab items-center justify-center rounded px-4 py-1 text-slate-400 transition hover:bg-slate-100 active:cursor-grabbing"
        >
          <GripVertical className="size-4 rotate-90" />
        </div>
      </div>

      <div className="flex items-start justify-between gap-4">
        <span className="bg-accent rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase">
          Phần biểu mẫu (Section)
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Xóa phần này"
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {isActive ? (
          <>
            <div>
              <label className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Tiêu đề phần *
              </label>
              <input
                ref={titleInputRef}
                type="text"
                value={block.title}
                onChange={(e) => onUpdate({ ...block, title: e.target.value })}
                placeholder="Nhập tiêu đề phần (ví dụ: Kết quả học tập)..."
                className="border-line focus:border-accent mt-1 w-full border-b bg-transparent py-1.5 text-base font-semibold text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Mô tả phần (tùy chọn)
              </label>
              <textarea
                rows={2}
                value={block.description ?? ''}
                onChange={(e) => onUpdate({ ...block, description: e.target.value })}
                placeholder="Nhập mô tả hoặc hướng dẫn cho phần này..."
                className="border-line focus:border-accent mt-1 w-full resize-y rounded-md border bg-white p-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </>
        ) : (
          <div className="cursor-pointer">
            <h3 className="text-base font-semibold text-slate-900">
              {block.title || 'Phần không có tiêu đề'}
            </h3>
            {block.description && (
              <p className="mt-1 text-xs whitespace-pre-line text-slate-600">{block.description}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
