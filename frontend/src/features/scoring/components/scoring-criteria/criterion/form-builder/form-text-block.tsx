'use client';

import { GripVertical, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { CriterionTextBlock } from '@/features/scoring/types/scoring.types';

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
    <div
      ref={cardRef}
      role="region"
      aria-label={`Ghi chú: ${block.title ?? 'Tiêu đề ghi chú'}`}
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
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-slate-700 uppercase">
          Khối văn bản / Hướng dẫn
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Xóa khối này"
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
                Tiêu đề (tùy chọn)
              </label>
              <input
                ref={titleInputRef}
                type="text"
                value={block.title ?? ''}
                onChange={(e) => onUpdate({ ...block, title: e.target.value })}
                placeholder="Nhập tiêu đề hoặc ghi chú..."
                className="border-line focus:border-accent mt-1 w-full border-b bg-transparent py-1.5 text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Nội dung mô tả *
              </label>
              <textarea
                rows={3}
                value={block.description}
                onChange={(e) => onUpdate({ ...block, description: e.target.value })}
                placeholder="Nhập nội dung thông tin, lưu ý cho sinh viên..."
                className="border-line focus:border-accent mt-1 w-full resize-y rounded-md border bg-white p-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </>
        ) : (
          <div className="cursor-pointer">
            {block.title && <h4 className="text-sm font-semibold text-slate-900">{block.title}</h4>}
            <p className="mt-1 text-xs whitespace-pre-line text-slate-600">
              {block.description || 'Chưa có nội dung mô tả.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
