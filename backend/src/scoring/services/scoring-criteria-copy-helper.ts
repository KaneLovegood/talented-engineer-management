import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { CopyCriteriaOptions } from '../dto/copy-criteria.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import {
  type EmbeddedEvaluationCriterion,
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
  type VersionCriterionRecord,
} from '../schemas/scoring-set-version.schema';
import type { EvaluationCriterionResponse } from '../scoring.types';
import { backfillEndedCyclesSnapshotForVersions } from './cycle-snapshot.util';
import type { ScoringAudit } from './scoring-audit';
import type { ScoringLibraryReusable } from './scoring-library-reusable';
import type { ScoringReusableScope } from './scoring-reusable-scope';
import type { ScoringVersions } from './scoring-versions';

export async function applyCopiedFormTemplate(params: {
  audit: ScoringAudit;
  formTemplate: Record<string, unknown>;
  ruleSetModel: Model<ScoringRuleSetDocument>;
  session: ClientSession;
  sourceVersionId?: string;
  targetVersion: ScoringRuleSetVersionDocument;
  user: AuthUser;
  versionModel: Model<ScoringRuleSetVersionDocument>;
}): Promise<void> {
  const {
    audit,
    formTemplate,
    ruleSetModel,
    session,
    sourceVersionId,
    targetVersion,
    user,
    versionModel,
  } = params;
  if (typeof versionModel.updateOne === 'function') {
    await versionModel.updateOne(
      { _id: targetVersion._id },
      { $set: { applicationFormTemplate: formTemplate } },
      { session },
    );
  }
  if (!targetVersion.versionNumber || targetVersion.versionNumber === 1) {
    await ruleSetModel.updateOne(
      { _id: targetVersion.scoringRuleSetId },
      { $set: { applicationFormTemplate: formTemplate } },
      { session },
    );
  }
  await audit.createAudit(
    user,
    'UPDATE',
    'ScoringRuleSet',
    targetVersion.scoringRuleSetId,
    { updatedFields: { applicationFormTemplate: true }, sourceVersionId },
    session,
  );
}

export interface ResolvedCopyCriteriaBundle {
  formTemplate: Record<string, unknown> | null;
  sourceCriteria: VersionCriterionRecord[];
}

/** Tải danh sách tiêu chí nguồn và (nếu có) mẫu đơn gắn với phiên bản nguồn. */
export async function resolveCopyCriteriaBundle(
  versionModel: Model<ScoringRuleSetVersionDocument>,
  reusableScope: ScoringReusableScope,
  user: AuthUser,
  criterionIds: string[],
  options: CopyCriteriaOptions,
): Promise<ResolvedCopyCriteriaBundle> {
  let formTemplate: Record<string, unknown> | null = null;
  let sourceCriteria: VersionCriterionRecord[];

  if (options.copyFormTemplate) {
    if (!options.sourceVersionId) {
      throw new BadRequestException('Cần chọn phiên bản nguồn để sao chép cả mẫu đơn.');
    }
    const sourceVersion = await reusableScope.requireReusableSourceVersion(
      user,
      options.sourceVersionId,
    );
    const source = await reusableScope.requireReusableSource(user, sourceVersion.scoringRuleSetId);
    const sourceVersionDoc = await versionModel
      .findById(options.sourceVersionId)
      .select({ _id: 1, applicationFormTemplate: 1, criteria: 1 })
      .lean()
      .exec();
    const rawForm =
      sourceVersionDoc?.applicationFormTemplate ??
      sourceVersion.applicationFormTemplate ??
      source.applicationFormTemplate;
    if (!rawForm) {
      throw new BadRequestException(
        'Bộ tiêu chí nguồn chưa có mẫu đơn đã lưu. Hãy bỏ chọn sao chép mẫu đơn và tự thiết kế.',
      );
    }
    formTemplate = structuredClone(rawForm) as Record<string, unknown>;
    sourceCriteria = getVersionCriteria(sourceVersionDoc);
  } else if (!criterionIds.length) {
    throw new BadRequestException('Cần chọn ít nhất một tiêu chí để sao chép.');
  } else {
    const sourceVersions = await versionModel
      .find({ 'criteria._id': { $in: criterionIds } })
      .select({ _id: 1, criteria: 1 })
      .lean()
      .exec();
    const requestedIdSet = new Set(criterionIds);
    sourceCriteria = sourceVersions
      .flatMap((version) => getVersionCriteria(version))
      .filter((criterion) => requestedIdSet.has(criterion._id));
  }

  if (
    !sourceCriteria.length ||
    (!options.copyFormTemplate && sourceCriteria.length !== criterionIds.length)
  ) {
    throw new NotFoundException('Một hoặc nhiều tiêu chí nguồn không còn tồn tại.');
  }
  if (!options.copyFormTemplate) {
    for (const versionId of new Set(sourceCriteria.map((item) => item.scoringRuleSetVersionId))) {
      await reusableScope.requireReusableSourceVersion(user, versionId);
    }
  }

  return { formTemplate, sourceCriteria };
}

type CopyCandidate = Pick<EmbeddedEvaluationCriterion, 'code' | 'criterionTypeCode' | 'name'>;

function throwIfDuplicateCriteria(duplicates: CopyCandidate[], entityLabel: string): void {
  if (!duplicates.length) {
    return;
  }
  const names = duplicates
    .map((criterion) => criterion.name?.trim())
    .filter(Boolean)
    .join(', ');
  throw new ConflictException(
    `Một hoặc nhiều ${entityLabel} đã tồn tại trong bộ tiêu chí đích${names ? `: ${names}` : ''}.`,
  );
}

