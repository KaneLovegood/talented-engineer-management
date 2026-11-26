'use client';

import { GripHorizontal } from 'lucide-react';
import React, { useLayoutEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

export interface GoogleFormCardProps {
  isActive?: boolean;
  accentTopBand?: boolean;
  accentTopThickness?: 'title' | 'section';
  isDragging?: boolean;
  showDragHandle?: boolean;
  draggable?: boolean;
  onDragHandleEnter?: () => void;
  onDragHandleLeave?: () => void;
  onDragHandleMouseDown?: () => void;
  onSelect?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  ariaLabel?: string;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Shared Google Forms card shell with optional top accent cap, active left focus strip,
 * subtle hover drag grip, and Material elevation hierarchy.
 */
export const GoogleFormCard = React.forwardRef<HTMLDivElement, GoogleFormCardProps>(
  (
    {
      accentTopBand = false,
      accentTopThickness = 'title',
      ariaLabel,
      bodyClassName,
      children,
      className,
      draggable,
      isActive = false,
      isDragging = false,
      onDragEnd,
      onDragHandleEnter,
      onDragHandleLeave,
      onDragHandleMouseDown,
      onDragOver,
      onDragStart,
      onDrop,
      onSelect,
      showDragHandle = false,
    },
    ref,
  ) => {
    return (
      <div
        ref={ref}
        role="region"
        aria-label={ariaLabel}
        onClick={onSelect}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDrop={onDrop}
        draggable={draggable}
        className={cn(
          'group/gcard bg-surface relative overflow-hidden rounded-lg border transition-[border-color,box-shadow] duration-200',
          isDragging && 'border-line-strong border-dashed opacity-45',
          isActive
            ? 'border-line/80 shadow-[0_2px_6px_rgba(60,64,67,0.16),0_1px_2px_rgba(60,64,67,0.1)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
            : 'border-line/70 hover:border-line-strong/80 shadow-[0_1px_2px_rgba(60,64,67,0.06)]',
          className,
        )}
      >
        {accentTopBand && (
          <div
            aria-hidden="true"
            className={cn('bg-accent w-full', accentTopThickness === 'title' ? 'h-2.5' : 'h-1.5')}
          />
        )}

        {/* Active left indicator bar (Google Forms signature focus strip) */}
        <span
          aria-hidden="true"
          className={cn(
            'bg-accent pointer-events-none absolute inset-y-0 left-0 w-1.5 origin-left transition-transform duration-200 ease-out',
            isActive ? 'scale-x-100' : 'scale-x-0',
          )}
        />

        {showDragHandle && (
          <div className="flex items-center justify-center pt-1.5">
            <div
              title="Kéo để thay đổi thứ tự"
              onMouseEnter={onDragHandleEnter}
              onMouseLeave={onDragHandleLeave}
              onMouseDown={onDragHandleMouseDown}
              className={cn(
                'hover:bg-surface-2 hover:text-accent text-fg-subtle flex cursor-grab items-center justify-center rounded-md px-3 py-0.5 transition-opacity duration-150 active:cursor-grabbing',
                isActive
                  ? 'opacity-65 hover:opacity-100'
                  : 'opacity-0 group-hover/gcard:opacity-80 hover:opacity-100',
              )}
            >
              <GripHorizontal className="size-4" aria-hidden="true" />
            </div>
          </div>
        )}

        <div className={cn('px-6 py-5', showDragHandle && 'pt-2', bodyClassName)}>{children}</div>
      </div>
    );
  },
);
GoogleFormCard.displayName = 'GoogleFormCard';

export interface GoogleFormUnderlineInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  wrapperClassName?: string;
  subtleRestingLine?: boolean;
}

/** Borderless Google Forms inline text input with animated center-out 2px accent underline. */
export const GoogleFormUnderlineInput = React.forwardRef<
  HTMLInputElement,
  GoogleFormUnderlineInputProps
>(({ className, subtleRestingLine = false, wrapperClassName, ...props }, ref) => {
  return (
    <div className={cn('group/gfinput relative w-full', wrapperClassName)}>
      <input
        ref={ref}
        {...props}
        className={cn(
          'text-fg placeholder:text-fg-subtle w-full border-0 bg-transparent px-0 py-1.5 outline-none focus-visible:outline-none',
          className,
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-px transition-colors duration-150',
          subtleRestingLine
            ? 'group-hover/gfinput:bg-line/70 bg-transparent'
            : 'bg-line/70 group-hover/gfinput:bg-line-strong/80',
        )}
      />
      <span
        aria-hidden="true"
        className="bg-accent pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-center scale-x-0 transition-transform duration-200 ease-out group-focus-within/gfinput:scale-x-100"
      />
    </div>
  );
});
GoogleFormUnderlineInput.displayName = 'GoogleFormUnderlineInput';

export interface GoogleFormUnderlineTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  wrapperClassName?: string;
  subtleRestingLine?: boolean;
}

