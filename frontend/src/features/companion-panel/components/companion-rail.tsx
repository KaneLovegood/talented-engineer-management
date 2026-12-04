'use client';

import { CalendarDays, CheckCircle2, ChevronRight, Lightbulb, MessageCircle } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

interface CompanionToolItem {
  id: CompanionTool;
  label: string;
  icon: typeof CalendarDays;
  iconColor: string;
}

export const COMPANION_TOOLS: CompanionToolItem[] = [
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
    id: 'messages',
    label: 'Tin nhắn',
    icon: MessageCircle,
    iconColor: 'text-[#1a73e8]',
  },
];

interface CompanionRailProps {
  activeTool: CompanionTool | null;
  onSelect: (tool: CompanionTool) => void;
  onHide: () => void;
  unreadMessagesCount?: number;
  pendingTasksCount?: number;
  tasksPulseAt?: number;
}

export function CompanionRail({
  activeTool,
  onSelect,
  onHide,
  unreadMessagesCount = 0,
  pendingTasksCount = 0,
  tasksPulseAt = 0,
}: CompanionRailProps) {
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
          const badgeCount =
            tool.id === 'messages'
              ? unreadMessagesCount
              : tool.id === 'tasks'
                ? pendingTasksCount
                : 0;
          const badgeClass =
            tool.id === 'tasks' ? 'bg-accent text-accent-on' : 'bg-danger text-white';
          const accessibleLabel =
            badgeCount > 0
              ? tool.id === 'tasks'
                ? `${tool.label} (${badgeCount} việc cần làm)`
                : `${tool.label} (${badgeCount} chưa đọc)`
              : tool.label;

          return (
            <SimpleTooltip key={tool.id} side="left" content={accessibleLabel}>
              <button
                type="button"
                data-companion-tool={tool.id}
                onClick={() => onSelect(tool.id)}
                aria-label={accessibleLabel}
                aria-pressed={isActive}
                className={`focus-visible:ring-surface-tint/40 relative flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                {tool.id === 'tasks' && tasksPulseAt > 0 && (
                  <span
                    key={tasksPulseAt}
                    aria-hidden="true"
                    className="task-rail-pulse pointer-events-none absolute inset-0 rounded-full"
                  />
                )}
                <Icon className={`size-5 ${isActive ? 'text-inherit' : tool.iconColor}`} />
                {badgeCount > 0 && (
                  <span
                    key={tool.id === 'tasks' ? `tasks-${badgeCount}` : undefined}
                    aria-hidden="true"
                    className={`${badgeClass} ${tool.id === 'tasks' ? 'task-badge-countdown' : ''} absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold tabular-nums shadow-2xs`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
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
