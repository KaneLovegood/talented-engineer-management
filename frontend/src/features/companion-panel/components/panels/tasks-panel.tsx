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
import { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionTasks } from '@/features/companion-panel/hooks/use-companion-tasks';
import { toLocalDateKey } from '@/features/companion-panel/lib/calendar-day';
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
  const { tasks, isLoading, createTask, updateTask, toggleTask, deleteTask } =
    useCompanionTasks(true);

  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const incompleteTasks = tasks.filter((t) => !t.isCompleted);
  const completedTasks = tasks.filter((t) => t.isCompleted);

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
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Add Task Button / Form */}
        <div className="border-line bg-surface rounded-2xl border p-3 shadow-2xs">
          {!isAdding ? (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="text-primary hover:text-primary/80 flex w-full cursor-pointer items-center gap-2.5 text-left text-sm font-medium"
            >
              <div className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-full">
                <Plus className="size-4" />
              </div>
              <span>Thêm nhiệm vụ</span>
            </button>
          ) : (
            <div className="space-y-3">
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
                placeholder="Nhập tên nhiệm vụ..."
                className="text-fg placeholder:text-fg-subtle w-full bg-transparent text-sm outline-none"
              />

              <div className="border-line/50 flex items-center justify-between border-t pt-2.5">
                <div className="flex items-center gap-1.5">
                  <CalendarIcon className="text-fg-subtle size-3.5" />
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="text-fg-subtle cursor-pointer bg-transparent text-xs outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="text-fg-subtle hover:text-fg px-2.5 py-1 text-xs font-medium"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreate()}
                    className="bg-primary hover:bg-primary/90 rounded-full px-3.5 py-1 text-xs font-semibold text-white shadow-xs"
                  >
                    Lưu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Loading Skeletons */}
        {isLoading && (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-surface-2 h-12 animate-pulse rounded-xl" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
              <CheckCircle2 className="size-6 text-[#1a73e8]" />
            </div>
            <p className="text-fg mt-3 text-sm font-medium">Chưa có nhiệm vụ nào</p>
            <p className="text-fg-subtle mt-1 text-xs">
              Tạo việc cần làm để theo dõi tiến độ công việc của bạn
            </p>
          </div>
        )}

        {/* Incomplete Tasks */}
        <div className="space-y-1.5">
          {incompleteTasks.map((task) => renderTaskRow(task, false))}
        </div>

        {/* Completed Tasks Accordion */}
        {completedTasks.length > 0 && (
          <div className="border-line/60 border-t pt-3">
            <button
              type="button"
              onClick={() => setIsCompletedOpen((prev) => !prev)}
              className="text-fg-subtle hover:text-fg flex w-full cursor-pointer items-center justify-between py-1 text-xs font-semibold"
            >
              <span>Đã hoàn thành ({completedTasks.length})</span>
              {isCompletedOpen ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
            </button>

            {isCompletedOpen && (
              <div className="animate-in fade-in mt-2 space-y-1.5">
                {completedTasks.map((task) => renderTaskRow(task, true))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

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
