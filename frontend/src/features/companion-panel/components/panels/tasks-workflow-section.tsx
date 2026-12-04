'use client';

import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  GitBranch,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  type ProgramPipelineGroup,
  TasksWorkflowStepper,
} from '@/features/companion-panel/components/panels/tasks-workflow-stepper';
import { useTaskCompletionStore } from '@/features/companion-panel/stores/task-completion.store';
import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

interface TasksWorkflowSectionProps {
  formatDueDate: (dueDate: string | null) => string | null;
  isOverdue: (dueDate: string | null) => boolean;
  onNavigate: (href: string) => void;
  tasks: CompanionTask[];
}

const REPLAY_FADE_MS = 1350;
const REPLAY_CLEAR_MS = 1700;

export function TasksWorkflowSection({
  formatDueDate,
  isOverdue,
  onNavigate,
  tasks,
}: TasksWorkflowSectionProps) {
  const pendingReplayTasks = useTaskCompletionStore((state) => state.pendingReplayTasks);
  const clearReplayedTasks = useTaskCompletionStore((state) => state.clearReplayedTasks);
  const [selectedProgramId, setSelectedProgramId] = useState<string>('ALL');
  const [showAllSequences, setShowAllSequences] = useState(false);
  const [expandedProgramId, setExpandedProgramId] = useState<string | null>(null);
  const [fadingIds, setFadingIds] = useState<Set<string>>(() => new Set());
  const scheduledIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<number[]>([]);

  // Replay check + 1-hop + strikethrough animation as soon as the user views TasksPanel, then clear
  useEffect(() => {
    const ids = Object.keys(pendingReplayTasks);
    const newIds = ids.filter((id) => !scheduledIdsRef.current.has(id));
    if (newIds.length === 0) {
      return;
    }

    for (const id of newIds) {
      scheduledIdsRef.current.add(id);
    }

    const fadeTimer = window.setTimeout(() => {
      setFadingIds((prev) => {
        const next = new Set(prev);
        for (const id of newIds) {
          next.add(id);
        }
        return next;
      });
    }, REPLAY_FADE_MS);

    const clearTimer = window.setTimeout(() => {
      clearReplayedTasks(newIds);
      setFadingIds((prev) => {
        const next = new Set(prev);
        for (const id of newIds) {
          next.delete(id);
          scheduledIdsRef.current.delete(id);
        }
        return next;
      });
    }, REPLAY_CLEAR_MS);

    timersRef.current.push(fadeTimer, clearTimer);
  }, [clearReplayedTasks, pendingReplayTasks]);

  useEffect(() => {
    const timers = timersRef.current;
    const scheduled = scheduledIdsRef.current;
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
      timers.length = 0;
      if (scheduled.size > 0) {
        clearReplayedTasks(Array.from(scheduled));
        scheduled.clear();
      }
    };
  }, [clearReplayedTasks]);

  const programGroups = useMemo<ProgramPipelineGroup[]>(() => {
    const map = new Map<string, ProgramPipelineGroup>();
    for (const task of tasks) {
      const pid = task.programId ?? 'unknown';
      const existing = map.get(pid);
      if (existing) {
        existing.steps.push(task);
      } else {
        map.set(pid, {
          activeSteps: [],
          completedCount: 0,
          programCode: task.programCode ?? 'CT',
          programId: pid,
          programName: task.programName ?? 'Chương trình KSTN',
          steps: [task],
          totalSteps: task.totalSteps ?? 1,
        });
      }
    }

    const groups = Array.from(map.values()).map((group) => {
      const ordered = [...group.steps].sort((a, b) => (a.stepOrder ?? 0) - (b.stepOrder ?? 0));
      const activeSteps = ordered.filter(
        (step) => step.stageState === 'ACTIVE' && Boolean(step.requiresMyAction),
      );
      const completedCount = ordered.filter((step) => step.stageState === 'COMPLETED').length;
      const maxTotal = ordered.reduce((acc, s) => Math.max(acc, s.totalSteps ?? ordered.length), 1);
      return {
        ...group,
        activeSteps,
        completedCount,
        steps: ordered,
        totalSteps: maxTotal,
      };
    });

    return groups.sort((a, b) => {
      const aHas = a.activeSteps.length > 0 ? 1 : 0;
      const bHas = b.activeSteps.length > 0 ? 1 : 0;
      return bHas - aHas;
    });
  }, [tasks]);

  const effectiveProgramId =
    selectedProgramId !== 'ALL' && programGroups.some((g) => g.programId === selectedProgramId)
      ? selectedProgramId
      : 'ALL';

  const groupById = useMemo(
    () => new Map(programGroups.map((g) => [g.programId, g])),
    [programGroups],
  );

  // Merge active tasks + completed tasks queued to replay check + hop + strikethrough
  const activeFeedItems = useMemo(() => {
    const list: Array<{ isReplaying: boolean; task: CompanionTask }> = [];
    const seen = new Set<string>();

    for (const completed of Object.values(pendingReplayTasks)) {
      if (completed.source !== 'WORKFLOW') {
        continue;
      }
      if (effectiveProgramId !== 'ALL' && completed.programId !== effectiveProgramId) {
        continue;
      }
      seen.add(completed.id);
      list.push({ isReplaying: true, task: completed });
    }

    for (const group of programGroups) {
      if (effectiveProgramId !== 'ALL' && group.programId !== effectiveProgramId) {
        continue;
      }
      for (const step of group.activeSteps) {
        if (!seen.has(step.id)) {
          seen.add(step.id);
          list.push({ isReplaying: false, task: step });
        }
      }
    }

    return list;
  }, [effectiveProgramId, pendingReplayTasks, programGroups]);

  const visibleGroups = useMemo(() => {
    if (effectiveProgramId === 'ALL') {
      return programGroups;
    }
    return programGroups.filter((g) => g.programId === effectiveProgramId);
  }, [effectiveProgramId, programGroups]);

  if (programGroups.length === 0) {
    return null;
  }

  const isSequenceView = effectiveProgramId !== 'ALL' || showAllSequences;

  if (!isSequenceView && activeFeedItems.length === 0) {
    return (
      <section aria-label="Nhiệm vụ theo chương trình">
        <p className="text-fg-subtle px-2 py-1.5 text-xs">Không còn việc</p>
      </section>
    );
  }

  return (
    <section aria-label="Nhiệm vụ theo chương trình" className="space-y-1">
      {/* Google Tasks style clean top list selector */}
      <div className="flex items-center justify-between gap-2 px-2 pb-1">
        {programGroups.length > 1 ? (
          <div className="relative flex min-w-0 items-center">
            <select
              aria-label="Lọc nhiệm vụ theo chương trình"
              value={effectiveProgramId}
              onChange={(event) => {
                const next = event.target.value;
                setSelectedProgramId(next);
                setExpandedProgramId(null);
              }}
              className="bg-surface text-fg hover:text-accent max-w-[230px] cursor-pointer appearance-none truncate pr-5 text-[13px] font-semibold outline-none"
            >
              <option value="ALL" className="bg-surface text-fg">
                Tất cả chương trình
              </option>
              {programGroups.map((group) => (
                <option key={group.programId} value={group.programId} className="bg-surface text-fg">
                  {group.programCode} ({group.completedCount}/{group.totalSteps})
                </option>
              ))}
            </select>
            <ChevronDown
              className="text-fg-subtle pointer-events-none -ml-4 size-3.5 shrink-0"
              aria-hidden="true"
            />
          </div>
        ) : (
          <span
            title={programGroups[0].programName}
            className="text-fg truncate text-[13px] font-semibold"
          >
            {programGroups[0].programCode}
          </span>
        )}

        <SimpleTooltip
          side="left"
          content={isSequenceView ? 'Xem danh sách gọn' : 'Xem chuỗi bước tuần tự'}
        >
          <button
            type="button"
            onClick={() => {
              if (effectiveProgramId !== 'ALL') {
                setSelectedProgramId('ALL');
                setShowAllSequences(false);
              } else {
                setShowAllSequences((prev) => !prev);
              }
            }}
            aria-label={isSequenceView ? 'Xem danh sách gọn' : 'Xem chuỗi bước tuần tự'}
            aria-pressed={isSequenceView}
            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors ${
              isSequenceView
                ? 'bg-accent-soft text-accent'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
            }`}
          >
            <GitBranch className="size-3.5" aria-hidden="true" />
            <span>Chuỗi</span>
          </button>
        </SimpleTooltip>
      </div>

      {/* Mode 1: Clean flat Google Tasks rows */}
      {!isSequenceView && (
        <div className="space-y-0.5">
          {activeFeedItems.length === 0 ? (
            <p className="text-fg-subtle px-2 py-2 text-xs">
              Không có việc chờ xử lý
            </p>
          ) : (
            activeFeedItems.map(({ task, isReplaying }) => {
              const overdue = !isReplaying && isOverdue(task.dueDate);
              const dueLabel = formatDueDate(task.dueDate);
              const stepOrder = task.stepOrder ?? 1;
              const totalSteps = task.totalSteps ?? 1;
              const isExpanded = Boolean(task.programId && expandedProgramId === task.programId);
              const group = task.programId ? groupById.get(task.programId) : undefined;
              const isFading = isReplaying && fadingIds.has(task.id);

              return (
                <div key={task.id}>
                  <div
                    className={`group flex items-start gap-2.5 rounded-xl px-2 py-2 transition-all duration-300 ${
                      isFading
                        ? 'opacity-0'
                        : isReplaying
                          ? 'opacity-90'
                          : 'hover:bg-surface-2'
                    }`}
                  >
                    {/* Google Tasks style circle indicator (auto-checks with SVG draw on replay) */}
                    <button
                      type="button"
                      disabled={isReplaying || !task.actionHref}
                      onClick={() => task.actionHref && onNavigate(task.actionHref)}
                      aria-label={task.title}
                      className={`mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border-[1.75px] transition-colors ${
                        isReplaying
                          ? 'task-check-fill border-ok bg-ok text-ok-on'
                          : 'border-accent/80 hover:bg-accent-soft/60 cursor-pointer'
                      }`}
                    >
                      {isReplaying && (
                        <svg viewBox="0 0 24 24" className="size-3" aria-hidden="true">
                          <path
                            d="M5 12.5 L9.8 17.2 L19 7.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="review-complete-check"
                          />
                        </svg>
                      )}
                    </button>

                    {/* Title + compact 1-line meta */}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={isReplaying || !task.actionHref}
                        onClick={() => task.actionHref && onNavigate(task.actionHref)}
                        className="block w-full cursor-pointer text-left disabled:cursor-default"
                      >
                        <span
                          className={`relative inline-block max-w-full text-[13.5px] leading-snug ${
                            isReplaying ? 'task-title-hop text-fg-subtle' : 'text-fg font-medium'
                          }`}
                        >
                          {task.title}
                          {isReplaying && (
                            <span
                              aria-hidden="true"
                              className="task-strike-draw bg-ok/80 absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full"
                            />
                          )}
                        </span>
                      </button>

                      {/* Minimal Google Tasks metadata line */}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {task.programCode && (
                          <span className="text-fg-subtle font-mono">{task.programCode}</span>
                        )}
                        {totalSteps > 1 && task.programId && (
                          <>
                            <span aria-hidden="true" className="text-fg-subtle/50">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedProgramId((prev) =>
                                  prev === task.programId ? null : (task.programId ?? null),
                                )
                              }
                              className="text-accent hover:underline inline-flex cursor-pointer items-center gap-0.5 tabular-nums"
                            >
                              <span>
                                Bước {stepOrder}/{totalSteps}
                              </span>
                              <ChevronDown
                                className={`size-3 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          </>
                        )}
                        {dueLabel && !isReplaying && (
                          <span
                            className={`border-line/75 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] tabular-nums ${
                              overdue ? 'border-danger/40 text-danger' : 'text-fg-subtle'
                            }`}
                          >
                            <CalendarIcon className="size-2.5" aria-hidden="true" />
                            {dueLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Subtle open chevron on hover */}
                    {!isReplaying && task.actionHref && (
                      <button
                        type="button"
                        onClick={() => onNavigate(task.actionHref!)}
                        aria-label={`Mở ${task.title}`}
                        className="text-fg-subtle hover:text-accent mt-0.5 shrink-0 cursor-pointer opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                      >
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Inline expandable sequential subtasks (Google Tasks style) */}
                  {isExpanded && group && (
                    <div className="ml-5 border-l border-line/60 pl-2 pt-1 pb-1">
                      <TasksWorkflowStepper
                        groups={[group]}
                        replayingTasks={pendingReplayTasks}
                        onNavigate={onNavigate}
                        formatDueDate={formatDueDate}
                        isOverdue={isOverdue}
                        showProgramHeading={false}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Mode 2: Full sequential stepper for selected program or all programs */}
      {isSequenceView && (
        <TasksWorkflowStepper
          groups={visibleGroups}
          replayingTasks={pendingReplayTasks}
          onNavigate={onNavigate}
          formatDueDate={formatDueDate}
          isOverdue={isOverdue}
          showProgramHeading={effectiveProgramId === 'ALL' && programGroups.length > 1}
        />
      )}
    </section>
  );
}
