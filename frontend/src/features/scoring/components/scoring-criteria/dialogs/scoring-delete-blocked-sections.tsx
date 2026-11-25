'use client';

import { ArrowUpRight, FileText, GitBranch } from 'lucide-react';
import Link from 'next/link';

import type {
  DeleteBlockedResponsePayload,
  RuleSetVersion,
  ScoringDeleteBlockedState,
  ScoringRuleSet,
  VersionCycleReference,
  VersionExternalCriterionReference,
  VersionUsageDetailsResponse,
} from '@/features/scoring/types/scoring.types';

const CYCLE_STATUS_META: Record<string, { label: string; dotClass: string; textClass: string }> = {
  IN_PROGRESS: {
    label: 'Đang diễn ra',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  DRAFT: {
    label: 'Bản nháp',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  ENDED: {
    label: 'Đã kết thúc',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-500 dark:text-neutral-400',
  },
};

export interface GroupedExternalUsage {
  ruleSetId: string;
  ruleSetName: string;
  entryCohortCode: string | null;
  versionId: string;
  versionNumber: number;
  criteria: VersionExternalCriterionReference[];
}

export function buildUsageDetailsFromBlockedPayload(
  payload: DeleteBlockedResponsePayload,
  target: { ruleSetId: string; versionId?: string },
): VersionUsageDetailsResponse | null {
  const hasDetails =
    Array.isArray(payload.references) ||
    Array.isArray(payload.externalReferences) ||
    typeof payload.unlinkedApplicationCount === 'number';
  if (!hasDetails) {
    return null;
  }
  const references = payload.references ?? [];
  const externalReferences = payload.externalReferences ?? [];
  const evaluationCycleCount =
    payload.blockers?.evaluationCycleCount ??
    payload.blockers?.programCycleCount ??
    references.length;
  const applicationCount = payload.blockers?.applicationCount ?? 0;
  const externalRuleSourceReferenceCount =
    payload.blockers?.externalRuleSourceReferenceCount ?? externalReferences.length;

  return {
    ruleSetId: target.ruleSetId,
    ...(target.versionId ? { versionId: target.versionId } : {}),
    references,
    externalReferences,
    unlinkedApplicationCount: payload.unlinkedApplicationCount ?? 0,
    usage: {
      evaluationCycleCount,
      applicationCount,
      externalRuleSourceReferenceCount,
      isInUse:
        evaluationCycleCount > 0 || applicationCount > 0 || externalRuleSourceReferenceCount > 0,
    },
  };
}

export function buildBlockedStateFromVersionUsage(
  ruleSet: Pick<ScoringRuleSet, 'id' | 'name' | 'entryCohortCode'>,
  version: Pick<RuleSetVersion, 'id' | 'versionNumber' | 'usage'>,
  scope: 'version' | 'ruleSet' = 'version',
): ScoringDeleteBlockedState {
  const usage = version.usage;
  return {
    scope,
    ruleSetId: ruleSet.id,
    ruleSetName: ruleSet.name,
    entryCohortCode: ruleSet.entryCohortCode,
    ...(scope === 'version' ? { versionId: version.id, versionNumber: version.versionNumber } : {}),
    fallbackBlockers: usage
      ? {
          evaluationCycleCount: usage.evaluationCycleCount,
          programCycleCount: usage.evaluationCycleCount,
          applicationCount: usage.applicationCount,
          externalRuleSourceReferenceCount: usage.externalRuleSourceReferenceCount,
        }
      : null,
  };
}

export function buildBlockedStateFromErrorPayload(
  payload: DeleteBlockedResponsePayload,
  target: {
    scope: 'version' | 'ruleSet';
    ruleSetId: string;
    ruleSetName: string;
    entryCohortCode?: string | null;
    versionId?: string;
    versionNumber?: number;
  },
): ScoringDeleteBlockedState {
  return {
    ...target,
    initialDetails: buildUsageDetailsFromBlockedPayload(payload, {
      ruleSetId: target.ruleSetId,
      versionId: target.versionId,
    }),
    fallbackBlockers: payload.blockers ?? {
      evaluationCycleCount: 0,
      applicationCount: 0,
      externalRuleSourceReferenceCount: 0,
    },
  };
}

export function UsageLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải thông tin nơi sử dụng"
      className="bg-drive-card space-y-2 rounded-2xl p-3.5 dark:bg-neutral-800/60"
    >
      <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200/80 dark:bg-neutral-700" />
      <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200/60 dark:bg-neutral-700/70" />
    </div>
  );
}

