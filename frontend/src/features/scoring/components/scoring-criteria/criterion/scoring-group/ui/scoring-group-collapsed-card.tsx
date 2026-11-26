'use client';

import { Edit2, Grid3X3, Layers, Sliders, Trash2 } from 'lucide-react';

import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

interface ScoringGroupCollapsedCardProps {
  group: ScoringGroup;
  summary: string;
  onExpand: () => void;
  onRemove?: () => void;
}

export function ScoringGroupCollapsedCard({
  group,
  onExpand,
  onRemove,
  summary,
}: ScoringGroupCollapsedCardProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs transition">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <div className="grid size-7 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-2xs">
          {group.method === 'TIERS' && <Layers className="size-3.5" />}
          {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
          {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-accent text-[11px] font-semibold">Cấu hình tính điểm</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-slate-900">
              {group.method === 'TIERS' && 'Mức điểm cố định'}
              {group.method === 'LINEAR' && 'Mức điểm tăng/giảm'}
              {group.method === 'MATRIX' && 'Bảng tra 2 điều kiện'}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{summary}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onExpand}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <Edit2 className="size-3 text-slate-500" />
          <span>Chỉnh sửa</span>
        </button>

        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            title="Xoá quy tắc tính điểm này"
            className="grid size-6 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
