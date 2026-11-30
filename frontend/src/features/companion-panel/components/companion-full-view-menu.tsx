'use client';

import { LayoutGrid } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { COMPANION_TOOLS } from '@/features/companion-panel/components/companion-rail';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

export function CompanionFullViewMenu({
  host,
  onSelect,
  unreadCount,
}: {
  host: HTMLElement;
  onSelect: (tool: CompanionTool) => void;
  unreadCount: number;
}) {
  const label = unreadCount > 0 ? `Trợ năng (${unreadCount} tin nhắn chưa đọc)` : 'Trợ năng';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-companion-full-view-trigger=""
        aria-label={label}
        title="Trợ năng"
        className="border-line bg-surface text-accent hover:bg-surface-2 focus-visible:ring-accent/40 fixed top-1/2 right-[max(0.5rem,env(safe-area-inset-right))] z-[170] grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full border shadow-md outline-none focus-visible:ring-2 print:hidden"
      >
        <LayoutGrid className="size-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-danger ring-surface absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent portalContainer={host} side="left" align="center" sideOffset={8}>
        <DropdownMenuLabel>Trợ năng</DropdownMenuLabel>
        {COMPANION_TOOLS.map(({ id, icon: Icon, iconColor, label: toolLabel }) => (
          <DropdownMenuItem key={id} onClick={() => onSelect(id)} className="min-h-10 text-sm">
            <Icon className={`size-4 ${iconColor}`} aria-hidden="true" />
            <span>{toolLabel}</span>
            {id === 'messages' && unreadCount > 0 && (
              <span className="text-fg-subtle ml-auto text-xs">
                {unreadCount > 99 ? '99+' : unreadCount}
                <span className="sr-only"> chưa đọc</span>
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
