'use client';

import { ClipboardList, Share2 } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import { RuleSetRowActions } from './rule-set-row-actions';
import {
  getRuleSetCardStatus,
  nonEmptyText,
  RULE_SET_KIND_LABELS,
  type RuleSetCardStatus,
  ruleSetStatusDotClass,
  ruleSetStatusLabel,
} from './scoring-criteria-labels';

interface ScoringCriteriaGridModeProps {
  canCreate?: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  isDeleteVersionPending: boolean;
  isStatusChangePending: boolean;
  onCloneVersion: (ruleSet: ScoringRuleSet, versionId?: string) => void;
  onCopyRuleSet?: (ruleSet: ScoringRuleSet) => void;
  onDeleteVersion: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  onRequestStatusChange: (ruleSet: ScoringRuleSet, nextStatus: RuleSetCardStatus) => void;
  onShare?: (ruleSet: ScoringRuleSet) => void;
  onUnlockActiveEdit?: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  ruleSets: ScoringRuleSet[];
  viewMode: ViewMode;
}

export function ScoringCriteriaGridMode({
  canCreate = false,
  canDeactivate,
  canDelete,
  canManage,
  isDeleteVersionPending,
  isStatusChangePending,
  onCloneVersion,
  onCopyRuleSet,
  onDeleteVersion,
  onManage,
  onRequestStatusChange,
  onShare,
  onUnlockActiveEdit,
  ruleSets,
  viewMode,
}: ScoringCriteriaGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {ruleSets.map((ruleSet) => {
          const latestVersion = ruleSet.latestVersion;
          const status = getRuleSetCardStatus(ruleSet);
          const kindLabel = ruleSet.templateKind
            ? RULE_SET_KIND_LABELS[ruleSet.templateKind]
            : 'Chưa phân loại';

          return (
            <div
              key={`grid-${ruleSet.id}-${latestVersion?.id ?? 'default'}`}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                onManage(ruleSet.id, latestVersion?.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  const target = event.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  onManage(ruleSet.id, latestVersion?.id);
                }
              }}
              className="group bg-drive-card hover:bg-drive-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 select-none hover:shadow-xs dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <ClipboardList className="size-5" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 dark:text-neutral-400">
                      {nonEmptyText(ruleSet.entryCohortCode, 'Chung')} • v
                      {latestVersion?.versionNumber ?? 1}
                    </span>
                  </div>

                  <div
                    className="-mr-1 flex shrink-0 items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {onShare ? (
                      <SimpleTooltip content="Chia sẻ quyền truy cập">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onShare(ruleSet);
                          }}
                          aria-label={`Chia sẻ ${ruleSet.name}`}
                          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 opacity-0 transition-all group-hover:opacity-100 hover:bg-slate-200/80 hover:text-slate-900 focus-visible:opacity-100 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                        >
                          <Share2 className="size-4" aria-hidden="true" />
                        </button>
                      </SimpleTooltip>
                    ) : null}
                    <RuleSetRowActions
                      canCreate={canCreate}
                      canDeactivate={canDeactivate}
                      canDelete={canDelete}
                      canManage={canManage}
                      isDeleteVersionPending={isDeleteVersionPending}
                      isStatusChangePending={isStatusChangePending}
                      onCloneVersion={onCloneVersion}
                      onCopyRuleSet={onCopyRuleSet}
                      onDeleteVersion={onDeleteVersion}
                      onManage={onManage}
                      onRequestStatusChange={onRequestStatusChange}
                      onShare={onShare}
                      onUnlockActiveEdit={onUnlockActiveEdit}
                      ruleSet={ruleSet}
                      showQuickActions={false}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <h3
                    title={ruleSet.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {ruleSet.name}
                  </h3>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-neutral-400">
                    {nonEmptyText(ruleSet.majorName, 'Tất cả ngành')} • {kindLabel}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-neutral-400">
                  <span className={`size-1.5 rounded-full ${ruleSetStatusDotClass(status)}`} />
                  {ruleSetStatusLabel(status)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
