'use client';

import { Select } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import { useMemo } from 'react';

import { cn } from '@/lib/utils';

export interface PageSizeSelectProps {
  value: number;
  options: number[];
  onChange: (nextSize: number) => void;
  disabled?: boolean;
  /** Preferred popup direction; flips automatically if viewport space runs out. */
  side?: 'top' | 'bottom';
  ariaLabel?: string;
  className?: string;
}

/** Viewport-aware page size selector that opens upward by default in bottom-pinned toolbars. */
export function PageSizeSelect({
  value,
  options,
  onChange,
  disabled = false,
  side = 'top',
  ariaLabel = 'Số bản ghi trên mỗi trang',
  className,
}: PageSizeSelectProps) {
  const items = useMemo(
    () =>
      options.map((opt) => ({
        value: opt,
        label: `${opt} / trang`,
      })),
    [options],
  );

  return (
    <Select.Root<number>
      value={value}
      disabled={disabled}
      modal={false}
      items={items}
      onValueChange={(nextValue) => {
        if (typeof nextValue === 'number' && !Number.isNaN(nextValue)) {
          onChange(nextValue);
        }
      }}
    >
      <Select.Trigger
        aria-label={ariaLabel}
        className={cn(
          'border-line bg-surface text-fg focus-visible:border-accent focus-visible:ring-accent/25 inline-flex h-8 cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 text-xs font-medium shadow-2xs transition outline-none hover:border-slate-300 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:border-neutral-600',
          className,
        )}
      >
        <span className="whitespace-nowrap tabular-nums">{value} / trang</span>
        <Select.Icon className="text-fg-subtle flex shrink-0 items-center transition-transform duration-150 [[data-popup-open]_&]:rotate-180">
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Positioner
          side={side}
          align="start"
          sideOffset={6}
          alignItemWithTrigger={false}
          collisionPadding={8}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className="z-[220] outline-none"
        >
          <Select.Popup className="border-line bg-surface text-fg animate-in fade-in-0 zoom-in-95 max-h-60 min-w-[max(7.5rem,var(--anchor-width))] overflow-y-auto rounded-xl border p-1 shadow-lg ring-1 ring-black/5 duration-100 outline-none data-[side=bottom]:origin-top data-[side=top]:origin-bottom">
            <Select.List className="space-y-0.5">
              {items.map((item) => (
                <Select.Item
                  key={item.value}
                  value={item.value}
                  className="text-fg data-[highlighted]:bg-surface-2 data-[selected]:bg-drive-blue-container/45 data-[selected]:text-drive-blue flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors outline-none select-none data-[selected]:font-semibold"
                >
                  <Select.ItemText className="whitespace-nowrap tabular-nums">
                    {item.label}
                  </Select.ItemText>
                  <Select.ItemIndicator className="text-drive-blue flex shrink-0 items-center">
                    <Check className="size-3.5 stroke-[2.5]" aria-hidden="true" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
