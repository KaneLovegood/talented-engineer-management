'use client';

import { CheckCircle2, Copy, LoaderCircle, LockOpen } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { RuleSetVersion } from '@/features/scoring/types/scoring.types';
import type { FormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';
import { cn } from '@/lib/utils';

import { FormTemplateSyncBadge } from '../../ui/form-template-sync-banner';
import type { RuleSetDetailSection } from './rule-set-detail.types';

export interface RuleSetDetailDockProps {
  activeSection: RuleSetDetailSection;
  criteriaCount: number;
  formSync: FormTemplateSyncStatus;
  isBusy: boolean;
  isCompletingActiveEdit?: boolean;
  isDraft: boolean;
  isEditable: boolean;
  isEditing: boolean;
  isManageable: boolean;
  isPublishedAndEditable: boolean;
  isSavingRuleSet: boolean;
  onCancelEdit: () => void;
  onRequestClone: () => void;
  onRequestCompleteActiveEdit?: () => void;
  onRequestPublish: () => void;
  onRequestUnlockActiveEdit?: () => void;
  onSelectSection: (section: RuleSetDetailSection) => void;
  selectedVersion: RuleSetVersion | null;
}

const SECTION_ORDER: readonly RuleSetDetailSection[] = ['info', 'criteria', 'form'];

function resolveNextSectionFromKey(
  key: string,
  current: RuleSetDetailSection,
): RuleSetDetailSection | null {
  const index = SECTION_ORDER.indexOf(current);
  if (index < 0) {
    return null;
  }
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return SECTION_ORDER[(index + 1) % SECTION_ORDER.length];
    case 'ArrowLeft':
    case 'ArrowUp':
      return SECTION_ORDER[(index - 1 + SECTION_ORDER.length) % SECTION_ORDER.length];
    case 'Home':
      return SECTION_ORDER[0];
    case 'End':
      return SECTION_ORDER[SECTION_ORDER.length - 1];
    default:
      return null;
  }
}

/**
 * Bottom navigation & contextual action dock mirroring `WizardFloatingDock`,
 * allowing free switching across `1. Thông tin` · `2. Tiêu chí (n)` · `3. Mẫu đơn`.
 */
