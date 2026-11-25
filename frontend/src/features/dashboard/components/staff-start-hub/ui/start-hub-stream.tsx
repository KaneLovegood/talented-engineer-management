'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';

import { relativeTime } from '@/features/notifications/lib/notification-view-helpers';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { cn } from '@/lib/utils';

import type { StartHubResumeItem, StartHubTab } from '../hooks/use-staff-start-hub';
import type { StartHubItem } from '../lib/start-hub-catalog';
import type { SearchCandidate, SearchTagTone } from '../lib/start-hub-search';

interface StartHubStreamProps {
  query: string;
  isSearchingRemote: boolean;
  searchEntries: SearchCandidate[];
  selectedIndex: number;
  activeTab: StartHubTab;
  resumeEntries: StartHubResumeItem[];
  dockModules: StartHubItem[];
  allModules: StartHubItem[];
  modulesExpanded: boolean;
  feedItems: NotificationResponse[];
  hasAnyNotifications: boolean;
  unreadCount: number;
  unreadOnly: boolean;
  onTabChange: (tab: StartHubTab) => void;
  onSelectedIndexChange: (index: number) => void;
  onSelectSearchEntry: (entry: SearchCandidate, inNewTab: boolean) => void;
  onClearSearch: () => void;
  onSelectResume: (entry: StartHubResumeItem, inNewTab: boolean) => void;
  onToggleModulesExpanded: () => void;
  onToggleUnreadOnly: () => void;
  onSelectNotification: (notif: NotificationResponse, inNewTab: boolean) => void;
}

function getToneClassName(tone: SearchTagTone): string {
  if (tone === 'warn') {
    return 'text-warn font-medium';
  }
  if (tone === 'accent') {
    return 'text-accent font-medium';
  }
  if (tone === 'ok') {
    return 'text-ok font-medium';
  }
  return 'text-fg-subtle';
}

