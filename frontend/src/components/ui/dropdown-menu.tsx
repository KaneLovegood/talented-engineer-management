'use client';

import * as React from 'react';
import { Menu } from '@base-ui/react/menu';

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
            'z-50 min-w-[180px] overflow-hidden rounded-xl border border-[#c4c6d2]/50 bg-white p-1.5 text-[#191c1e] shadow-lg shadow-black/5 outline-none transition-all',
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
        'relative flex cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#191c1e] outline-none transition-colors data-[highlighted]:bg-[#f2f4f7] data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        destructive &&
          'text-[#ba1a1a] data-[highlighted]:bg-[#ffdad6]/60 data-[highlighted]:text-[#93000a]',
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
      className={cn('-mx-1 my-1 h-px bg-[#c4c6d2]/40', className)}
      {...props}
    />
  );
}

function DropdownMenuLabel({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dropdown-menu-label"
      className={cn(
        'px-3 py-1.5 text-[11px] font-semibold tracking-wider text-[#747782] uppercase',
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
