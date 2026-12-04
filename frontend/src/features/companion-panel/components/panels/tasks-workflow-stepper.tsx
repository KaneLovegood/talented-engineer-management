'use client';

import { Calendar as CalendarIcon, Check, ChevronRight } from 'lucide-react';

import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

export interface ProgramPipelineGroup {
  activeSteps: CompanionTask[];
  completedCount: number;
  programCode: string;
  programId: string;
  programName: string;
  steps: CompanionTask[];
  totalSteps: number;
}

interface TasksWorkflowStepperProps {
  formatDueDate: (dueDate: string | null) => string | null;
  groups: ProgramPipelineGroup[];
  isOverdue: (dueDate: string | null) => boolean;
  onNavigate: (href: string) => void;
  replayingTasks: Record<string, CompanionTask>;
  showProgramHeading?: boolean;
}

export function TasksWorkflowStepper({
  formatDueDate,
  groups,
  isOverdue,
  onNavigate,
  replayingTasks,
  showProgramHeading = true,
}: TasksWorkflowStepperProps) {
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <div key={group.programId} className="space-y-0.5">
          {showProgramHeading && (
            <div className="flex items-center justify-between gap-2 px-2 py-1">
              <span
                title={group.programName}
                className="text-fg-muted truncate text-xs font-medium"
              >
                {group.programCode}
              </span>
              <span className="text-fg-subtle shrink-0 text-[11px] tabular-nums">
                {group.completedCount}/{group.totalSteps}
              </span>
            </div>
          )}

          <ol className="space-y-0">
            {group.steps.map((step, index) => {
              const isLast = index === group.steps.length - 1;
              const isCompleted = step.stageState === 'COMPLETED';
              const isActive = step.stageState === 'ACTIVE';
              const isActionable = isActive && Boolean(step.requiresMyAction) && Boolean(step.actionHref);
              const isReplaying = Boolean(replayingTasks[step.id]);
              const dueLabel = formatDueDate(step.dueDate);
              const overdue = isActive && isOverdue(step.dueDate);

              const content = (
                <>
                  {/* Minimal vertical step node + subtle thread */}
                  <div className="flex flex-col items-center pt-0.5">
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold transition-colors ${
                        isCompleted
                          ? isReplaying
                            ? 'task-check-fill bg-ok text-ok-on'
                            : 'bg-ok text-ok-on'
                          : isActionable
                            ? 'border-accent text-accent border-[1.75px]'
                            : 'border-line text-fg-subtle border'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
                      ) : (
                        step.stepOrder ?? index + 1
                      )}
                    </span>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`mt-1 w-px flex-1 ${
                          isCompleted ? 'bg-ok/45' : 'bg-line/60'
                        }`}
                      />
                    )}
                  </div>

                  {/* Single-line Google Tasks style row */}
                  <div className="min-w-0 flex-1 pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`relative truncate text-[13px] leading-snug ${
                          isCompleted
                            ? isReplaying
                              ? 'task-title-hop text-fg-subtle'
                              : 'text-fg-subtle line-through'
                            : isActionable
                              ? 'text-fg font-medium'
                              : 'text-fg-muted'
                        }`}
                      >
                        {step.title}
                        {isReplaying && (
                          <span
                            aria-hidden="true"
                            className="task-strike-draw bg-ok/80 absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full"
                          />
                        )}
                      </span>
                      {isActionable && (
                        <ChevronRight
                          className="text-fg-subtle group-hover:text-accent size-3.5 shrink-0 transition-colors"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {dueLabel && isActive && (
                      <span
                        className={`border-line/75 mt-1 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] tabular-nums ${
                          overdue ? 'border-danger/40 text-danger' : 'text-fg-subtle'
                        }`}
                      >
                        <CalendarIcon className="size-2.5" aria-hidden="true" />
                        {dueLabel}
                      </span>
                    )}
                  </div>
                </>
              );

              return (
                <li key={step.id}>
                  {isActionable ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(step.actionHref!)}
                      className="group hover:bg-surface-2 flex w-full cursor-pointer items-stretch gap-2.5 rounded-xl px-2 pt-1 text-left transition-colors"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex items-stretch gap-2.5 px-2 pt-1">{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}
