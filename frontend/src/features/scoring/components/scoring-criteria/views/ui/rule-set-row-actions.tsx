'use client';

import { CheckCircle2, Eye, MoreVertical, Pencil, Power, RotateCcw, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  isVersionEditableInPlace,
  type ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

import { getRuleSetCardStatus, type RuleSetCardStatus } from './scoring-criteria-labels';

interface RuleSetRowActionsProps {
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  isActionsVisible?: boolean;
  isDeleteVersionPending: boolean;
  isStatusChangePending: boolean;
  onCloneVersion: (ruleSet: ScoringRuleSet, versionId?: string) => void;
  onDeleteVersion: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  onOpenChange?: (open: boolean) => void;
  onRequestStatusChange: (ruleSet: ScoringRuleSet, nextStatus: RuleSetCardStatus) => void;
  ruleSet: ScoringRuleSet;
  showQuickActions?: boolean;
}

export function RuleSetRowActions({
  canDeactivate,
  canDelete,
  canManage,
  isActionsVisible = false,
  isDeleteVersionPending,
  isStatusChangePending,
  onCloneVersion,
  onDeleteVersion,
  onManage,
  onOpenChange,
  onRequestStatusChange,
  ruleSet,
  showQuickActions = true,
}: RuleSetRowActionsProps) {
  const latestVersion = ruleSet.latestVersion;
  const status = getRuleSetCardStatus(ruleSet);
  const canEditRuleSet = ruleSet.isManageable !== false && (canManage || ruleSet.isManageable);
  const canDeleteLatest =
    Boolean(latestVersion) && ruleSet.isManageable !== false && (canDelete || ruleSet.isManageable);
  const needsNewVersionToEdit =
    status === 'PUBLISHED' && !isVersionEditableInPlace(latestVersion ?? null);

  const handleEditClick = () => {
    if (needsNewVersionToEdit) {
      onCloneVersion(ruleSet, latestVersion?.id);
    } else {
      onManage(ruleSet.id, latestVersion?.id);
    }
  };

  const renderStatusMenuItem = () => {
    if (status === 'PUBLISHED') {
      return (
        <DropdownMenuItem
          disabled={isStatusChangePending}
          onClick={() => onRequestStatusChange(ruleSet, 'INACTIVE')}
        >
          <Power className="size-4 text-rose-600" aria-hidden="true" />
          Dừng hoạt động phiên bản
        </DropdownMenuItem>
      );
    }
    if (status === 'DRAFT') {
      return (
        <DropdownMenuItem
          disabled={isStatusChangePending}
          onClick={() => onRequestStatusChange(ruleSet, 'PUBLISHED')}
        >
          <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          Công bố phiên bản
        </DropdownMenuItem>
      );
    }
    return (
      <DropdownMenuItem
        disabled={isStatusChangePending}
        onClick={() => onRequestStatusChange(ruleSet, 'PUBLISHED')}
      >
        <RotateCcw className="size-4 text-emerald-600" aria-hidden="true" />
        Kích hoạt lại phiên bản
      </DropdownMenuItem>
    );
  };

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {showQuickActions && (
        <div
          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
            isActionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <SimpleTooltip content="Xem chi tiết">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onManage(ruleSet.id, latestVersion?.id);
              }}
              aria-label={`Xem chi tiết ${ruleSet.name}`}
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
            >
              <Eye className="size-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>

          {canEditRuleSet && (
            <SimpleTooltip content="Chỉnh sửa">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleEditClick();
                }}
                aria-label={`Chỉnh sửa ${ruleSet.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}
        </div>
      )}

      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          aria-label={`Thao tác cho ${ruleSet.name}`}
          title="Thao tác"
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end">
          <DropdownMenuItem onClick={() => onManage(ruleSet.id, latestVersion?.id)}>
            <Eye className="size-4" aria-hidden="true" />
            Xem chi tiết
          </DropdownMenuItem>

          {canEditRuleSet ? (
            <DropdownMenuItem onClick={handleEditClick}>
              <Pencil className="size-4" aria-hidden="true" />
              Chỉnh sửa
            </DropdownMenuItem>
          ) : null}

          {canDeactivate ? (
            <>
              <DropdownMenuSeparator />
              {renderStatusMenuItem()}
            </>
          ) : null}

          {latestVersion && canDeleteLatest ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                render={<button type="button" />}
                aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
                disabled={isDeleteVersionPending}
                onClick={() => onDeleteVersion(ruleSet, latestVersion)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Xóa vĩnh viễn
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
