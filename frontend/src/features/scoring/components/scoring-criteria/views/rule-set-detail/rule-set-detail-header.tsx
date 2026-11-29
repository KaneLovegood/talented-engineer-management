'use client';

import {
  Check,
  ChevronDown,
  KeyRound,
  LoaderCircle,
  MessageSquare,
  Share2,
  Trash2,
} from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import {
  type RuleSetDetailSection,
  versionStatusLabel,
  versionStatusTone,
} from './rule-set-detail.types';
import type { RuleSetDetailVM } from './use-rule-set-detail';

interface RuleSetDetailHeaderProps {
  activeSection: RuleSetDetailSection;
  isSystemTemplate: boolean;
  onExit?: () => void;
  vm: RuleSetDetailVM;
}

/**
 * Silent Top Bar matching Concept 7 (`RuleSetCreateWizard`), displaying compact navigation,
 * version/status pills, and Drive M3 pill actions without duplicating the document title.
 */
export function RuleSetDetailHeader({
  activeSection,
  isSystemTemplate,
  onExit,
  vm,
}: RuleSetDetailHeaderProps) {
  const {
    canCommentRuleSet,
    canRequestAccess,
    canShareRuleSet,
    criteria,
    handleSelectVersion,
    isBusy,
    isCommentsOpen,
    isEditing,
    isManageable,
    isSavingRuleSet,
    requestDeleteSelectedVersion,
    requestPublish,
    ruleSetComments,
    selectedRuleSet,
    selectedVersion,
    selectedVersionId,
    setDeactivateConfirmIntent,
    setIsCommentsOpen,
    setIsEditing,
    setIsRequestAccessOpen,
    setIsShareModalOpen,
    setShowActivateVersionConfirm,
    sharingInfo,
    versions,
  } = vm;

  const canSwitchStatus =
    !isSystemTemplate &&
    isManageable &&
    !isEditing &&
    Boolean(selectedVersion) &&
    selectedVersion?.status !== 'ARCHIVED' &&
    selectedVersion?.editingForActiveCycles !== true;
  const isPublishedActive =
    selectedVersion?.status === 'PUBLISHED' && selectedVersion.isActive !== false;
  const isPublishedStopped =
    selectedVersion?.status === 'PUBLISHED' && selectedVersion.isActive === false;
  const isDraftVersion = selectedVersion?.status === 'DRAFT';
  const deleteActionLabel = versions.length <= 1 ? 'Xóa bộ tiêu chí' : 'Xóa phiên bản';

  const statusTone = selectedVersion ? versionStatusTone(selectedVersion) : null;
  const fallbackTitle = isSystemTemplate ? 'Mẫu tiêu chí hệ thống' : 'Chi tiết bộ tiêu chí';
  const showCompactRuleSetTitle =
    Boolean(selectedRuleSet) && (activeSection !== 'info' || isEditing || isSystemTemplate);
  const topTitle = showCompactRuleSetTitle
    ? (selectedRuleSet?.name ?? fallbackTitle)
    : isSystemTemplate
      ? 'Mẫu tiêu chí hệ thống'
      : 'Tiêu chí đánh giá';

  return (
    <header className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-2 border-b border-slate-200/70 pb-3 sm:mb-6 sm:flex sm:items-center sm:justify-between dark:border-neutral-800">
      <div className="contents sm:flex sm:min-w-0 sm:flex-1 sm:items-center sm:gap-2">
        {onExit ? (
          <BackButton
            className={cn(
              'col-start-1 row-start-1 shrink-0',
              isSavingRuleSet && 'pointer-events-none opacity-45',
            )}
            onClick={() => {
              if (!isSavingRuleSet) {
                onExit();
              }
            }}
            title="Quay lại danh sách bộ tiêu chí"
          />
        ) : null}

        <div className="col-span-2 row-start-2 flex min-w-0 flex-col gap-1.5 sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2 sm:gap-y-1">
          {showCompactRuleSetTitle ? (
            isSystemTemplate && activeSection !== 'info' ? (
              <h1
                title={topTitle}
                className="line-clamp-2 text-[15px] leading-snug font-bold text-slate-900 sm:line-clamp-none sm:max-w-full sm:truncate sm:text-sm sm:font-semibold sm:text-slate-800 dark:text-neutral-100"
              >
                {topTitle}
              </h1>
            ) : (
              <p
                title={topTitle}
                className="line-clamp-2 text-[15px] leading-snug font-bold text-slate-900 sm:line-clamp-none sm:max-w-full sm:truncate sm:text-sm sm:font-semibold sm:text-slate-800 dark:text-neutral-100"
              >
                {topTitle}
              </p>
            )
          ) : (
            <p
              title={topTitle}
              className="hidden max-w-full truncate text-sm font-medium text-slate-500 sm:block dark:text-neutral-400"
            >
              {topTitle}
            </p>
          )}

          {(versions.length > 1 || selectedVersion) && (
            <div className="flex flex-wrap items-center gap-1.5 sm:contents">
              {versions.length > 1 ? (
                <select
                  value={selectedVersionId}
                  disabled={isSavingRuleSet}
                  onChange={(event) => handleSelectVersion(event.target.value)}
                  aria-label="Chọn phiên bản"
                  className="focus:border-drive-blue h-7 cursor-pointer rounded-full border border-slate-300/80 bg-white px-2.5 font-mono text-xs font-semibold text-slate-700 shadow-2xs transition-colors outline-none focus:ring-2 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.versionNumber} ({versionStatusLabel(v)})
                    </option>
                  ))}
                </select>
              ) : selectedVersion ? (
                <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-slate-200/90 bg-slate-100/80 px-2.5 font-mono text-xs font-semibold text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
                  v{selectedVersion.versionNumber}
                </span>
              ) : null}

              {selectedVersion && statusTone ? (
                canSwitchStatus ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      type="button"
                      disabled={isBusy}
                      aria-label={`Trạng thái phiên bản: ${versionStatusLabel(selectedVersion)}. Nhấn để chuyển trạng thái`}
                      title="Chuyển trạng thái phiên bản"
                      className={cn(
                        'focus-visible:ring-drive-blue/40 inline-flex h-6.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-all outline-none hover:brightness-95 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
                        statusTone.badgeClass,
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn('size-1.5 shrink-0 rounded-full', statusTone.dotClass)}
                      />
                      <span>{versionStatusLabel(selectedVersion)}</span>
                      <ChevronDown className="size-3 shrink-0 opacity-70" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="bottom" align="start" className="min-w-[200px]">
                      {isDraftVersion ? (
                        <>
                          <DropdownMenuItem disabled className="opacity-100">
                            <span
                              aria-hidden="true"
                              className="size-2 shrink-0 rounded-full bg-amber-500"
                            />
                            <span className="flex-1 font-semibold">Bản nháp</span>
                            <Check className="text-accent size-3.5 shrink-0" aria-hidden="true" />
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isBusy || criteria.length === 0}
                            onClick={requestPublish}
                          >
                            <span
                              aria-hidden="true"
                              className="size-2 shrink-0 rounded-full bg-emerald-500"
                            />
                            <div className="min-w-0 flex-1">
                              <div>Đang hoạt động (Công bố)</div>
                              {criteria.length === 0 ? (
                                <div className="text-[10.5px] font-normal text-slate-400">
                                  Cần ít nhất 1 tiêu chí
                                </div>
                              ) : null}
                            </div>
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <>
                          <DropdownMenuItem
                            disabled={isBusy || isPublishedActive}
                            onClick={() => {
                              if (isPublishedStopped) {
                                setShowActivateVersionConfirm(true);
                              }
                            }}
                            className={isPublishedActive ? 'opacity-100' : undefined}
                          >
                            <span
                              aria-hidden="true"
                              className="size-2 shrink-0 rounded-full bg-emerald-500"
                            />
                            <span className={cn('flex-1', isPublishedActive && 'font-semibold')}>
                              Đang hoạt động
                            </span>
                            {isPublishedActive ? (
                              <Check className="text-accent size-3.5 shrink-0" aria-hidden="true" />
                            ) : null}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isBusy || isPublishedStopped}
                            onClick={() => {
                              if (isPublishedActive) {
                                setDeactivateConfirmIntent('deactivate');
                              }
                            }}
                            className={isPublishedStopped ? 'opacity-100' : undefined}
                          >
                            <span
                              aria-hidden="true"
                              className="size-2 shrink-0 rounded-full bg-slate-400"
                            />
                            <span className={cn('flex-1', isPublishedStopped && 'font-semibold')}>
                              Dừng hoạt động
                            </span>
                            {isPublishedStopped ? (
                              <Check className="text-accent size-3.5 shrink-0" aria-hidden="true" />
                            ) : null}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span
                    className={cn(
                      'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap',
                      statusTone.badgeClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-1.5 shrink-0 rounded-full', statusTone.dotClass)}
                    />
                    <span>{versionStatusLabel(selectedVersion)}</span>
                  </span>
                )
              ) : null}
            </div>
          )}
        </div>
      </div>

      {isEditing ? (
        <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            disabled={isSavingRuleSet}
            onClick={() => setIsEditing(false)}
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
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
            ) : null}
            <span>{isSavingRuleSet ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
          </Button>
        </div>
      ) : (
        <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          {!isSystemTemplate && selectedRuleSet ? (
            <SimpleTooltip content="Bật / tắt bảng nhận xét">
              <Button
                type="button"
                variant={isCommentsOpen ? 'drive-tonal' : 'drive-outline'}
                shape="pill"
                size="pill-sm"
                onClick={() => setIsCommentsOpen(!isCommentsOpen)}
                aria-label="Nhận xét"
                aria-pressed={isCommentsOpen}
                className="relative size-9 px-0 sm:w-auto sm:px-3.5"
              >
                <MessageSquare className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Nhận xét</span>
                {ruleSetComments.length > 0 ? (
                  <span
                    className={cn(
                      'absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full px-1 text-[10px] leading-5 font-bold tabular-nums sm:static',
                      isCommentsOpen
                        ? 'bg-accent text-white dark:bg-blue-400 dark:text-slate-950'
                        : 'bg-slate-200 text-slate-700 sm:bg-slate-100 dark:bg-neutral-700 dark:text-neutral-100 sm:dark:bg-neutral-800',
                    )}
                  >
                    {ruleSetComments.length}
                  </span>
                ) : null}
              </Button>
            </SimpleTooltip>
          ) : null}

          {!isSystemTemplate && selectedRuleSet && canShareRuleSet ? (
            <SimpleTooltip content="Chia sẻ bộ tiêu chí">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={() => setIsShareModalOpen(true)}
                aria-label="Chia sẻ"
                className="relative size-9 px-0 sm:w-auto sm:px-3.5"
              >
                <Share2 className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Chia sẻ</span>
                {sharingInfo?.pendingRequestsCount && sharingInfo.pendingRequestsCount > 0 ? (
                  <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] leading-5 font-bold text-white tabular-nums sm:static">
                    {sharingInfo.pendingRequestsCount}
                  </span>
                ) : null}
              </Button>
            </SimpleTooltip>
          ) : null}

          {!isSystemTemplate && selectedRuleSet && !canShareRuleSet && canRequestAccess ? (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => setIsRequestAccessOpen(true)}
              className="border-amber-300/90 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950/70"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              {canCommentRuleSet ? (
                <>
                  <span className="hidden sm:inline">Yêu cầu quyền chỉnh sửa</span>
                  <span className="sm:hidden">Xin quyền sửa</span>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Yêu cầu quyền truy cập</span>
                  <span className="sm:hidden">Xin quyền</span>
                </>
              )}
            </Button>
          ) : null}

          {!isSystemTemplate && isManageable && selectedVersion ? (
            <SimpleTooltip content={deleteActionLabel}>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                disabled={isBusy}
                onClick={requestDeleteSelectedVersion}
                aria-label={deleteActionLabel}
                className="size-9 border-rose-200/90 px-0 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 sm:w-auto sm:px-3.5 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Xóa</span>
              </Button>
            </SimpleTooltip>
          ) : null}
        </div>
      )}
    </header>
  );
}
