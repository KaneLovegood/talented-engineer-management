import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';

import type { FacultyDocument } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import {
  PublicationScope,
  type ScoringRuleSetDocument,
} from '../../scoring/schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../../scoring/schemas/scoring-set-version.schema';
import type { ManagedCycleType } from '../cycle-type';

/**
 * Rule sets a program may pick from for a given cycle type: published,
 * available, non-empty, matching the cycle type and inside the program's
 * publication scope. The same filter backs listing and validation.
 */
export class CycleCriteriaScope {
  constructor(
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
  ) {}

  /**
   * `SUPPLEMENTARY_RECRUITMENT` is admission-like (recruits new students, not a
   * roster review), so it reuses `ADMISSION` scoring criteria templates.
   */
  isAdmissionLikeType(type: string): boolean {
    return type === 'ADMISSION' || type === 'SUPPLEMENTARY_RECRUITMENT';
  }

  toCriteriaTemplateKind(type: string): ManagedCycleType {
    return this.isAdmissionLikeType(type) ? 'ADMISSION' : (type as ManagedCycleType);
  }

  async buildCriteriaScopeFilter(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
  ): Promise<Record<string, unknown>> {
    const faculty = await this.facultyModel
      .findOne({ code: program.facultyCode })
      .select({ code: 1, name: 1 })
      .lean()
      .exec();
    const departmentNames = [faculty?.name, program.facultyCode].filter((value): value is string =>
      Boolean(value),
    );
    return {
      deletedAt: null,
      isActive: { $ne: false },
      isSystemTemplate: { $ne: true },
      $or: [
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        { majorCode: program.majorCode, publicationScope: PublicationScope.SECTOR },
        {
          managingDepartment: { $in: departmentNames },
          publicationScope: PublicationScope.DEPARTMENT,
        },
      ],
    };
  }

  async findSelectableCriteriaVersions(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
    type: ManagedCycleType,
  ) {
    const ruleSets = await this.ruleSetModel
      .find({ ...(await this.buildCriteriaScopeFilter(program)), templateKind: type })
      .select({
        _id: 1,
        entryCohortCode: 1,
        majorCode: 1,
        managingDepartment: 1,
        name: 1,
        publicationScope: 1,
      })
      .sort({ name: 1 })
      .lean()
      .exec();
    if (!ruleSets.length) {
      return [];
    }
    const versions = await this.ruleSetVersionModel
      .find({
        editingForActiveCycles: { $ne: true },
        scoringRuleSetId: { $in: ruleSets.map((ruleSet) => ruleSet._id) },
      })
      .sort({ publishedAt: -1, versionNumber: -1 })
      .lean()
      .exec();
    if (!versions.length) {
      return [];
    }
    const ruleSetById = new Map(ruleSets.map((ruleSet) => [ruleSet._id, ruleSet]));
    return versions.flatMap((version) => {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      const criterionCount = Array.isArray(version.criteria) ? version.criteria.length : 0;
      if (!ruleSet || version.editingForActiveCycles === true) {
        return [];
      }
      const isPublished = version.status === 'PUBLISHED' && version.isActive !== false;
      const unselectableReason: 'DRAFT' | 'EMPTY' | null = !isPublished
        ? 'DRAFT'
        : criterionCount === 0
          ? 'EMPTY'
          : null;
      return [
        {
          criterionCount,
          entryCohortCode: ruleSet.entryCohortCode ?? null,
          id: version._id,
          majorCode: ruleSet.majorCode ?? null,
          managingDepartment: ruleSet.managingDepartment ?? null,
          name: ruleSet.name,
          publicationScope: ruleSet.publicationScope ?? null,
          scoringRuleSetId: ruleSet._id,
          selectable: unselectableReason === null,
          templateKind: type,
          unselectableReason,
          versionNumber: version.versionNumber,
        },
      ];
    });
  }

  async assertSelectableCriteria(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
    versionId: string,
    type: ManagedCycleType,
    session?: ClientSession,
  ): Promise<{
    ruleSet: ScoringRuleSetDocument | Record<string, any>;
    version: ScoringRuleSetVersionDocument | Record<string, any>;
  }> {
    const version = await this.ruleSetVersionModel
      .findById(versionId)
      .session(session ?? null)
      .lean()
      .exec();
    if (version?.editingForActiveCycles === true) {
      throw new ConflictException({
        code: 'SCORING_VERSION_EDITING_FOR_ACTIVE_CYCLES',
        message: 'Bộ tiêu chí đang tạm khóa để chỉnh sửa cho các đợt đang chạy.',
      });
    }
    if (!version || version.status !== 'PUBLISHED' || version.isActive === false) {
      throw new BadRequestException({
        code: 'CYCLE_CRITERIA_NOT_PUBLISHED',
        message: 'Phiên bản bộ tiêu chí phải ở trạng thái đã công bố và còn khả dụng.',
      });
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ ...(await this.buildCriteriaScopeFilter(program)), _id: version.scoringRuleSetId })
      .session(session ?? null)
      .lean()
      .exec();
    if (!ruleSet) {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_OUT_OF_SCOPE',
        message: 'Bộ tiêu chí không thuộc phạm vi áp dụng của chương trình này.',
      });
    }
    if (ruleSet.templateKind !== type) {
      throw new BadRequestException({
        code: 'CYCLE_CRITERIA_KIND_MISMATCH',
        message: ruleSet.templateKind
          ? 'Bộ tiêu chí không đúng loại đợt xét tuyển.'
          : 'Bộ tiêu chí chưa được phân loại. Vui lòng phân loại hoặc chọn bộ khác.',
        templateKind: ruleSet.templateKind ?? null,
      });
    }
    const criterionCount = Array.isArray(version.criteria) ? version.criteria.length : 0;
    if (criterionCount === 0) {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_EMPTY',
        message: 'Phiên bản bộ tiêu chí chưa có tiêu chí nào.',
      });
    }
    return { ruleSet, version };
  }
}
