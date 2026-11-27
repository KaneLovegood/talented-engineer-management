'use client';

import {
  Award,
  CalendarDays,
  CaseSensitive,
  Columns2,
  FilePlus2,
  Minus,
  PenLine,
} from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import { MaterialAddIcon } from '@/components/ui/material-icons';
import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';
import {
  INSERTABLE_BLOCK_CATALOG,
  INSERTABLE_BLOCK_GROUPS,
  type InsertableBlockIconKey,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import { cn } from '@/lib/utils';

function renderCatalogIcon(iconKey: InsertableBlockIconKey) {
  switch (iconKey) {
    case 'award':
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100/90 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
          <Award className="size-4" aria-hidden="true" />
        </span>
      );
    case 'line-1col':
      return (
        <span className="bg-drive-blue-container text-drive-blue-on-container grid size-8 shrink-0 place-items-center rounded-lg">
          <FilePlus2 className="size-4" aria-hidden="true" />
        </span>
      );
    case 'line-2col':
      return (
        <span className="bg-drive-blue-container text-drive-blue-on-container grid size-8 shrink-0 place-items-center rounded-lg">
          <Columns2 className="size-4" aria-hidden="true" />
        </span>
      );
    case 'text':
      return (
        <span className="bg-surface-2 text-fg-muted grid size-8 shrink-0 place-items-center rounded-lg">
          <CaseSensitive className="size-4" aria-hidden="true" />
        </span>
      );
    case 'calendar':
      return (
        <span className="bg-surface-2 text-fg-muted grid size-8 shrink-0 place-items-center rounded-lg">
          <CalendarDays className="size-4" aria-hidden="true" />
        </span>
      );
    case 'signature':
      return (
        <span className="bg-surface-2 text-fg-muted grid size-8 shrink-0 place-items-center rounded-lg">
          <PenLine className="size-4" aria-hidden="true" />
        </span>
      );
    case 'divider':
    default:
      return (
        <span className="bg-surface-2 text-fg-muted grid size-8 shrink-0 place-items-center rounded-lg">
          <Minus className="size-4" aria-hidden="true" />
        </span>
      );
  }
}

export interface CanvasBlockPickerPopoverProps {
  align?: 'start' | 'end';
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSelect: (type: CanvasBlockType) => void;
  open: boolean;
  preferredSide?: 'bottom' | 'top';
}

/**
 * Popover trực quan chọn 1 trong 7 thành phần để chèn vào tờ đơn A4.
 * Portal ra `document.body` qua `AnchoredFloatingPortal` để không bị cắt mép hay méo tỷ lệ khi A4 thu phóng.
 */
