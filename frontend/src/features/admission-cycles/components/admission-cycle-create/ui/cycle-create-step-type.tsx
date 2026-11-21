'use client';

import { ArrowDown } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  type AdmissionCycleType,
  type CycleApplicationSummary,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

import { CycleCreateSupplementaryCard } from './cycle-create-supplementary-card';
import { CycleQuestionCard } from './cycle-question-card';

const TYPE_OPTIONS: Array<{ caption: string; value: AdmissionCycleType }> = [
  {
    caption: 'Tuyển sinh viên mới vào chương trình KSTN',
    value: 'ADMISSION',
  },
  {
    caption: 'Xét chuyển tiếp sinh viên đang học lên năm tiếp theo',
    value: 'PROMOTION',
  },
  {
    caption: 'Xét công nhận hoàn thành toàn khóa chương trình',
    value: 'COMPLETION',
  },
];

interface CycleCreateStepTypeProps {
  hasConfirmedType: boolean;
  isActive: boolean;
  isCompleted: boolean;
  isNextUnlocked: boolean;
  onContinueFromSupplementary: () => void;
  onRefetchSupplementary: () => void;
  onRosterSelectionChange: (updater: (prev: string[]) => string[]) => void;
  onSelectType: (type: AdmissionCycleType) => void;
  rosterEnrollmentIds: string[];
  sourceCycleId: string;
  supplementaryCandidates: CycleApplicationSummary[];
  supplementaryIsError: boolean;
  supplementaryIsPending: boolean;
  type: AdmissionCycleType;
}

/** Câu 2: Clean Google Forms multiple-choice radio list for selecting Cycle Type (+ supplementary roster). */
export function CycleCreateStepType({
  hasConfirmedType,
  isActive,
  isCompleted,
  isNextUnlocked,
  onContinueFromSupplementary,
  onRefetchSupplementary,
  onRosterSelectionChange,
  onSelectType,
  rosterEnrollmentIds,
  sourceCycleId,
  supplementaryCandidates,
  supplementaryIsError,
  supplementaryIsPending,
  type,
}: CycleCreateStepTypeProps) {
  return (
    <CycleQuestionCard
      id="create-step-2"
      isActive={isActive}
      isCompleted={isCompleted}
      question="Loại đợt xét duyệt là gì?"
      required
    >
      <div
        id="cycle-type"
        role="radiogroup"
        aria-label="Loại đợt xét duyệt"
        className="space-y-1.5"
      >
        {TYPE_OPTIONS.map((item) => {
          const isSelected = hasConfirmedType && type === item.value;
          const isSuggestedDefault = !hasConfirmedType && type === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectType(item.value)}
              className={cn(
                'flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                isSelected
                  ? 'bg-drive-blue-container/40 dark:bg-blue-950/40'
                  : 'hover:bg-drive-bg dark:hover:bg-neutral-800/70',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-4.5 shrink-0 place-items-center rounded-full border-2 transition-colors',
                  isSelected
                    ? 'border-drive-blue dark:border-blue-400'
                    : isSuggestedDefault
                      ? 'border-drive-blue/50 dark:border-blue-500/50'
                      : 'border-slate-400/80 dark:border-neutral-600',
                )}
              >
                {isSelected && (
                  <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                )}
              </span>

              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium text-slate-900 dark:text-neutral-100">
                  {REVIEW_CYCLE_TYPE_LABELS[item.value]}
                </span>
                <span className="ml-2 text-xs text-slate-500 dark:text-neutral-400">
                  — {item.caption}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {sourceCycleId && (
        <div className="mt-4 space-y-3">
          <CycleCreateSupplementaryCard
            candidates={supplementaryCandidates}
            isError={supplementaryIsError}
            isPending={supplementaryIsPending}
            onRefetch={onRefetchSupplementary}
            onSelectionChange={onRosterSelectionChange}
            selectedEnrollmentIds={rosterEnrollmentIds}
          />

          {!isNextUnlocked && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                disabled={rosterEnrollmentIds.length === 0}
                onClick={onContinueFromSupplementary}
                className="h-8.5 px-4 text-xs"
              >
                <span>Tiếp tục</span>
                <ArrowDown className="size-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}
    </CycleQuestionCard>
  );
}
