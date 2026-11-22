'use client';

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type {
  CalendarSourceFilterState,
  CalendarViewMode,
} from '@/features/calendar/hooks/use-full-calendar';
import type { CalendarItemSource } from '@/features/companion-panel/types/companion.types';

import { CALENDAR_SOURCE_STYLES } from './calendar-styles';

const VIEW_OPTIONS: ReadonlyArray<{ id: CalendarViewMode; label: string }> = [
  { id: 'month', label: 'Tháng' },
  { id: 'week', label: 'Tuần' },
  { id: 'day', label: 'Ngày' },
  { id: 'agenda', label: 'Lịch trình' },
];

const SOURCES: readonly CalendarItemSource[] = ['CYCLE', 'PERSONAL', 'TASK'];

interface CalendarToolbarProps {
  viewMode: CalendarViewMode;
  onChangeView: (mode: CalendarViewMode) => void;
  anchorDate: Date;
  visibleDays: Date[];
  isFetching: boolean;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onMinimize: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sourceFilters: CalendarSourceFilterState;
  onToggleSource: (source: CalendarItemSource) => void;
  onToday: () => void;
  onPrev: () => void;
  onNext: () => void;
  onCreate: () => void;
}

function formatPeriodTitle(
  viewMode: CalendarViewMode,
  anchorDate: Date,
  visibleDays: Date[],
): string {
  if (viewMode === 'month') {
    return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(anchorDate);
  }
  if (viewMode === 'day') {
    return new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(anchorDate);
  }
  if (viewMode === 'week' && visibleDays.length >= 7) {
    const start = visibleDays[0];
    const end = visibleDays[6];
    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()} – ${end.getDate()} ${new Intl.DateTimeFormat('vi-VN', {
        month: 'long',
        year: 'numeric',
      }).format(end)}`;
    }
    return `${start.getDate()}/${start.getMonth() + 1} – ${end.getDate()}/${end.getMonth() + 1}/${end.getFullYear()}`;
  }
  const endAgenda = visibleDays[visibleDays.length - 1] ?? anchorDate;
  return `${anchorDate.getDate()}/${anchorDate.getMonth() + 1} – ${endAgenda.getDate()}/${endAgenda.getMonth() + 1}/${endAgenda.getFullYear()}`;
}

export function CalendarToolbar({
  viewMode,
  onChangeView,
  anchorDate,
  visibleDays,
  isFetching,
  isSidebarOpen,
  onToggleSidebar,
  onMinimize,
  searchQuery,
  onSearchChange,
  sourceFilters,
  onToggleSource,
  onToday,
  onPrev,
  onNext,
  onCreate,
}: CalendarToolbarProps) {
  const periodTitle = formatPeriodTitle(viewMode, anchorDate, visibleDays);

  return (
    <header className="border-line/70 bg-drive-surface shrink-0 border-b px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Brand Title + Date Navigation */}
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <SimpleTooltip
              side="bottom"
              content={isSidebarOpen ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
            >
              <Button
                type="button"
                variant="drive-ghost"
                size="icon"
                onClick={onToggleSidebar}
                aria-expanded={isSidebarOpen}
                aria-label={isSidebarOpen ? 'Thu gọn thanh bên lịch' : 'Mở rộng thanh bên lịch'}
                className="hidden rounded-full xl:inline-flex"
              >
                {isSidebarOpen ? (
                  <PanelLeftClose className="size-4.5" />
                ) : (
                  <PanelLeftOpen className="size-4.5" />
                )}
              </Button>
            </SimpleTooltip>
            <span
              aria-hidden="true"
              className="text-drive-blue dark:bg-drive-blue-container flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50"
            >
              <CalendarDays className="size-4.5" />
            </span>
            <h1 className="font-heading text-fg hidden text-lg font-bold tracking-tight sm:block">
              Lịch công tác
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onToday}
              className="h-8 px-3 text-xs"
            >
              Hôm nay
            </Button>

            <div className="flex items-center">
              <SimpleTooltip side="bottom" content="Kỳ trước">
                <Button
                  type="button"
                  variant="drive-ghost"
                  size="icon"
                  onClick={onPrev}
                  aria-label="Kỳ trước"
                  className="rounded-full"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </SimpleTooltip>
              <SimpleTooltip side="bottom" content="Kỳ sau">
                <Button
                  type="button"
                  variant="drive-ghost"
                  size="icon"
                  onClick={onNext}
                  aria-label="Kỳ sau"
                  className="rounded-full"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </SimpleTooltip>
            </div>

            <h2 className="text-fg truncate text-sm font-semibold capitalize sm:text-base">
              {periodTitle}
            </h2>

            {isFetching && (
              <LoaderCircle
                aria-label="Đang đồng bộ lịch"
                className="text-drive-blue size-3.5 shrink-0 animate-spin"
              />
            )}
          </div>
        </div>

        {/* Right: Search + Segmented View Switcher + Primary Create Button */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="border-line bg-drive-bg focus-within:border-drive-blue focus-within:bg-drive-surface focus-within:ring-drive-blue/20 flex h-9 w-full items-center gap-2 rounded-full border px-3 transition-colors focus-within:ring-2 sm:w-52">
            <Search className="text-fg-subtle size-3.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm sự kiện, mốc đợt..."
              aria-label="Tìm kiếm trên lịch"
              className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa tìm kiếm"
                className="text-fg-subtle hover:text-fg cursor-pointer rounded-full p-0.5"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* M3 Segmented View Switcher */}
          <div
            role="group"
            aria-label="Chế độ xem lịch"
            className="border-line bg-drive-surface flex items-center rounded-full border p-0.5 shadow-2xs"
          >
            {VIEW_OPTIONS.map((option) => {
              const active = viewMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeView(option.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-drive-blue-container text-drive-blue-on-container'
                      : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            onClick={onCreate}
            className="h-9"
          >
            <Plus className="size-4" />
            <span>Tạo sự kiện</span>
          </Button>

          <SimpleTooltip side="bottom" content="Thu nhỏ về thanh tiện ích">
            <Button
              type="button"
              variant="drive-ghost"
              size="icon"
              onClick={onMinimize}
              aria-label="Thu nhỏ lịch về thanh tiện ích"
              className="hidden rounded-full lg:inline-flex"
            >
              <Minimize2 className="size-4" />
            </Button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Compact Source Filter Chips for Tablet / Mobile (hidden when xl sidebar is visible) */}
      <div className="no-scrollbar mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 xl:hidden">
        {SOURCES.map((source) => {
          const style = CALENDAR_SOURCE_STYLES[source];
          const active = sourceFilters[source];
          return (
            <button
              key={source}
              type="button"
              aria-pressed={active}
              onClick={() => onToggleSource(source)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? style.pillClass
                  : 'border-line bg-drive-surface text-fg-subtle opacity-65 hover:opacity-100'
              }`}
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${style.dotClass}`} />
              <span>{style.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