export function CanvasBlockPickerPopover({
  align = 'start',
  anchorRef,
  onClose,
  onSelect,
  open,
  preferredSide = 'bottom',
}: CanvasBlockPickerPopoverProps) {
  return (
    <AnchoredFloatingPortal
      open={open}
      anchorRef={anchorRef}
      onDismiss={onClose}
      preferredSide={preferredSide}
      align={align}
      minWidth={330}
      maxHeight={430}
      role="menu"
      aria-label="Chọn mục cần chèn vào tờ đơn"
      className="border-line bg-drive-surface text-fg overflow-y-auto rounded-2xl border p-2 font-sans shadow-[0_14px_38px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.5)]"
    >
      <div className="space-y-2.5" onClick={(event) => event.stopPropagation()}>
        {INSERTABLE_BLOCK_GROUPS.map((group, groupIdx) => {
          const items = INSERTABLE_BLOCK_CATALOG.filter((item) => item.group === group.id);
          return (
            <div
              key={group.id}
              className={groupIdx > 0 ? 'border-line/70 border-t pt-2' : undefined}
            >
              <p className="text-fg-muted px-2 pb-1 text-[10.5px] font-bold tracking-wide uppercase">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    role="menuitem"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(item.type);
                      onClose();
                    }}
                    className="hover:bg-surface-2 focus-visible:ring-accent/40 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors outline-none focus-visible:ring-2"
                  >
                    {renderCatalogIcon(item.icon)}
                    <span className="min-w-0 flex-1">
                      <span className="text-fg block truncate text-xs font-semibold">
                        {item.label}
                      </span>
                      <span className="text-fg-muted block truncate text-[11px]">
                        {item.description}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </AnchoredFloatingPortal>
  );
}

export interface CanvasInlineInsertLineProps {
  insertIndex: number;
  label?: string;
  onInsert: (type: CanvasBlockType, insertIndex: number) => void;
  position?: 'top' | 'bottom';
  visible?: boolean;
}

/**
 * Đường chèn 0-chiều-cao (Zero-Shift Overlay) đặt bằng `position: absolute` ở mép trên/dưới mục.
 * Không thay đổi `offsetHeight` của `[data-block-id]` nên không bao giờ làm nhảy phân trang A4 khi rê chuột.
 */
export function CanvasInlineInsertLine({
  insertIndex,
  label = 'Chèn mục vào vị trí này',
  onInsert,
  position = 'bottom',
  visible = false,
}: CanvasInlineInsertLineProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const isShown = visible || isOpen;

  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-0 z-10 flex h-5 items-center justify-center font-sans transition-opacity duration-150 print:hidden',
        position === 'top' ? '-top-5.5' : '-bottom-2.5',
        isShown
          ? 'opacity-100'
          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 hover:opacity-100',
      )}
    >
      <span
        aria-hidden="true"
        className="bg-drive-blue/35 pointer-events-none absolute inset-x-3 top-1/2 h-px -translate-y-1/2"
      />
      <div
        className={cn(
          'relative flex items-center justify-center',
          position === 'top' ? 'pointer-events-auto px-6 py-1' : 'pointer-events-auto',
        )}
      >
        <button
          ref={triggerRef}
          type="button"
          draggable={false}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onDragStart={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen((prev) => !prev);
          }}
          className={cn(
            'relative inline-flex h-5.5 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[10.5px] font-semibold whitespace-nowrap shadow-xs transition-all outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40',
            isOpen
              ? 'border-drive-blue bg-drive-blue text-accent-on shadow-sm'
              : 'border-drive-blue/40 bg-drive-surface text-drive-blue hover:border-drive-blue hover:bg-drive-blue-container hover:text-drive-blue-on-container',
          )}
        >
          <MaterialAddIcon className="size-3 shrink-0" />
          <span>{label}</span>
        </button>
      </div>

      <CanvasBlockPickerPopover
        open={isOpen}
        anchorRef={triggerRef}
        onClose={() => setIsOpen(false)}
        onSelect={(type) => onInsert(type, insertIndex)}
      />
    </div>
  );
}

export interface CanvasEndInsertButtonProps {
  buttonLabel?: string;
  insertIndex: number;
  onInsert: (type: CanvasBlockType, insertIndex: number) => void;
}

/** Nút chèn mục rõ ràng ở cuối tờ đơn hoặc trạng thái trang rỗng. */
export function CanvasEndInsertButton({
  buttonLabel = 'Chèn mục mới vào cuối đơn',
  insertIndex,
  onInsert,
}: CanvasEndInsertButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="inline-flex font-sans print:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={cn(
          'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-dashed px-3.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40',
          isOpen
            ? 'border-drive-blue bg-drive-blue-container text-drive-blue-on-container'
            : 'border-line bg-surface-1 text-fg-muted hover:border-drive-blue/50 hover:bg-drive-blue-container/60 hover:text-drive-blue-on-container',
        )}
      >
        <MaterialAddIcon className="size-4 shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      <CanvasBlockPickerPopover
        open={isOpen}
        anchorRef={buttonRef}
        preferredSide="top"
        onClose={() => setIsOpen(false)}
        onSelect={(type) => onInsert(type, insertIndex)}
      />
    </div>
  );
}
