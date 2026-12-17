'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  ruleSetUsageQueryOptions,
  versionUsageQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  ScoringDeleteBlockedState,
  VersionUsageDetailsResponse,
} from '@/features/scoring/types/scoring.types';

import {
  CycleUsageRow,
  DirectApplicationsRow,
  ExternalRuleUsageRow,
  type GroupedExternalUsage,
  UsageLoadingSkeleton,
} from './scoring-delete-blocked-sections';

export {
  buildBlockedStateFromErrorPayload,
  buildBlockedStateFromVersionUsage,
  buildUsageDetailsFromBlockedPayload,
} from './scoring-delete-blocked-sections';

function resolveModalTitle(
  blocked: ScoringDeleteBlockedState | null,
  isNoLongerInUse: boolean,
): string {
  const isVersion = blocked?.scope === 'version' && blocked.versionNumber !== undefined;
  if (isNoLongerInUse) {
    return isVersion
      ? `Phiên bản v${blocked.versionNumber} đã sẵn sàng để xóa`
      : 'Bộ tiêu chí đã sẵn sàng để xóa';
  }
  return isVersion
    ? `Không thể xóa phiên bản v${blocked.versionNumber}`
    : 'Không thể xóa bộ tiêu chí';
}

interface ScoringDeleteBlockedModalProps {
  blocked: ScoringDeleteBlockedState | null;
  onClose: () => void;
  onProceedDelete?: () => void;
}

export function ScoringDeleteBlockedModal({
  blocked,
  onClose,
  onProceedDelete,
}: ScoringDeleteBlockedModalProps) {
  const needsFetch = Boolean(blocked && !blocked.initialDetails);
  const isVersionScope = blocked?.scope === 'version' && Boolean(blocked.versionId);

  const versionQuery = useQuery(
    versionUsageQueryOptions(blocked?.versionId ?? '', needsFetch && isVersionScope),
  );
  const ruleSetQuery = useQuery(
    ruleSetUsageQueryOptions(blocked?.ruleSetId ?? '', needsFetch && !isVersionScope),
  );

  const activeQuery = isVersionScope ? versionQuery : ruleSetQuery;
  const details: VersionUsageDetailsResponse | null =
    blocked?.initialDetails ?? activeQuery.data ?? null;
  const isLoadingDetails = needsFetch && activeQuery.isPending;
  const fetchError = needsFetch ? activeQuery.error : null;

  const groupedExternal = useMemo<GroupedExternalUsage[]>(() => {
    const map = new Map<string, GroupedExternalUsage>();
    for (const ref of details?.externalReferences ?? []) {
      const key = `${ref.ruleSetId}:${ref.versionId}`;
      const existing = map.get(key);
      if (existing) {
        existing.criteria.push(ref);
      } else {
        map.set(key, {
          ruleSetId: ref.ruleSetId,
          ruleSetName: ref.ruleSetName,
          entryCohortCode: ref.entryCohortCode,
          versionId: ref.versionId,
          versionNumber: ref.versionNumber,
          criteria: [ref],
        });
      }
    }
    return [...map.values()];
  }, [details?.externalReferences]);

  const references = details?.references ?? [];
  const isNoLongerInUse = Boolean(details && !details.usage.isInUse);
  const directApplicationCount =
    details && references.length === 0
      ? details.usage.applicationCount
      : (details?.unlinkedApplicationCount ?? 0);

  const hasOnlyDraftCurrentCycles =
    Boolean(details) &&
    references.length > 0 &&
    references.every(
      (c) => c.cycleStatus === 'DRAFT' && c.linkType === 'CURRENT' && !c.isDeleted,
    ) &&
    (details?.usage.applicationCount ?? 0) === 0 &&
    (details?.usage.externalRuleSourceReferenceCount ?? 0) === 0;

  const hasRows = references.length > 0 || groupedExternal.length > 0 || directApplicationCount > 0;

  const modalTitle = resolveModalTitle(blocked, isNoLongerInUse);
  let descriptionNode: ReactNode = null;
  if (blocked) {
    descriptionNode = isNoLongerInUse ? (
      <>
        <strong className="font-semibold text-slate-900 dark:text-neutral-100">
          “{blocked.ruleSetName}”
        </strong>{' '}
        không còn liên kết với đợt xét tuyển hay dữ liệu nào. Bạn có thể tiến hành xóa vĩnh viễn.
      </>
    ) : (
      <>
        <strong className="font-semibold text-slate-900 dark:text-neutral-100">
          “{blocked.ruleSetName}”
        </strong>{' '}
        hiện đang được sử dụng tại:
      </>
    );
  }

  return (
    <ConfirmationModal
      isOpen={Boolean(blocked)}
      onClose={onClose}
      variant={isNoLongerInUse ? 'success' : 'warning'}
      maxWidth="md"
      closeOnBackdropClick
      title={modalTitle}
      showCancel={isNoLongerInUse && Boolean(onProceedDelete)}
      cancelText="Hủy"
      confirmText={isNoLongerInUse && onProceedDelete ? 'Tiếp tục xóa' : 'Đóng'}
      onConfirm={isNoLongerInUse && onProceedDelete ? onProceedDelete : onClose}
      description={descriptionNode}
    >
      {blocked && !isNoLongerInUse ? (
        <div className="space-y-3">
          {isLoadingDetails ? (
            <UsageLoadingSkeleton />
          ) : fetchError ? (
            <DismissibleNotice
              role="alert"
              className="flex flex-col gap-2 rounded-2xl bg-amber-50/80 p-3.5 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950/30 dark:text-amber-200"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>Không thể tải chi tiết nơi đang sử dụng.</span>
              </span>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="sm"
                onClick={() => void activeQuery.refetch()}
                className="shrink-0"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </DismissibleNotice>
          ) : (
            <>
              {hasRows ? (
                <ul className="bg-drive-card max-h-72 divide-y divide-slate-200/70 overflow-y-auto rounded-2xl dark:divide-neutral-800 dark:bg-neutral-800/60">
                  {references.map((cycle) => (
                    <CycleUsageRow
                      key={`${cycle.cycleId}-${cycle.linkType}`}
                      cycle={cycle}
                      scope={blocked.scope}
                      onNavigate={onClose}
                    />
                  ))}
                  {groupedExternal.map((ext) => (
                    <ExternalRuleUsageRow
                      key={`${ext.ruleSetId}:${ext.versionId}`}
                      ext={ext}
                      onNavigate={onClose}
                    />
                  ))}
                  {directApplicationCount > 0 ? (
                    <DirectApplicationsRow count={directApplicationCount} />
                  ) : null}
                </ul>
              ) : null}

              <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                {hasOnlyDraftCurrentCycles
                  ? 'Đổi bộ tiêu chí hoặc xóa đợt bản nháp ở trên nếu bạn muốn xóa vĩnh viễn.'
                  : 'Dùng thao tác “Dừng hoạt động” nếu không muốn tiếp tục gán cho các đợt mới.'}
              </p>
            </>
          )}
        </div>
      ) : null}
    </ConfirmationModal>
  );
}
