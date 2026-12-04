'use client';

import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { TasksWorkflowSection } from '@/features/companion-panel/components/panels/tasks-workflow-section';
import { useCompanionTasks } from '@/features/companion-panel/hooks/use-companion-tasks';
import { toLocalDateKey } from '@/features/companion-panel/lib/calendar-day';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

function dueIsoToInputDate(dueDate: string | null): string {
  if (!dueDate) {
    return '';
  }
  const d = new Date(dueDate);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return toLocalDateKey(d);
}

function inputDateToDueIso(value: string): string | null {
  if (!value) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59).toISOString();
}

export function TasksPanel() {
  const router = useRouter();
  const closeDrawer = useCompanionPanelStore((state) => state.closeDrawer);
  const { tasks, rawTasks, isLoading, createTask, updateTask, toggleTask, deleteTask } =
    useCompanionTasks(true);

  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const workflowTasks = useMemo(
    () => rawTasks.filter((t) => t.source === 'WORKFLOW'),
    [rawTasks],
  );
  const personalTasks = useMemo(
    () => tasks.filter((t) => t.source !== 'WORKFLOW'),
    [tasks],
  );
  const incompleteTasks = personalTasks.filter((t) => !t.isCompleted);
  const completedPersonalTasks = personalTasks.filter((t) => t.isCompleted);
  const completedWorkflowTasks = workflowTasks.filter((t) => t.isCompleted);
  const totalCompletedCount = completedPersonalTasks.length + completedWorkflowTasks.length;

  const handleWorkflowNavigate = (href: string) => {
    router.push(href);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      closeDrawer();
    }
  };

  const handleCreate = async () => {
    if (!newTitle.trim()) {
      setIsAdding(false);
      return;
    }

    await createTask({
      title: newTitle.trim(),
      dueDate: inputDateToDueIso(newDueDate),
    });

    setNewTitle('');
    setNewDueDate('');
    setIsAdding(false);
  };

  const startEdit = (task: CompanionTask) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDueDate(dueIsoToInputDate(task.dueDate));
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setEditingId(null);
    await updateTask({
      id,
      input: {
        title: trimmed,
        dueDate: inputDateToDueIso(editDueDate),
      },
    });
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) {
      return false;
    }
    return new Date(dueDate).getTime() < nowMs;
  };

  const formatDueDate = (dueDate: string | null) => {
    if (!dueDate) {
      return null;
    }
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(dueDate));
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Scrollable list */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {/* Loading Skeletons */}
        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-surface-2 h-10 animate-pulse rounded-xl" />
            ))}
          </div>
        )}

        {/* Automated Workflow Tasks per Program */}
        {!isLoading && workflowTasks.length > 0 && (
          <TasksWorkflowSection
            tasks={workflowTasks}
            onNavigate={handleWorkflowNavigate}
            formatDueDate={formatDueDate}
            isOverdue={isOverdue}
          />
        )}

        {/* Personal Tasks Section (Google Tasks flat style) */}
        <div
          className={
            workflowTasks.length > 0 ? 'border-line/50 space-y-1 border-t pt-2.5' : 'space-y-1'
          }
        >
          {/* Add Task Button / Inline Form */}
          {!isAdding ? (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="text-accent hover:bg-accent-soft/35 flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 text-left text-[13px] font-medium transition-colors"
            >
              <Plus className="size-4.5 shrink-0" />
              <span>Thêm nhiệm vụ</span>
            </button>
          ) : (
            <div className="border-line bg-surface space-y-2.5 rounded-xl border p-2.5 shadow-2xs">
              <input
                autoFocus
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    void handleCreate();
                  }
                  if (e.key === 'Escape') {
                    setIsAdding(false);
                  }
                }}
                placeholder="Tiêu đề nhiệm vụ"
                className="text-fg placeholder:text-fg-subtle w-full bg-transparent text-sm outline-none"
              />

              <div className="border-line/50 flex items-center justify-between border-t pt-2">
                <div className="flex items-center gap-1.5">
                  <CalendarIcon className="text-fg-subtle size-3.5" />
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="text-fg-subtle cursor-pointer bg-transparent text-xs outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="text-fg-subtle hover:text-fg cursor-pointer px-2 py-1 text-xs font-medium"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreate()}
                    className="bg-accent text-accent-on hover:bg-accent-strong cursor-pointer rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    Lưu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Empty state (only when both workflow and personal lists are empty) */}
          {!isLoading && workflowTasks.length === 0 && personalTasks.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
                <CheckCircle2 className="text-accent size-6" />
              </div>
              <p className="text-fg mt-3 text-sm font-medium">Chưa có nhiệm vụ nào</p>
              <p className="text-fg-subtle mt-1 text-xs">
                Thêm việc cần làm để theo dõi tiến độ
              </p>
            </div>
          )}

          {/* Incomplete Personal Tasks */}
          {incompleteTasks.length > 0 && (
            <div className="space-y-0.5">
              {incompleteTasks.map((task) => renderTaskRow(task, false))}
            </div>
          )}
        </div>

        {/* Completed Tasks Accordion */}
        {totalCompletedCount > 0 && (
          <div className="border-line/50 border-t pt-2">
            <button
              type="button"
              onClick={() => setIsCompletedOpen((prev) => !prev)}
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex w-full cursor-pointer items-center justify-between rounded-xl px-2 py-1.5 text-xs font-medium transition-colors"
            >
              <span>Đã hoàn thành ({totalCompletedCount})</span>
              {isCompletedOpen ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
            </button>

            {isCompletedOpen && (
              <div className="animate-in fade-in mt-1 space-y-0.5">
                {completedWorkflowTasks.map((task) => renderCompletedWorkflowRow(task))}
                {completedPersonalTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  function renderCompletedWorkflowRow(task: CompanionTask) {
    return (
      <div
        key={task.id}
        className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 opacity-80"
      >
        <Check className="text-ok size-4 shrink-0 stroke-[2.5]" aria-hidden="true" />
        <p className="text-fg-subtle min-w-0 flex-1 truncate text-[13px] line-through">
          {task.title}
        </p>
        {task.programCode && (
          <span className="text-fg-subtle shrink-0 font-mono text-[10px]">
            {task.programCode}
          </span>
        )}
      </div>
    );
  }

  function renderTaskRow(task: CompanionTask, isDone: boolean) {
    const overdue = !isDone && isOverdue(task.dueDate);
    const isEditing = editingId === task.id;

    if (isEditing) {
      return (
        <div
          key={task.id}
          className="border-line bg-surface space-y-2 rounded-xl border p-2.5 shadow-2xs"
        >
          <input
            autoFocus
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void handleSaveEdit(task.id);
              }
              if (e.key === 'Escape') {
                setEditingId(null);
              }
            }}
            className="text-fg w-full bg-transparent text-sm outline-none"
          />
          <div className="border-line/50 flex items-center justify-between border-t pt-2">
            <div className="flex items-center gap-1.5">
              <CalendarIcon className="text-fg-subtle size-3.5" />
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="text-fg-subtle cursor-pointer bg-transparent text-xs outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-fg-subtle hover:text-fg cursor-pointer px-2 py-0.5 text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEdit(task.id)}
                className="bg-primary cursor-pointer rounded-full px-3 py-0.5 text-xs font-semibold text-white"
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={task.id}
        className="group hover:border-line/60 hover:bg-surface-2 flex items-start gap-3 rounded-xl border border-transparent p-2 transition-colors"
      >
        <button
          type="button"
          onClick={() => void toggleTask(task)}
          aria-label={isDone ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'}
          className={`mt-0.5 flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
            isDone
              ? 'border-primary bg-primary text-white'
              : 'hover:border-primary border-slate-400/80 dark:border-slate-500'
          }`}
        >
          {isDone && <Check className="size-3 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={`text-sm leading-snug break-words ${
              isDone ? 'text-fg-subtle line-through' : 'text-fg'
            }`}
          >
            {task.title}
          </p>

          {task.dueDate && (
            <span
              className={`mt-0.5 inline-block text-[11px] ${
                isDone
                  ? 'text-fg-subtle/70'
                  : overdue
                    ? 'text-danger font-medium'
                    : 'text-fg-subtle'
              }`}
            >
              Hạn: {formatDueDate(task.dueDate)}
              {overdue && ' (Quá hạn)'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <SimpleTooltip side="left" content="Sửa nhiệm vụ">
            <button
              type="button"
              onClick={() => startEdit(task)}
              aria-label="Sửa nhiệm vụ"
              className="text-fg-subtle hover:text-drive-blue cursor-pointer p-0.5"
            >
              <Pencil className="size-3.5" />
            </button>
          </SimpleTooltip>
          <SimpleTooltip side="left" content="Xóa nhiệm vụ">
            <button
              type="button"
              onClick={() => void deleteTask(task.id)}
              aria-label="Xóa nhiệm vụ"
              className="text-fg-subtle hover:text-danger cursor-pointer p-0.5"
            >
              <Trash2 className="size-3.5" />
            </button>
          </SimpleTooltip>
        </div>
      </div>
    );
  }
}