export function StartHubStream({
  query,
  isSearchingRemote,
  searchEntries,
  selectedIndex,
  activeTab,
  resumeEntries,
  dockModules,
  allModules,
  modulesExpanded,
  feedItems,
  hasAnyNotifications,
  unreadCount,
  unreadOnly,
  onTabChange,
  onSelectedIndexChange,
  onSelectSearchEntry,
  onClearSearch,
  onSelectResume,
  onToggleModulesExpanded,
  onToggleUnreadOnly,
  onSelectNotification,
}: StartHubStreamProps) {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length > 0) {
    const statusText = isSearchingRemote
      ? 'Đang tìm thêm trong dữ liệu...'
      : searchEntries.length > 0
        ? `Tìm thấy ${searchEntries.length} mục`
        : 'Không có kết quả';

    return (
      <section aria-label="Kết quả tìm kiếm" className="mt-8 w-full">
        <div className="border-line text-fg-subtle mb-1.5 flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs">
          <span aria-live="polite">{statusText}</span>
          <span className="hidden sm:inline">↑↓ chọn · Enter mở · Ctrl+Enter mở tab mới</span>
        </div>

        {searchEntries.length > 0 ? (
          <div
            id="start-hub-search-listbox"
            role="listbox"
            aria-label="Kết quả tìm kiếm"
            className="flex flex-col gap-0.5"
          >
            {searchEntries.map((entry, index) => {
              const isActive = index === selectedIndex;
              return (
                <button
                  key={entry.id}
                  id={`start-hub-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => onSelectedIndexChange(index)}
                  onClick={(event) => onSelectSearchEntry(entry, event.ctrlKey || event.metaKey)}
                  className={cn(
                    'focus-visible:outline-accent -mx-2.5 flex w-[calc(100%+1.25rem)] cursor-pointer items-center justify-between gap-3.5 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2',
                    isActive ? 'bg-accent-soft/45' : 'hover:bg-surface-2/75',
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                    <span className="text-fg shrink-0 truncate text-[13.5px] font-medium sm:max-w-[60%]">
                      {entry.title}
                    </span>
                    <span className="text-fg-subtle min-w-0 truncate text-xs">
                      {entry.subtitle}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-xs whitespace-nowrap tabular-nums',
                      getToneClassName(entry.tagTone),
                    )}
                  >
                    {entry.tag}
                  </span>
                </button>
              );
            })}
          </div>
        ) : !isSearchingRemote ? (
          <div className="py-7 text-center">
            <p className="text-fg-muted text-[13px]">
              Không tìm thấy mục nào khớp với &ldquo;{trimmedQuery}&rdquo;.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onClearSearch}
                className="bg-accent-soft/65 text-accent hover:bg-accent-soft focus-visible:outline-accent cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2"
              >
                Xóa từ khóa
              </button>
              {dockModules.slice(0, 3).map((mod) => (
                <Link
                  key={mod.id}
                  href={mod.href}
                  className="bg-surface-2/75 text-fg-muted hover:text-accent focus-visible:outline-accent rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2"
                >
                  {mod.shortTitle ?? mod.title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  const dockIdSet = new Set(dockModules.map((item) => item.id));
  const extraModules = allModules.filter((item) => !dockIdSet.has(item.id));
  const visibleModules = modulesExpanded ? [...dockModules, ...extraModules] : dockModules;

  return (
    <section aria-label="Điều hướng nhanh" className="mt-8 w-full">
      <div className="border-line mb-2 flex items-center justify-between gap-3 border-b">
        <div
          role="tablist"
          aria-label="Nội dung trang chủ"
          className="flex items-center gap-5 sm:gap-6"
        >
          <button
            type="button"
            role="tab"
            id="start-hub-tab-recent"
            aria-controls="start-hub-panel-recent"
            aria-selected={activeTab === 'recent'}
            onClick={() => onTabChange('recent')}
            className={cn(
              'focus-visible:outline-accent -mb-px cursor-pointer border-b-2 pb-2.5 text-[13px] transition-colors focus-visible:outline-2',
              activeTab === 'recent'
                ? 'border-accent text-fg font-semibold'
                : 'text-fg-subtle hover:text-fg border-transparent font-medium',
            )}
          >
            Gần đây
          </button>

          <button
            type="button"
            role="tab"
            id="start-hub-tab-modules"
            aria-controls="start-hub-panel-modules"
            aria-selected={activeTab === 'modules'}
            onClick={() => onTabChange('modules')}
            className={cn(
              'focus-visible:outline-accent -mb-px cursor-pointer border-b-2 pb-2.5 text-[13px] transition-colors focus-visible:outline-2',
              activeTab === 'modules'
                ? 'border-accent text-fg font-semibold'
                : 'text-fg-subtle hover:text-fg border-transparent font-medium',
            )}
          >
            Mục quản lý
          </button>

          <button
            type="button"
            role="tab"
            id="start-hub-tab-notifications"
            aria-controls="start-hub-panel-notifications"
            aria-selected={activeTab === 'notifications'}
            onClick={() => onTabChange('notifications')}
            className={cn(
              'focus-visible:outline-accent -mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 text-[13px] transition-colors focus-visible:outline-2',
              activeTab === 'notifications'
                ? 'border-accent text-fg font-semibold'
                : 'text-fg-subtle hover:text-fg border-transparent font-medium',
            )}
          >
            <span>Thông báo</span>
            {unreadCount > 0 ? (
              <span className="bg-accent-soft/75 text-accent rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </button>
        </div>

        {activeTab === 'notifications' ? (
          <Link
            href="/dashboard/notifications"
            className="text-accent focus-visible:outline-accent shrink-0 rounded pb-2.5 text-xs font-medium hover:underline focus-visible:outline-2"
          >
            Xem tất cả →
          </Link>
        ) : null}
      </div>

      {activeTab === 'recent' ? (
        <div
          id="start-hub-panel-recent"
          role="tabpanel"
          aria-labelledby="start-hub-tab-recent"
          className="flex flex-col gap-0.5"
        >
          {resumeEntries.length > 0 ? (
            resumeEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={(event) => onSelectResume(entry, event.ctrlKey || event.metaKey)}
                className="hover:bg-surface-2/75 focus-visible:outline-accent -mx-2.5 flex w-[calc(100%+1.25rem)] cursor-pointer items-center justify-between gap-3.5 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2"
              >
                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                  <span className="text-fg shrink-0 truncate text-[13.5px] font-medium sm:max-w-[58%]">
                    {entry.title}
                  </span>
                  <span className="text-fg-subtle min-w-0 truncate text-xs">{entry.subtitle}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-xs whitespace-nowrap tabular-nums',
                    getToneClassName(entry.badgeTone),
                  )}
                >
                  {entry.badge}
                </span>
              </button>
            ))
          ) : (
            <p className="text-fg-subtle py-7 text-center text-[13px]">
              Chưa có mục nào được mở gần đây.
            </p>
          )}
        </div>
      ) : null}

      {activeTab === 'modules' ? (
        <div id="start-hub-panel-modules" role="tabpanel" aria-labelledby="start-hub-tab-modules">
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1 sm:grid-cols-3">
            {visibleModules.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                title={item.description}
                className="group text-fg hover:bg-surface-2/75 hover:text-accent focus-visible:outline-accent -mx-2.5 flex items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2"
              >
                <span className="truncate">{item.shortTitle ?? item.title}</span>
                <span
                  aria-hidden="true"
                  className="text-accent text-xs opacity-0 transition-opacity group-hover:opacity-100"
                >
                  →
                </span>
              </Link>
            ))}
          </div>

          {extraModules.length > 0 ? (
            <div className="mt-2.5 flex justify-center">
              <button
                type="button"
                aria-expanded={modulesExpanded}
                onClick={onToggleModulesExpanded}
                className="text-fg-muted hover:bg-surface-2/75 hover:text-accent focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2"
              >
                <span>
                  {modulesExpanded ? 'Thu gọn bớt' : `Xem thêm ${extraModules.length} mục khác`}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 transition-transform duration-150',
                    modulesExpanded && 'rotate-180',
                  )}
                />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === 'notifications' ? (
        <div
          id="start-hub-panel-notifications"
          role="tabpanel"
          aria-labelledby="start-hub-tab-notifications"
        >
          {hasAnyNotifications ? (
            <>
              <div className="text-fg-subtle flex items-center justify-between py-1 text-xs">
                <span>Cập nhật mới nhất</span>
                <button
                  type="button"
                  aria-pressed={unreadOnly}
                  onClick={onToggleUnreadOnly}
                  className={cn(
                    'focus-visible:outline-accent cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2',
                    unreadOnly
                      ? 'bg-accent-soft/65 text-accent'
                      : 'text-fg-muted hover:bg-surface-2/75 hover:text-fg',
                  )}
                >
                  Chỉ xem chưa đọc
                </button>
              </div>

              {feedItems.length > 0 ? (
                <div className="flex flex-col gap-0.5">
                  {feedItems.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={(event) =>
                        onSelectNotification(notif, event.ctrlKey || event.metaKey)
                      }
                      className="hover:bg-surface-2/75 focus-visible:outline-accent -mx-2.5 flex w-[calc(100%+1.25rem)] cursor-pointer items-center justify-between gap-3.5 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2"
                    >
                      <span
                        className={cn(
                          'min-w-0 flex-1 truncate text-[13.5px]',
                          notif.read ? 'text-fg-muted font-normal' : 'text-fg font-medium',
                        )}
                      >
                        {notif.title}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 text-xs whitespace-nowrap tabular-nums',
                          notif.read ? 'text-fg-subtle' : 'text-accent font-medium',
                        )}
                      >
                        {relativeTime(notif.createdAt)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-fg-subtle py-7 text-center text-[13px]">
                  Bạn đã xem hết thông báo.
                </p>
              )}
            </>
          ) : (
            <p className="text-fg-subtle py-7 text-center text-[13px]">
              Hiện chưa có thông báo mới.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