/** Kiểm tra trùng mã tiêu chí hoặc trùng loại tiêu chí trước khi copy sang phiên bản đích. */
export function assertCopyCriteriaNoDuplicates(
  targetCriteriaList: EmbeddedEvaluationCriterion[],
  sourceCriteria: CopyCandidate[],
): void {
  const targetCodeSet = new Set(targetCriteriaList.map((item) => item.code));
  throwIfDuplicateCriteria(
    sourceCriteria.filter((criterion) => targetCodeSet.has(criterion.code)),
    'tiêu chí',
  );

  const sourceTypeCodes = sourceCriteria
    .map((criterion) => criterion.criterionTypeCode)
    .filter((code): code is string => Boolean(code));
  if (new Set(sourceTypeCodes).size !== sourceTypeCodes.length) {
    throw new ConflictException('Danh sách sao chép có loại tiêu chí bị trùng.');
  }

  const targetTypeCodeSet = new Set(
    targetCriteriaList
      .map((item) => item.criterionTypeCode)
      .filter((code): code is string => Boolean(code)),
  );
  throwIfDuplicateCriteria(
    sourceCriteria.filter(
      (criterion) =>
        criterion.criterionTypeCode && targetTypeCodeSet.has(criterion.criterionTypeCode),
    ),
    'loại tiêu chí',
  );
}

export async function resolveCriteriaToCopy(
  versionModel: Model<ScoringRuleSetVersionDocument>,
  targetVersion: ScoringRuleSetVersionDocument,
  sourceCriteria: VersionCriterionRecord[],
  canReuseDraftCriteria: boolean,
  session: ClientSession,
): Promise<VersionCriterionRecord[]> {
  if (!canReuseDraftCriteria || targetVersion.status !== 'DRAFT') {
    assertCopyCriteriaNoDuplicates(targetVersion.criteria ?? [], sourceCriteria);
    return sourceCriteria;
  }

  const current = await versionModel
    .findById(targetVersion._id)
    .select({ status: 1, criteria: 1 })
    .session(session)
    .lean()
    .exec();
  if (current?.status !== 'DRAFT') {
    throw new ConflictException('Phiên bản đích đã thay đổi. Vui lòng tải lại và thử lại.');
  }

  const targetCriteria = current.criteria ?? [];
  const targetCodes = new Set(targetCriteria.map((criterion) => criterion.code.toUpperCase()));
  const sourceCodes = new Set(sourceCriteria.map((criterion) => criterion.code.toUpperCase()));
  if (
    targetCodes.size === targetCriteria.length &&
    sourceCodes.size === sourceCriteria.length &&
    targetCodes.size === sourceCodes.size &&
    [...sourceCodes].every((code) => targetCodes.has(code))
  ) {
    return [];
  }

  assertCopyCriteriaNoDuplicates(targetCriteria, sourceCriteria);
  return sourceCriteria;
}

export async function copyCriteriaFromLibraryHelper(params: {
  audit: ScoringAudit;
  connection: Connection;
  criterionIds: string[];
  evaluationCycleModel?: Model<EvaluationCycleDocument>;
  libraryReusable: ScoringLibraryReusable;
  options: CopyCriteriaOptions;
  ruleSetModel: Model<ScoringRuleSetDocument>;
  targetVersion: ScoringRuleSetVersionDocument;
  user: AuthUser;
  versionModel: Model<ScoringRuleSetVersionDocument>;
  versions: ScoringVersions;
}): Promise<EvaluationCriterionResponse[]> {
  const {
    audit,
    connection,
    criterionIds,
    evaluationCycleModel,
    libraryReusable,
    options,
    ruleSetModel,
    targetVersion,
    user,
    versionModel,
    versions,
  } = params;
  const copiedCriterionIds: string[] = [];
  const session = await connection.startSession();
  try {
    await session.withTransaction(async () => {
      if (targetVersion.status === 'PUBLISHED' && !targetVersion.editingForActiveCycles) {
        await backfillEndedCyclesSnapshotForVersions(
          [targetVersion._id],
          { cycleModel: evaluationCycleModel, ruleSetModel, ruleSetVersionModel: versionModel },
          session,
        );
      }
      const bundle = await libraryReusable.prepareCopyBundle(user, criterionIds, options, session);
      if (!bundle) {
        throw new BadRequestException('Không tìm thấy nguồn sao chép trong thư viện mẫu.');
      }
      assertCopyCriteriaNoDuplicates(targetVersion.criteria ?? [], bundle.builtCriteria);
      await versionModel.updateOne(
        { _id: targetVersion._id },
        { $push: { criteria: { $each: bundle.builtCriteria } } },
        { session },
      );
      copiedCriterionIds.push(...bundle.builtCriteria.map((item) => item._id));
      if (bundle.formTemplate) {
        await applyCopiedFormTemplate({
          audit,
          formTemplate: bundle.formTemplate,
          ruleSetModel,
          session,
          sourceVersionId: options.sourceVersionId,
          targetVersion,
          user,
          versionModel,
        });
      }
      await versions.touchVersion(targetVersion._id, session);
      await audit.createAudit(
        user,
        'COPY',
        'ScoringRuleSetVersion',
        targetVersion._id,
        {
          sourceCriterionIds: bundle.sourceCriterionIds,
          copiedCriterionIds,
          copyFormTemplate: options.copyFormTemplate ?? false,
        },
        session,
      );
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ConflictException('Một hoặc nhiều tiêu chí đã tồn tại trong bộ tiêu chí đích.');
    }
    throw error;
  } finally {
    await session.endSession();
  }
  return (await versions.listCriteria(user, targetVersion._id)).filter((c) =>
    copiedCriterionIds.includes(c.id),
  );
}
