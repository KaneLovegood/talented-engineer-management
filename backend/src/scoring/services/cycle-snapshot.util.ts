import { ConflictException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';

import type { CycleScoringRuleSetSnapshot } from '../../achievements/schemas/program-cycle.schema';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import {
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';

function normalizeSnapshotValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeSnapshotValue(item));
  }
  if (typeof value === 'object') {
    const candidate = value as {
      _bsontype?: string;
      toObject?: () => unknown;
      toString?: () => string;
    };
    if (candidate._bsontype === 'Decimal128' && typeof candidate.toString === 'function') {
      const parsed = Number(candidate.toString());
      return Number.isNaN(parsed) ? candidate.toString() : parsed;
    }
    if (typeof candidate.toObject === 'function') {
      return normalizeSnapshotValue(candidate.toObject());
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = normalizeSnapshotValue(entry);
    }
    return out;
  }
  return value;
}

async function execQuery<T>(query: any): Promise<T | null> {
  if (!query) {
    return null;
  }
  if (typeof query.lean === 'function') {
    const leaned = query.lean();
    if (leaned && typeof leaned.exec === 'function') {
      return leaned.exec();
    }
    return leaned;
  }
  if (typeof query.exec === 'function') {
    return query.exec();
  }
  if (typeof query.select === 'function') {
    return execQuery(query.select({}));
  }
  return query;
}

function hasFormBlocks(candidate: unknown): candidate is { blocks: unknown[] } {
  return (
    Boolean(candidate) &&
    typeof candidate === 'object' &&
    Array.isArray((candidate as { blocks?: unknown }).blocks) &&
    (candidate as { blocks: unknown[] }).blocks.length > 0
  );
}

export function buildCycleScoringSnapshot(
  ruleSet:
    | Pick<ScoringRuleSetDocument, '_id' | 'name' | 'entryCohortCode' | 'applicationFormTemplate'>
    | Record<string, any>
    | null
    | undefined,
  version:
    | Pick<
        ScoringRuleSetVersionDocument,
        | '_id'
        | 'scoringRuleSetId'
        | 'versionNumber'
        | 'scoringPolicy'
        | 'criteria'
        | 'applicationFormTemplate'
      >
    | Record<string, any>,
  fallbackVersionId?: string,
): CycleScoringRuleSetSnapshot {
  const versionId = String(version?._id ?? fallbackVersionId ?? '');
  const versionObj = (
    typeof (version as any)?.toObject === 'function' ? (version as any).toObject() : version
  ) as Record<string, any>;
  const rawCriteria = getVersionCriteria({
    _id: versionId,
    criteria: Array.isArray(versionObj?.criteria) ? versionObj.criteria : [],
  });
  const criteria = rawCriteria.map(
    (criterion) => normalizeSnapshotValue(criterion) as Record<string, unknown>,
  );
  const templateCandidate = hasFormBlocks(versionObj?.applicationFormTemplate)
    ? versionObj.applicationFormTemplate
    : hasFormBlocks(ruleSet?.applicationFormTemplate)
      ? ruleSet?.applicationFormTemplate
      : null;

  return {
    versionId,
    versionNumber: Number(versionObj?.versionNumber ?? 1),
    scoringRuleSetId: String(ruleSet?._id ?? versionObj?.scoringRuleSetId ?? ''),
    ruleSetName: String(ruleSet?.name ?? ''),
    entryCohortCode: (ruleSet?.entryCohortCode as string | null | undefined) ?? null,
    scoringPolicy: versionObj?.scoringPolicy === 'LEGACY' ? 'LEGACY' : 'SUBMITTED_ONLY',
    criteria,
    applicationFormTemplate: templateCandidate
      ? (normalizeSnapshotValue(templateCandidate) as Record<string, unknown>)
      : null,
    capturedAt: new Date(),
  };
}

export interface ResolvedCycleScoringContext {
  applicationFormTemplate: Record<string, unknown> | null;
  criteria: any[];
  entryCohortCode: string | null;
  ruleSet: Record<string, any> | null;
  ruleSetId: string | null;
  ruleSetName: string | null;
  scoringPolicy: 'LEGACY' | 'SUBMITTED_ONLY';
  source: 'snapshot' | 'live';
  version: Record<string, any> | null;
  versionNumber: number | null;
}

