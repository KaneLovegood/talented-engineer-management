'use client';

import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  MessageCircle,
  UserRound,
} from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

interface CompanionToolItem {
  id: CompanionTool;
  label: string;
  icon: typeof CalendarDays;
  iconColor: string;
}

export const COMPANION_TOOLS: CompanionToolItem[] = [
  { id: 'messages', label: 'Tin nhắn', icon: MessageCircle, iconColor: 'text-accent' },
  {
    id: 'calendar',
    label: 'Lịch',
    icon: CalendarDays,
    iconColor: 'text-[#1a73e8]',
  },
  {
    id: 'notes',
    label: 'Ghi chú',
    icon: Lightbulb,
    iconColor: 'text-[#f9ab00]',
  },
  {
    id: 'tasks',
    label: 'Nhiệm vụ',
    icon: CheckCircle2,
    iconColor: 'text-[#1a73e8]',
  },
  {
    id: 'contacts',
    label: 'Liên lạc',
    icon: UserRound,
    iconColor: 'text-[#1a73e8]',
  },
];

interface CompanionRailProps {
  activeTool: CompanionTool | null;
  onSelect: (tool: CompanionTool) => void;
  onHide: () => void;
}

export function CompanionRail({ activeTool, onSelect, onHide }: CompanionRailProps) {
  return (
    <nav
      aria-label="Tiện ích"
      className="fixed top-16 right-0 bottom-3 z-30 flex w-14 flex-col items-center justify-between bg-transparent py-1 select-none"
    >
      {/* Top Tool Icons */}
      <div className="flex flex-col items-center gap-2">
        {COMPANION_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;

          return (
            <SimpleTooltip key={tool.id} side="left" content={tool.label}>
              <button
                type="button"
                onClick={() => onSelect(tool.id)}
                aria-label={tool.label}
                aria-pressed={isActive}
                className={`focus-visible:ring-surface-tint/40 flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-[#d3e3fd] text-[#041e49] shadow-2xs dark:bg-blue-950 dark:text-blue-200'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`size-5 ${isActive ? 'text-inherit' : tool.iconColor}`} />
              </button>
            </SimpleTooltip>
          );
        })}
      </div>

      {/* Bottom Collapse Button */}
      <SimpleTooltip side="left" content="Ẩn bảng điều khiển bên (Alt+A)">
        <button
          type="button"
          onClick={onHide}
          aria-label="Ẩn bảng điều khiển bên"
          className="focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors outline-none hover:bg-slate-200/60 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800/60"
        >
          <ChevronRight className="size-4" />
        </button>
      </SimpleTooltip>
    </nav>
  );
}