export function RuleSetDetailDock({
  activeSection,
  criteriaCount,
  formSync,
  isBusy,
  isCompletingActiveEdit = false,
  isDraft,
  isEditable,
  isEditing,
  isManageable,
  isPublishedAndEditable,
  isSavingRuleSet,
  onCancelEdit,
  onRequestClone,
  onRequestCompleteActiveEdit,
  onRequestPublish,
  onRequestUnlockActiveEdit,
  onSelectSection,
  selectedVersion,
}: RuleSetDetailDockProps) {
  const tabRefs = useRef<Record<RuleSetDetailSection, HTMLButtonElement | null>>({
    criteria: null,
    form: null,
    info: null,
  });

  const navItems: Array<{
    badge?: React.ReactNode;
    controls: string;
    id: string;
    key: RuleSetDetailSection;
    label: string;
  }> = [
    {
      controls: 'rule-set-panel-info',
      id: 'rule-set-tab-info',
      key: 'info',
      label: '1. Thông tin',
    },
    {
      controls: 'rule-set-panel-criteria',
      id: 'rule-set-tab-criteria',
      key: 'criteria',
      label: `2. Tiêu chí (${criteriaCount})`,
    },
    {
      badge:
        isEditable && formSync.severity !== 'ok' ? (
          <FormTemplateSyncBadge status={formSync} />
        ) : undefined,
      controls: 'rule-set-panel-form',
      id: 'rule-set-tab-form',
      key: 'form',
      label: '3. Mẫu đơn',
    },
  ];

  const handleTabKeyDown = (
    current: RuleSetDetailSection,
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    const next = resolveNextSectionFromKey(event.key, current);
    if (!next) {
      return;
    }
    event.preventDefault();
    onSelectSection(next);
    tabRefs.current[next]?.focus();
  };

  const publishDisabledReason =
    criteriaCount === 0 ? 'Cần thêm ít nhất 1 tiêu chí trước khi có thể công bố phiên bản.' : null;

  const publishButton = (
    <Button
      type="button"
      variant="drive-primary"
      shape="pill"
      size="pill-sm"
      disabled={isBusy || criteriaCount === 0}
      onClick={onRequestPublish}
    >
      {isBusy ? (
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
      )}
      <span>{isBusy ? 'Đang công bố...' : 'Công bố'}</span>
    </Button>
  );

  const renderRightCluster = () => {
    if (isEditing) {
      return (
        <div className="border-line/60 flex shrink-0 items-center justify-between gap-2 border-t pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
          <span className="text-fg-muted hidden text-xs sm:inline">
            Đang chỉnh sửa thông tin chung
          </span>
          <div className="flex items-center gap-2 sm:hidden">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={isSavingRuleSet}
              onClick={onCancelEdit}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="rule-set-form"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={isSavingRuleSet}
            >
              {isSavingRuleSet ? (
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{isSavingRuleSet ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
            </Button>
          </div>
        </div>
      );
    }

    if (isDraft && isManageable) {
      return (
        <div className="border-line/60 flex shrink-0 items-center justify-end gap-2 border-t pt-2 sm:border-t-0 sm:pt-0">
          {publishDisabledReason ? (
            <SimpleTooltip content={publishDisabledReason} side="top" align="end">
              <span className="inline-flex">{publishButton}</span>
            </SimpleTooltip>
          ) : (
            publishButton
          )}
        </div>
      );
    }

    if (isManageable && selectedVersion?.editingForActiveCycles === true) {
      return (
        <div className="border-line/60 flex shrink-0 items-center justify-end gap-2 border-t pt-2 sm:border-t-0 sm:pt-0">
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            disabled={isBusy || isCompletingActiveEdit}
            onClick={onRequestCompleteActiveEdit}
          >
            {isCompletingActiveEdit ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            )}
            <span>
              {isCompletingActiveEdit
                ? 'Đang kích hoạt lại...'
                : 'Hoàn tất chỉnh sửa & kích hoạt lại'}
            </span>
          </Button>
        </div>
      );
    }

    if (isManageable && !isEditable && selectedVersion?.status === 'PUBLISHED') {
      return (
        <div
          className={cn(
            'border-line/60 grid min-w-0 gap-2 border-t pt-2 md:flex md:shrink-0 md:items-center md:justify-end md:border-t-0 md:pt-0',
            onRequestUnlockActiveEdit && 'grid-cols-2',
          )}
        >
          {onRequestUnlockActiveEdit ? (
            <Button
              type="button"
              variant="drive-tonal"
              shape="pill"
              size="pill-sm"
              aria-label="Mở khóa chỉnh sửa tiêu chí"
              className="h-10 min-w-0 px-2 md:h-9 md:px-4"
              disabled={isBusy}
              onClick={onRequestUnlockActiveEdit}
            >
              <LockOpen className="size-3.5" aria-hidden="true" />
              <span>
                Mở khóa chỉnh sửa<span className="hidden md:inline"> tiêu chí</span>
              </span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            aria-label="Tạo phiên bản mới"
            className="h-10 min-w-0 px-2 md:h-9 md:px-4"
            disabled={isBusy}
            onClick={onRequestClone}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            <span>
              Tạo phiên bản<span className="hidden min-[360px]:inline"> mới</span>
            </span>
          </Button>
        </div>
      );
    }

    if (isPublishedAndEditable) {
      return (
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
            <span>Đang sửa trực tiếp bản công bố</span>
          </span>
        </div>
      );
    }

    return null;
  };

  const rightCluster = renderRightCluster();

  return (
    <footer
      aria-label="Thanh điều hướng chi tiết bộ tiêu chí"
      className="border-line/80 bg-drive-surface/95 lg:bg-drive-surface fixed inset-x-0 bottom-0 z-30 border-t shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md lg:static lg:inset-auto lg:z-20 lg:shadow-none lg:backdrop-blur-none dark:shadow-[0_-4px_16px_rgba(0,0,0,0.28)] lg:dark:shadow-none"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-6 md:flex-row md:items-center md:justify-between md:gap-4 md:py-3 lg:px-8">
        <div
          role="tablist"
          aria-label="Các mục của bộ tiêu chí"
          className="flex items-center justify-between gap-1 sm:flex-wrap sm:justify-start sm:gap-1.5"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.key;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[item.key] = el;
                }}
                id={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={item.controls}
                tabIndex={isActive ? 0 : -1}
                disabled={isSavingRuleSet}
                onClick={() => onSelectSection(item.key)}
                onKeyDown={(event) => handleTabKeyDown(item.key, event)}
                className={cn(
                  'focus-visible:ring-drive-blue/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs whitespace-nowrap transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5 sm:text-[13px]',
                  isActive
                    ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-fg font-medium',
                )}
              >
                <span className="tabular-nums">{item.label}</span>
                {item.badge}
              </button>
            );
          })}
        </div>

        {rightCluster}
      </div>
    </footer>
  );
}
