'use client';

import { Slider as SliderPrimitive } from '@base-ui/react/slider';
import * as React from 'react';

import { cn } from '@/lib/utils';

export interface SliderMark {
  value: number;
  label?: React.ReactNode;
}

export interface SliderProps extends Omit<
  React.ComponentProps<typeof SliderPrimitive.Root>,
  'value' | 'defaultValue'
> {
  value?: number | readonly number[];
  defaultValue?: number | readonly number[];
  marks?: ReadonlyArray<number | SliderMark>;
  thumbAriaLabel?: string;
  showTicks?: boolean;
}

export const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      className,
      min = 0,
      max = 100,
      step = 1,
      value,
      defaultValue,
      marks,
      thumbAriaLabel,
      showTicks = Boolean(marks && marks.length > 0),
      disabled,
      ...props
    },
    ref,
  ) => {
    const markList = React.useMemo(() => (Array.isArray(marks) ? marks : []), [marks]);
    const currentVal = Array.isArray(value) ? value[0] : (value ?? defaultValue ?? min);

    return (
      <SliderPrimitive.Root
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        data-slot="slider"
        className={cn(
          'relative flex w-full touch-none items-center py-2.5 select-none',
          disabled && 'cursor-not-allowed opacity-50',
          className,
        )}
        {...props}
      >
        <SliderPrimitive.Control
          data-slot="slider-control"
          className="relative flex h-6 w-full cursor-pointer items-center"
        >
          <SliderPrimitive.Track
            data-slot="slider-track"
            className="relative h-2 w-full grow overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-700"
          >
            <SliderPrimitive.Indicator data-slot="slider-indicator" className="bg-accent h-full" />
          </SliderPrimitive.Track>

          {showTicks &&
            markList.map((m) => {
              const markVal = typeof m === 'number' ? m : m.value;
              const range = max - min;
              const pct = range === 0 ? 0 : ((markVal - min) / range) * 100;
              if (pct <= 0 || pct >= 100) {
                return null;
              }

              const isPassed = typeof currentVal === 'number' && currentVal > markVal;
              const isCurrent = typeof currentVal === 'number' && currentVal === markVal;

              return (
                <span
                  key={markVal}
                  data-slot="slider-tick"
                  style={{ left: `${pct}%` }}
                  className={cn(
                    'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150',
                    isCurrent
                      ? 'opacity-0'
                      : cn(
                          'size-1.5 rounded-full',
                          isPassed ? 'bg-white/85 shadow-2xs' : 'bg-slate-400/80 dark:bg-slate-500',
                        ),
                  )}
                />
              );
            })}

          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            aria-label={thumbAriaLabel}
            className={cn(
              'border-accent block size-5 rounded-full border-2 bg-white shadow-sm ring-offset-white',
              'transition-[transform,box-shadow] duration-150',
              'hover:scale-110 active:scale-95',
              'focus-visible:ring-accent/25 focus-visible:ring-4 focus-visible:outline-none',
              'cursor-grab active:cursor-grabbing',
            )}
          />
        </SliderPrimitive.Control>
      </SliderPrimitive.Root>
    );
  },
);

Slider.displayName = 'Slider';