/** Auto-growing borderless Google Forms description textarea with animated accent underline. */
export const GoogleFormUnderlineTextarea = React.forwardRef<
  HTMLTextAreaElement,
  GoogleFormUnderlineTextareaProps
>(({ className, subtleRestingLine = false, value, wrapperClassName, ...props }, ref) => {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);

  const setMergedRef = (node: HTMLTextAreaElement | null) => {
    internalRef.current = node;
    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  };

  useLayoutEffect(() => {
    const el = internalRef.current;
    if (!el) {
      return;
    }
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 28)}px`;
  }, [value]);

  return (
    <div className={cn('group/gftextarea relative w-full', wrapperClassName)}>
      <textarea
        ref={setMergedRef}
        rows={1}
        value={value}
        {...props}
        className={cn(
          'text-fg-muted placeholder:text-fg-subtle focus:text-fg block w-full resize-none overflow-hidden border-0 bg-transparent px-0 py-1.5 text-sm leading-relaxed outline-none focus-visible:outline-none',
          className,
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-px transition-colors duration-150',
          subtleRestingLine
            ? 'group-hover/gftextarea:bg-line/70 bg-transparent'
            : 'bg-line/70 group-hover/gftextarea:bg-line-strong/80',
        )}
      />
      <span
        aria-hidden="true"
        className="bg-accent pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-center scale-x-0 transition-transform duration-200 ease-out group-focus-within/gftextarea:scale-x-100"
      />
    </div>
  );
});
GoogleFormUnderlineTextarea.displayName = 'GoogleFormUnderlineTextarea';

export interface GoogleFormFilledInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  wrapperClassName?: string;
}

/** Material filled question title box used in active Google Forms question cards. */
export const GoogleFormFilledInput = React.forwardRef<HTMLInputElement, GoogleFormFilledInputProps>(
  ({ className, wrapperClassName, ...props }, ref) => {
    return (
      <div
        className={cn(
          'group/gfilled bg-surface-2/80 hover:bg-surface-2 focus-within:bg-surface-2 relative w-full rounded-t-md transition-colors',
          wrapperClassName,
        )}
      >
        <input
          ref={ref}
          {...props}
          className={cn(
            'text-fg placeholder:text-fg-subtle h-12 w-full border-0 bg-transparent px-4 text-base leading-6 font-normal outline-none focus-visible:outline-none',
            className,
          )}
        />
        <span
          aria-hidden="true"
          className="bg-line-strong/70 pointer-events-none absolute inset-x-0 bottom-0 h-px"
        />
        <span
          aria-hidden="true"
          className="bg-accent pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-center scale-x-0 transition-transform duration-200 ease-out group-focus-within/gfilled:scale-x-100"
        />
      </div>
    );
  },
);
GoogleFormFilledInput.displayName = 'GoogleFormFilledInput';