export async function resolveCycleScoringContext(
  cycle:
    | {
        _id?: unknown;
        scoringRuleSetSnapshot?: CycleScoringRuleSetSnapshot | null;
        scoringRuleSetVersionId?: string | null;
      }
    | null
    | undefined,
  deps: {
    ruleSetModel?: Model<ScoringRuleSetDocument>;
    ruleSetVersionModel?: Model<ScoringRuleSetVersionDocument>;
  },
  options?: {
    includeRuleSet?: boolean;
    session?: ClientSession;
  },
): Promise<ResolvedCycleScoringContext> {
  const snapshot = cycle?.scoringRuleSetSnapshot;
  if (snapshot && Array.isArray(snapshot.criteria)) {
    return {
      applicationFormTemplate: snapshot.applicationFormTemplate ?? null,
      criteria: snapshot.criteria,
      entryCohortCode: snapshot.entryCohortCode ?? null,
      ruleSet: {
        _id: snapshot.scoringRuleSetId,
        applicationFormTemplate: snapshot.applicationFormTemplate ?? null,
        entryCohortCode: snapshot.entryCohortCode ?? null,
        name: snapshot.ruleSetName,
      },
      ruleSetId: snapshot.scoringRuleSetId ?? null,
      ruleSetName: snapshot.ruleSetName ?? null,
      scoringPolicy: snapshot.scoringPolicy ?? 'LEGACY',
      source: 'snapshot',
      version: {
        _id: snapshot.versionId,
        applicationFormTemplate: snapshot.applicationFormTemplate ?? null,
        criteria: snapshot.criteria,
        scoringPolicy: snapshot.scoringPolicy ?? 'LEGACY',
        scoringRuleSetId: snapshot.scoringRuleSetId,
        versionNumber: snapshot.versionNumber,
      },
      versionNumber: snapshot.versionNumber ?? null,
    };
  }

  const versionId = cycle?.scoringRuleSetVersionId;
  if (!versionId || typeof deps.ruleSetVersionModel?.findById !== 'function') {
    return {
      applicationFormTemplate: null,
      criteria: [],
      entryCohortCode: null,
      ruleSet: null,
      ruleSetId: null,
      ruleSetName: null,
      scoringPolicy: 'LEGACY',
      source: 'live',
      version: null,
      versionNumber: null,
    };
  }

  const versionQuery = deps.ruleSetVersionModel.findById(versionId);
  if (options?.session && typeof (versionQuery as any).session === 'function') {
    (versionQuery as any).session(options.session);
  }
  const version = (await execQuery<Record<string, any>>(versionQuery)) as Record<
    string,
    any
  > | null;

  let ruleSet: Record<string, any> | null = null;
  if (
    version?.scoringRuleSetId &&
    options?.includeRuleSet !== false &&
    typeof deps.ruleSetModel?.findById === 'function'
  ) {
    const ruleSetQuery = deps.ruleSetModel.findById(version.scoringRuleSetId);
    if (options?.session && typeof (ruleSetQuery as any).session === 'function') {
      (ruleSetQuery as any).session(options.session);
    }
    ruleSet = (await execQuery<Record<string, any>>(ruleSetQuery)) as Record<string, any> | null;
  }

  const criteria = getVersionCriteria(version as any);
  const applicationFormTemplate = hasFormBlocks(version?.applicationFormTemplate)
    ? version!.applicationFormTemplate
    : hasFormBlocks(ruleSet?.applicationFormTemplate)
      ? ruleSet!.applicationFormTemplate
      : null;

  return {
    applicationFormTemplate,
    criteria,
    entryCohortCode: (ruleSet?.entryCohortCode as string | null | undefined) ?? null,
    ruleSet,
    ruleSetId: version?.scoringRuleSetId ?? null,
    ruleSetName: (ruleSet?.name as string | null | undefined) ?? null,
    scoringPolicy: (version?.scoringPolicy as 'LEGACY' | 'SUBMITTED_ONLY' | undefined) ?? 'LEGACY',
    source: 'live',
    version,
    versionNumber: version?.versionNumber ?? null,
  };
}

