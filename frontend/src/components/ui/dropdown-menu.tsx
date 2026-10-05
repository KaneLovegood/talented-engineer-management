'use client';

import { Menu } from '@base-ui/react/menu';
import * as React from 'react';

import { cn } from '@/lib/utils';

const DropdownMenu = Menu.Root;
const DropdownMenuTrigger = Menu.Trigger;
const DropdownMenuPortal = Menu.Portal;
const DropdownMenuGroup = Menu.Group;
const DropdownMenuSub = Menu.SubmenuRoot;
const DropdownMenuRadioGroup = Menu.RadioGroup;

function DropdownMenuContent({
  className,
  side = 'bottom',
  align = 'end',
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof Menu.Popup> & {
  side?: React.ComponentProps<typeof Menu.Positioner>['side'];
  align?: React.ComponentProps<typeof Menu.Positioner>['align'];
  sideOffset?: React.ComponentProps<typeof Menu.Positioner>['sideOffset'];
}) {
  return (
    <Menu.Portal>
      <Menu.Positioner side={side} align={align} sideOffset={sideOffset}>
        <Menu.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            'border-line text-fg bg-surface z-50 min-w-[180px] overflow-hidden rounded-xl border p-1.5 shadow-lg shadow-black/5 transition-all outline-none',
            className,
          )}
          {...props}
        />
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function DropdownMenuItem({
  className,
  destructive,
  ...props
}: React.ComponentProps<typeof Menu.Item> & {
  destructive?: boolean;
}) {
  return (
    <Menu.Item
      data-slot="dropdown-menu-item"
      className={cn(
        'text-fg data-[highlighted]:bg-surface-2 relative flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        destructive &&
          'text-danger data-[highlighted]:bg-danger-soft/60 data-[highlighted]:text-danger',
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Menu.Separator>) {
  return (
    <Menu.Separator
      data-slot="dropdown-menu-separator"
      className={cn('bg-line -mx-1 my-1 h-px', className)}
      {...props}
    />
  );
}

function DropdownMenuLabel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dropdown-menu-label"
      className={cn(
        'text-fg-subtle px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase',
        className,
      )}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
};
