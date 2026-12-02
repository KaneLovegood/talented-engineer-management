'use client';

import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';
import * as React from 'react';

import { cn } from '@/lib/utils';

const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;

function TooltipContent({
  className,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Popup> & {
  side?: React.ComponentProps<typeof TooltipPrimitive.Positioner>['side'];
  align?: React.ComponentProps<typeof TooltipPrimitive.Positioner>['align'];
  sideOffset?: React.ComponentProps<typeof TooltipPrimitive.Positioner>['sideOffset'];
}) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        className="z-[180]"
        side={side}
        align={align}
        sideOffset={sideOffset}
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            'animate-in fade-in-0 zoom-in-95 z-[180] overflow-hidden rounded-md border border-slate-800/80 bg-slate-900 px-2.5 py-1 text-xs font-normal text-white shadow-md',
            className,
          )}
          {...props}
        >
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

export interface SimpleTooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  delay?: number;
  contentClassName?: string;
}

export function SimpleTooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  delay = 150,
  contentClassName,
}: SimpleTooltipProps) {
  if (!content) {
    return children;
  }
  return (
    <Tooltip>
      <TooltipTrigger delay={delay} render={children} />
      <TooltipContent
        side={side}
        align={align}
        sideOffset={sideOffset}
        className={contentClassName}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
