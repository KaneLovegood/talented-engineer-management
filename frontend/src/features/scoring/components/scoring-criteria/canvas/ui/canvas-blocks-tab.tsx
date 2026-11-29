'use client';

import {
  Award,
  CalendarDays,
  CaseSensitive,
  Columns2,
  FilePlus2,
  Minus,
  PenLine,
  Plus,
} from 'lucide-react';

import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';
import {
  INSERTABLE_BLOCK_CATALOG,
  INSERTABLE_BLOCK_GROUPS,
  type InsertableBlockIconKey,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';

function renderCatalogIcon(iconKey: InsertableBlockIconKey) {
  switch (iconKey) {
    case 'award':
      return (
        <span className="bg-warn-soft text-warn mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <Award className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'line-1col':
      return (
        <span className="bg-drive-blue-container/80 text-drive-blue-on-container mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <FilePlus2 className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'line-2col':
      return (
        <span className="bg-drive-blue-container/80 text-drive-blue-on-container mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <Columns2 className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'text':
      return (
        <span className="bg-surface-2 text-fg-muted mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <CaseSensitive className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'calendar':
      return (
        <span className="bg-surface-2 text-fg-muted mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <CalendarDays className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'signature':
      return (
        <span className="bg-surface-2 text-fg-muted mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <PenLine className="size-4.5" aria-hidden="true" />
        </span>
      );
    case 'divider':
    default:
      return (
        <span className="bg-surface-2 text-fg-muted mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg">
          <Minus className="size-4.5" aria-hidden="true" />
        </span>
      );
  }
}

interface CanvasBlocksTabProps {
  isDraft?: boolean;
  onAddBlock: (type: CanvasBlockType) => void;
}

/** Danh sách thêm thành phần mới vào tờ đơn A4 (dạng command menu không viền lồng, theo sáng/tối). */
export function CanvasBlocksTab({ isDraft = true, onAddBlock }: CanvasBlocksTabProps) {
  return (
    <div>
      {INSERTABLE_BLOCK_GROUPS.map((group, groupIdx) => {
        const items = INSERTABLE_BLOCK_CATALOG.filter((item) => item.group === group.id);
        return (
          <div
            key={group.id}
            className={groupIdx > 0 ? 'border-line/70 mt-5 border-t pt-4' : undefined}
          >
            <p className="text-fg-subtle mb-1.5 px-2 text-[11px] font-semibold tracking-[0.05em] uppercase">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {items.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  disabled={!isDraft}
                  onClick={() => onAddBlock(item.type)}
                  className="hover:bg-surface-2 active:bg-surface-3/70 focus-visible:ring-accent/40 group flex w-full cursor-pointer items-start gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-150 outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-45"
                >
                  {renderCatalogIcon(item.icon)}
                  <span className="min-w-0 flex-1">
                    <span className="text-fg block text-[13px] leading-snug font-medium">
                      {item.label}
                    </span>
                    <span className="text-fg-muted mt-0.5 block text-[12px] leading-[1.45]">
                      {item.description}
                    </span>
                  </span>
                  <Plus
                    className="text-drive-blue mt-1 size-4 shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