export function CycleUsageRow({
  cycle,
  scope,
  onNavigate,
}: {
  cycle: VersionCycleReference;
  scope: 'version' | 'ruleSet';
  onNavigate: () => void;
}) {
  const statusMeta = CYCLE_STATUS_META[cycle.cycleStatus] ?? {
    label: cycle.cycleStatus,
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-500 dark:text-neutral-400',
  };

  const detailParts: string[] = [cycle.programName];
  if (cycle.academicYear) {
    detailParts.push(cycle.academicYear);
  }
  if (scope === 'ruleSet' && cycle.versionNumber !== undefined) {
    detailParts.push(`v${cycle.versionNumber}`);
  }
  if (cycle.applicationCount > 0) {
    detailParts.push(`${cycle.applicationCount} hồ sơ`);
  }
  if (cycle.linkType === 'HISTORY') {
    detailParts.push('Lịch sử thay thế');
  }
  if (cycle.isDeleted) {
    detailParts.push('Đã xóa (lưu lịch sử)');
  }

  const content = (
    <>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="group-hover:text-drive-blue truncate text-sm font-semibold text-slate-900 transition-colors dark:text-neutral-100">
          {cycle.cycleName}
        </p>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-neutral-400">
          <span className={`inline-flex items-center gap-1.5 font-medium ${statusMeta.textClass}`}>
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${statusMeta.dotClass}`}
            />
            {statusMeta.label}
          </span>
          {detailParts.map((part, idx) => (
            <span key={`${idx}-${part}`} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="text-slate-300 dark:text-neutral-600">
                ·
              </span>
              <span>{part}</span>
            </span>
          ))}
        </div>
      </div>
      {cycle.isDeleted ? null : (
        <ArrowUpRight
          aria-hidden="true"
          className="group-hover:text-drive-blue mt-0.5 size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-neutral-500"
        />
      )}
    </>
  );

  if (cycle.isDeleted) {
    return (
      <li
        title="Đợt đã kết thúc được ẩn khỏi danh sách để bảo toàn dữ liệu lịch sử."
        className="flex items-start justify-between gap-3 px-4 py-3"
      >
        {content}
      </li>
    );
  }

  return (
    <li>
      <Link
        href={`/dashboard/admission-cycles/${cycle.cycleId}`}
        onClick={onNavigate}
        className="group hover:bg-surface-3/70 active:bg-surface-3 focus-visible:outline-drive-blue flex items-start justify-between gap-3 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/80"
      >
        {content}
      </Link>
    </li>
  );
}

export function ExternalRuleUsageRow({
  ext,
  onNavigate,
}: {
  ext: GroupedExternalUsage;
  onNavigate: () => void;
}) {
  const criteriaText = ext.criteria
    .map((c) => `${c.criterionName} (${c.criterionCode})`)
    .join(', ');
  return (
    <li>
      <Link
        href={`/dashboard/scoring?ruleSetId=${ext.ruleSetId}&versionId=${ext.versionId}`}
        onClick={onNavigate}
        className="group hover:bg-surface-3/70 active:bg-surface-3 focus-visible:outline-drive-blue flex items-start justify-between gap-3 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/80"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <p className="group-hover:text-drive-blue truncate text-sm font-semibold text-slate-900 transition-colors dark:text-neutral-100">
            {ext.ruleSetName}{' '}
            <span className="font-mono text-xs font-medium text-slate-500 dark:text-neutral-400">
              (v{ext.versionNumber})
            </span>
          </p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
            <GitBranch className="size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span className="truncate">Kế thừa quy tắc: {criteriaText}</span>
          </p>
        </div>
        <ArrowUpRight
          aria-hidden="true"
          className="group-hover:text-drive-blue mt-0.5 size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-neutral-500"
        />
      </Link>
    </li>
  );
}

export function DirectApplicationsRow({ count }: { count: number }) {
  return (
    <li className="flex items-start gap-2.5 px-4 py-3">
      <FileText className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0 text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
        <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
          {count} hồ sơ sinh viên liên kết trực tiếp
        </p>
        <p>Đang lưu tham chiếu phiên bản tiêu chí này để bảo toàn kết quả chấm điểm.</p>
      </div>
    </li>
  );
}
