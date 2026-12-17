'use client';

import { AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { closeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { useFullCalendar } from '@/features/calendar/hooks/use-full-calendar';
import { toLocalDateKey } from '@/features/companion-panel/lib/calendar-day';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';

import { CalendarAgendaView } from './ui/calendar-agenda-view';
import { CalendarItemDetailModal } from './ui/calendar-item-detail-modal';
import { CalendarMonthView } from './ui/calendar-month-view';
import { CalendarSidebar } from './ui/calendar-sidebar';
import { CalendarToolbar } from './ui/calendar-toolbar';
import { CalendarWeekDayView } from './ui/calendar-week-day-view';
import { EventEditorModal } from './ui/event-editor-modal';

export function FullCalendarView() {
  const router = useRouter();
  const cal = useFullCalendar();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const activateTool = useCompanionPanelStore((state) => state.activateTool);
  const calendarReturnHref = useCompanionPanelStore((state) => state.calendarReturnHref);
  const setCalendarReturnHref = useCompanionPanelStore((state) => state.setCalendarReturnHref);
  const setCalendarFocusDate = useCompanionPanelStore((state) => state.setCalendarFocusDate);

  const handleMinimizeToDrawer = () => {
    closeAiAssistant();
    setCalendarFocusDate(toLocalDateKey(cal.anchorDate));
    activateTool('calendar');
    const targetHref = calendarReturnHref;
    setCalendarReturnHref(null);
    if (targetHref && !targetHref.startsWith('/dashboard/calendar')) {
      router.push(targetHref);
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push('/dashboard');
  };

  const editorKey = cal.editorState
    ? `${cal.editorState.mode}-${cal.editorState.event?.id ?? cal.editorState.initialDate?.toISOString() ?? 'new'}-${cal.editorState.initialHour ?? ''}`
    : 'closed';

  return (
    <DriveSheetMain scrollClassName="flex flex-col !pt-0 !pb-0 lg:h-full lg:overflow-hidden">
      <div className="bg-drive-surface flex min-h-0 flex-1 flex-col lg:overflow-hidden">
        <CalendarToolbar
          viewMode={cal.viewMode}
          onChangeView={cal.setViewMode}
          anchorDate={cal.anchorDate}
          visibleDays={cal.visibleDays}
          isFetching={cal.isFetching}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onMinimize={handleMinimizeToDrawer}
          searchQuery={cal.searchQuery}
          onSearchChange={cal.setSearchQuery}
          sourceFilters={cal.sourceFilters}
          onToggleSource={cal.toggleSourceFilter}
          onToday={cal.goToday}
          onPrev={cal.goPrev}
          onNext={cal.goNext}
          onCreate={() => cal.openCreateModal()}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {isSidebarOpen && (
            <CalendarSidebar
              anchorDate={cal.anchorDate}
              sidebarMonth={cal.sidebarMonth}
              onChangeSidebarMonth={cal.setSidebarMonth}
              onSelectDate={cal.setAnchorDate}
              miniMonthItems={cal.miniMonthItems}
              sourceFilters={cal.sourceFilters}
              onToggleSource={cal.toggleSourceFilter}
              sourceCounts={cal.sourceCounts}
              showCompletedTasks={cal.showCompletedTasks}
              onToggleCompletedTasks={cal.setShowCompletedTasks}
            />
          )}

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {cal.error && (
              <DismissibleNotice
                role="alert"
                className="m-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="size-4 shrink-0" />
                <span>Không tải được dữ liệu lịch. Vui lòng thử lại sau.</span>
              </DismissibleNotice>
            )}

            {cal.isLoading ? (
              <div className="grid flex-1 grid-cols-7 gap-2 p-4">
                {Array.from({ length: 14 }, (_, i) => (
                  <div key={i} className="bg-surface-2 h-24 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : cal.viewMode === 'month' ? (
              <CalendarMonthView
                gridCells={cal.gridCells}
                items={cal.items}
                onSelectItem={cal.setSelectedItem}
                onCreateAt={(day) => cal.openCreateModal(day)}
                onFocusDay={cal.focusDay}
                onToggleTask={(item) => void cal.handleToggleTask(item)}
              />
            ) : cal.viewMode === 'agenda' ? (
              <CalendarAgendaView
                days={cal.visibleDays}
                items={cal.items}
                onSelectItem={cal.setSelectedItem}
                onToggleTask={(item) => void cal.handleToggleTask(item)}
                onCreate={() => cal.openCreateModal()}
              />
            ) : (
              <CalendarWeekDayView
                mode={cal.viewMode}
                days={cal.visibleDays}
                items={cal.items}
                onSelectItem={cal.setSelectedItem}
                onCreateAt={(day, hour) => cal.openCreateModal(day, hour)}
                onFocusDay={cal.focusDay}
                onToggleTask={(item) => void cal.handleToggleTask(item)}
              />
            )}
          </div>
        </div>
      </div>

      {cal.editorState && (
        <EventEditorModal
          key={editorKey}
          editorState={cal.editorState}
          isSaving={cal.isSavingEvent}
          onClose={cal.closeEditor}
          onSave={cal.handleSaveEvent}
        />
      )}

      <CalendarItemDetailModal
        item={cal.selectedItem}
        cycleHref={cal.getCycleHref(cal.selectedItem?.cycleId ?? null)}
        isDeleting={cal.isDeletingEvent}
        onClose={() => cal.setSelectedItem(null)}
        onEditEvent={cal.openEditModal}
        onDeleteEvent={cal.handleDeleteEvent}
        onToggleTask={cal.handleToggleTask}
        onDeleteTask={cal.handleDeleteTask}
      />
    </DriveSheetMain>
  );
}
