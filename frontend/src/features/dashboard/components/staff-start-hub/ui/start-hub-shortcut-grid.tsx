'use client';

import { Plus, X } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { ShortcutBadge } from '../hooks/use-staff-start-hub';
import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubShortcutGridProps {
  shortcuts: StartHubItem[];
  shortcutBadges: Record<string, ShortcutBadge>;
  quickActions: StartHubItem[];
  canAddMore: boolean;
  onSelectModule: (mod: StartHubItem, inNewTab: boolean) => void;
  onRemoveShortcut: (moduleId: string) => void;
  onOpenShortcutsCustomize: () => void;
  onSelectQuickAction: (action: StartHubItem, inNewTab: boolean) => void;
  className?: string;
}

export function StartHubShortcutGrid({
  shortcuts,
  shortcutBadges,
  quickActions,
  canAddMore,
  onSelectModule,
  onRemoveShortcut,
  onOpenShortcutsCustomize,
  onSelectQuickAction,
  className,
}: StartHubShortcutGridProps) {
  return (
    <section aria-label="Lối tắt nhanh" className={cn('mx-auto w-full max-w-[600px]', className)}>
      <div className="grid grid-cols-4 gap-x-1 gap-y-2.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-1 sm:gap-y-2">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          const badge = shortcutBadges[item.id];
          const label = item.shortTitle ?? item.title;

          return (
            <div key={item.id} className="group relative sm:w-[116px]">
              <button
                type="button"
                title={item.description}
                onClick={(event) => onSelectModule(item, event.ctrlKey || event.metaKey)}
                className="hover:bg-surface-2/80 focus-visible:outline-accent flex min-h-[84px] w-full cursor-pointer flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition-colors focus-visible:outline-2 active:scale-[0.97] sm:min-h-[96px] sm:px-2 sm:py-3"
              >
                <span className="bg-surface-2 text-accent group-hover:bg-accent-soft/80 relative grid size-12 shrink-0 place-items-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 sm:size-[50px]">
                  <Icon aria-hidden="true" className="size-5" />
                  {badge ? (
                    <span
                      aria-label={
                        badge.tone === 'warn'
                          ? `${badge.count} mục chờ xử lý`
                          : `${badge.count} đang diễn ra`
                      }
                      className={cn(
                        'ring-surface absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs leading-none font-bold tabular-nums ring-2',
                        badge.tone === 'warn'
                          ? 'bg-amber-600 text-white'
                          : 'bg-accent text-accent-on',
                      )}
                    >
                      {badge.count > 99 ? '99+' : badge.count}
                    </span>
                  ) : null}
                </span>

                <span className="text-fg mt-2 line-clamp-2 w-full text-xs leading-snug font-medium sm:line-clamp-1 sm:text-[13px]">
                  {label}
                </span>
              </button>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onRemoveShortcut(item.id);
                }}
                aria-label={`Gỡ lối tắt ${label}`}
                title={`Gỡ ${label}`}
                className="border-line bg-surface text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent absolute top-1.5 right-1.5 hidden size-5.5 cursor-pointer place-items-center rounded-full border opacity-0 shadow-2xs transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 sm:grid"
              >
                <X aria-hidden="true" className="size-3" />
              </button>
            </div>
          );
        })}

        <div className="sm:w-[116px]">
          <button
            type="button"
            onClick={onOpenShortcutsCustomize}
            className="hover:bg-surface-2/80 focus-visible:outline-accent group flex min-h-[84px] w-full cursor-pointer flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition-colors focus-visible:outline-2 active:scale-[0.97] sm:min-h-[96px] sm:px-2 sm:py-3"
          >
            <span className="bg-surface-2 text-fg group-hover:bg-accent-soft group-hover:text-accent grid size-12 shrink-0 place-items-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 sm:size-[50px]">
              <Plus aria-hidden="true" className="size-5" />
            </span>
            <span className="text-fg mt-2 line-clamp-2 w-full text-xs leading-snug font-medium sm:line-clamp-1 sm:text-[13px]">
              {canAddMore ? 'Thêm lối tắt' : 'Chỉnh lối tắt'}
            </span>
          </button>
        </div>
      </div>

      {/* Touch-friendly Quick Create pill row on mobile & small tablets */}
      {quickActions.length > 0 ? (
        <div
          aria-label="Tạo mới nhanh"
          className="mt-4 flex max-w-full [scrollbar-width:none] items-center gap-2 overflow-x-auto pb-1 sm:justify-center md:hidden [&::-webkit-scrollbar]:hidden"
        >
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={(event) => onSelectQuickAction(action, event.ctrlKey || event.metaKey)}
              className="border-line bg-surface text-fg hover:border-accent/40 hover:bg-accent-soft/50 hover:text-accent focus-visible:outline-accent inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium shadow-2xs transition-colors focus-visible:outline-2 active:scale-[0.98]"
            >
              <Plus aria-hidden="true" className="text-accent size-3.5" />
              <span>{action.shortTitle ?? action.title}</span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