export async function backfillEndedCyclesSnapshotForVersions(
  versionIds: string[],
  deps: {
    cycleModel?: Model<any>;
    ruleSetModel?: Model<any>;
    ruleSetVersionModel?: Model<any>;
  },
  session?: ClientSession,
): Promise<number> {
  if (
    !versionIds.length ||
    typeof deps.cycleModel?.find !== 'function' ||
    typeof deps.ruleSetVersionModel?.find !== 'function'
  ) {
    return 0;
  }

  const endedCyclesQuery = deps.cycleModel.find({
    scoringRuleSetVersionId: { $in: versionIds },
    status: 'ENDED',
    $or: [{ scoringRuleSetSnapshot: null }, { scoringRuleSetSnapshot: { $exists: false } }],
  });
  if (session && typeof (endedCyclesQuery as any).session === 'function') {
    (endedCyclesQuery as any).session(session);
  }
  const endedCycles = (
    typeof (endedCyclesQuery as any).lean === 'function'
      ? await (endedCyclesQuery as any).lean().exec()
      : await endedCyclesQuery.exec()
  ) as Array<Record<string, any>>;

  if (!endedCycles.length) {
    return 0;
  }

  const targetVersionIds = [...new Set(endedCycles.map((c) => String(c.scoringRuleSetVersionId)))];
  const versionsQuery = deps.ruleSetVersionModel.find({ _id: { $in: targetVersionIds } });
  if (session && typeof (versionsQuery as any).session === 'function') {
    (versionsQuery as any).session(session);
  }
  const versions = (
    typeof (versionsQuery as any).lean === 'function'
      ? await (versionsQuery as any).lean().exec()
      : await versionsQuery.exec()
  ) as Array<Record<string, any>>;
  const versionById = new Map(versions.map((v) => [String(v._id), v]));

  const ruleSetIds = [
    ...new Set(versions.map((v) => String(v.scoringRuleSetId ?? '')).filter(Boolean)),
  ];
  const ruleSets =
    ruleSetIds.length && typeof deps.ruleSetModel?.find === 'function'
      ? await (() => {
          const q = deps.ruleSetModel!.find({ _id: { $in: ruleSetIds } });
          if (session && typeof (q as any).session === 'function') {
            (q as any).session(session);
          }
          return typeof (q as any).lean === 'function' ? (q as any).lean().exec() : q.exec();
        })()
      : [];
  const ruleSetById = new Map(
    (ruleSets as Array<Record<string, any>>).map((rs) => [String(rs._id), rs]),
  );

  let updatedCount = 0;
  for (const cycle of endedCycles) {
    const version = versionById.get(String(cycle.scoringRuleSetVersionId));
    if (!version) {
      continue;
    }
    const ruleSet = ruleSetById.get(String(version.scoringRuleSetId)) ?? null;
    const snapshot = buildCycleScoringSnapshot(
      ruleSet,
      version,
      String(cycle.scoringRuleSetVersionId),
    );
    const setFields: Record<string, unknown> = { scoringRuleSetSnapshot: snapshot };
    if (!hasFormBlocks(cycle.applicationFormTemplate) && snapshot.applicationFormTemplate) {
      setFields.applicationFormTemplate = snapshot.applicationFormTemplate;
    }
    await deps.cycleModel.updateOne(
      { _id: cycle._id },
      { $set: setFields },
      session ? { session } : {},
    );
    updatedCount += 1;
  }
  return updatedCount;
}

export async function ensureCycleSnapshotForOpen(
  cycle: {
    scoringRuleSetSnapshot?: CycleScoringRuleSetSnapshot | null;
    scoringRuleSetVersionId?: string | null;
  },
  deps: {
    ruleSetModel?: Model<any>;
    ruleSetVersionModel?: Model<any>;
  },
  session?: ClientSession,
): Promise<CycleScoringRuleSetSnapshot | null> {
  if (cycle.scoringRuleSetSnapshot) {
    return cycle.scoringRuleSetSnapshot;
  }
  const versionId = cycle.scoringRuleSetVersionId;
  if (!versionId || typeof deps.ruleSetVersionModel?.findById !== 'function') {
    return null;
  }
  const versionQuery = deps.ruleSetVersionModel.findById(versionId);
  if (session && typeof (versionQuery as any).session === 'function') {
    (versionQuery as any).session(session);
  }
  const version = (
    typeof (versionQuery as any).lean === 'function'
      ? await (versionQuery as any).lean().exec()
      : await versionQuery.exec()
  ) as Record<string, any> | null;
  if (!version) {
    return null;
  }
  if (version.editingForActiveCycles === true) {
    throw new ConflictException({
      code: 'SCORING_VERSION_EDITING_FOR_ACTIVE_CYCLES',
      message: 'Bộ tiêu chí đang tạm khóa để chỉnh sửa cho các đợt đang chạy.',
    });
  }
  let ruleSet: Record<string, any> | null = null;
  if (version.scoringRuleSetId && typeof deps.ruleSetModel?.findById === 'function') {
    const ruleSetQuery = deps.ruleSetModel.findById(version.scoringRuleSetId);
    if (session && typeof (ruleSetQuery as any).session === 'function') {
      (ruleSetQuery as any).session(session);
    }
    ruleSet = (
      typeof (ruleSetQuery as any).lean === 'function'
        ? await (ruleSetQuery as any).lean().exec()
        : await ruleSetQuery.exec()
    ) as Record<string, any> | null;
  }
  return buildCycleScoringSnapshot(ruleSet, version, versionId);
}
