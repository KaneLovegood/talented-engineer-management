import type { Connection, Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { ProgramsService } from '../../programs/programs.service';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { EvaluationCriterionDocument } from '../../scoring/schemas/scoring-criteria.schema';
import type { ScoringRuleSetDocument } from '../../scoring/schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../../scoring/schemas/scoring-set-version.schema';
import type { CycleCreationOptionsQueryDto } from '../dto/cycle-creation-options-query.dto';
import type { ListCyclesQueryDto } from '../dto/list-cycles-query.dto';
import type { CycleAccess } from './cycle-access';
import type { CycleCriteriaScope } from './cycle-criteria-scope';
import { mapCycle } from './cycle-mapper';

/** Truy vấn đọc đợt xét tuyển, tách từ program-cycles.service.ts (không đổi logic). */
export class CycleQueries {
  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly programsService: ProgramsService,
    private readonly criteriaScope: CycleCriteriaScope,
    private readonly access: CycleAccess,
  ) {}

  async getCreationOptions(user: AuthUser, query: CycleCreationOptionsQueryDto = {}) {
    const type = query.type ?? 'ADMISSION';
    const scopeFilter = this.programsService.buildScopeFilter(user);
    const programs = await this.programModel
      .find(query.programId ? { ...scopeFilter, _id: query.programId } : scopeFilter)
      .sort({ name: 1 })
      .lean()
      .exec();
    if (!programs.length) {
      return [];
    }

    const currentYear = new Date().getFullYear();
    const academicYear = query.academicYear ?? `${currentYear}-${currentYear + 1}`;
    const programIds = programs.map((program) => program._id);
    const cycles = await this.cycleModel
      .find({ academicYear, deletedAt: null, programId: { $in: programIds }, type })
      .select({ programId: 1, roundNumber: 1 })
      .lean()
      .exec();
    const highestRoundByProgramId = new Map<string, number>();
    for (const cycle of cycles) {
      highestRoundByProgramId.set(
        cycle.programId,
        Math.max(highestRoundByProgramId.get(cycle.programId) ?? 0, cycle.roundNumber ?? 1),
      );
    }

    const classCapacities = await this.connection
      .collection('program_classes')
      .aggregate([
        { $match: { programId: { $in: programIds } } },
        { $group: { _id: '$programId', capacities: { $push: { $ifNull: ['$capacity', null] } } } },
      ])
      .toArray();
    const classCapacitiesByProgramId = new Map(
      classCapacities.map((item) => [item._id.toString(), item.capacities as Array<number | null>]),
    );

    return Promise.all(
      programs.map(async (program) => {
        const targetStudentCount = (
          classCapacitiesByProgramId.get(program._id.toString()) ?? []
        ).reduce<number>((total, capacity) => total + (capacity ?? 0), 0);

        return {
          entryCohortCode: program.entryCohortCode,
          facultyCode: program.facultyCode,
          majorCode: program.majorCode,
          id: program._id,
          name: program.name,
          nextRoundNumber: (highestRoundByProgramId.get(program._id) ?? 0) + 1,
          talentedEngineerYear:
            typeof program.talentedEngineerYear === 'number' &&
            Number.isInteger(program.talentedEngineerYear) &&
            program.talentedEngineerYear >= 1
              ? program.talentedEngineerYear
              : 1,
          targetStudentCount,
          scoringRuleSetVersions: await this.criteriaScope.findSelectableCriteriaVersions(
            program,
            this.criteriaScope.toCriteriaTemplateKind(type),
          ),
        };
      }),
    );
  }

  async listCycles(user: AuthUser, query: ListCyclesQueryDto) {
    const filter: Record<string, unknown> = { deletedAt: null };
    const hasBroadCycleAccess =
      this.access.canManageCycles(user) ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
    if (hasBroadCycleAccess) {
      const programs = await this.programModel
        .find(this.programsService.buildScopeFilter(user))
        .select({ _id: 1, entryCohortCode: 1 })
        .lean()
        .exec();
      let allowedProgramIds = programs.map((program) => program._id);
      if (query.programId) {
        if (!allowedProgramIds.includes(query.programId)) {
          return query.page
            ? {
                items: [],
                pagination: {
                  hasNextPage: false,
                  hasPreviousPage: false,
                  limit: query.limit ?? 20,
                  page: 1,
                  total: 0,
                  totalPages: 1,
                },
              }
            : [];
        }
        allowedProgramIds = [query.programId];
      }
      // Canonical `entryCohortCode`; legacy `cohort` kept as alias.
      const cohortFilter = query.entryCohortCode ?? query.cohort;
      if (cohortFilter && cohortFilter !== 'ALL') {
        const normalizedCohort = cohortFilter.trim().toUpperCase();
        const cohortProgramIds = new Set(
          programs
            .filter((program) => (program.entryCohortCode ?? '').toUpperCase() === normalizedCohort)
            .map((program) => program._id),
        );
        allowedProgramIds = allowedProgramIds.filter((id) => cohortProgramIds.has(id));
      }
      filter.programId = { $in: allowedProgramIds };
      // Canonical `academicYear` filter (e.g. `2024-2025`) on program_cycles.
      if (query.academicYear?.trim()) {
        filter.academicYear = query.academicYear.trim();
      }
      if (query.status) {
        filter.status = query.status;
      }
      if (query.type) {
        filter.type = query.type;
      }
    } else {
      filter.status = 'IN_PROGRESS';
      if (query.academicYear?.trim()) {
        filter.academicYear = query.academicYear.trim();
      }
      if (query.type) {
        filter.type = query.type;
      }
      if (
        user.roleCodes.some(
          (role) =>
            role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
        )
      ) {
        const programs = await this.programModel
          .find({ facultyCode: { $in: user.facultyCodes } })
          .select({ _id: 1 })
          .lean()
          .exec();
        filter.programId = { $in: programs.map((program) => program._id) };
      }
    }

    if (query.intakePaused !== undefined) {
      filter.intakePaused = query.intakePaused ? true : { $ne: true };
    }

    if (query.q?.trim()) {
      const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
      const matchedPrograms = await this.programModel
        .find({ $or: [{ name: searchRegex }, { code: searchRegex }] })
        .select({ _id: 1 })
        .lean()
        .exec();
      const matchedProgramIds = matchedPrograms.map((p) => p._id);

      const orClauses: Array<Record<string, unknown>> = [
        { name: searchRegex },
        { academicYear: searchRegex },
      ];
      if (matchedProgramIds.length > 0) {
        orClauses.push({ programId: { $in: matchedProgramIds } });
      }
      filter.$and = [{ $or: orClauses }, ...(filter.$or ? [{ $or: filter.$or }] : [])];
      delete filter.$or;
    }

    if (query.page) {
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
      const skip = (page - 1) * limit;

      const [total, cycles] = await Promise.all([
        this.cycleModel.countDocuments(filter).exec(),
        this.cycleModel
          .find(filter)
          .sort({ applicationStartAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
      ]);

      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items: cycles.map((cycle) => mapCycle(cycle)),
        pagination: {
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
          limit,
          page,
          total,
          totalPages,
        },
      };
    }

    const cycles = await this.cycleModel
      .find(filter)
      .sort({ applicationStartAt: -1 })
      .lean()
      .exec();
    return cycles.map((cycle) => mapCycle(cycle));
  }

  async getCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.access.requireCycleInReadScope(user, cycleId);
    let scoringRuleSetId: string | null = null;
    let scoringRuleSetName: string | null = null;
    let scoringRuleSetVersionNumber: number | null = null;
    let criterionCount: number | null = null;
    let ruleSetFormTemplate: Record<string, unknown> | null = null;

    if (cycle.scoringRuleSetVersionId) {
      const version = await this.ruleSetVersionModel
        .findById(cycle.scoringRuleSetVersionId)
        .lean()
        .exec();
      if (version) {
        scoringRuleSetId = version.scoringRuleSetId;
        scoringRuleSetVersionNumber = version.versionNumber;
        const ruleSet = await this.ruleSetModel
          .findById(version.scoringRuleSetId)
          .select({ applicationFormTemplate: 1, name: 1 })
          .lean()
          .exec();
        if (ruleSet) {
          scoringRuleSetName = ruleSet.name;
          const candidate = ruleSet.applicationFormTemplate as
            { blocks?: unknown } | null | undefined;
          if (
            candidate &&
            typeof candidate === 'object' &&
            Array.isArray(candidate.blocks) &&
            candidate.blocks.length > 0
          ) {
            ruleSetFormTemplate = candidate as Record<string, unknown>;
          }
        }
        criterionCount = await this.criterionModel.countDocuments({
          scoringRuleSetVersionId: version._id,
        });
      }
    }

    const mappedCycle = mapCycle(cycle);
    const cycleFormTemplate = mappedCycle.applicationFormTemplate as Record<string, unknown> | null;
    const applicationFormTemplate = ruleSetFormTemplate ?? cycleFormTemplate;
    return {
      ...mappedCycle,
      applicationFormTemplate:
        applicationFormTemplate && cycleFormTemplate?.studyPlanTemplate
          ? {
              ...applicationFormTemplate,
              studyPlanTemplate: cycleFormTemplate.studyPlanTemplate,
            }
          : applicationFormTemplate,
      criterionCount,
      scoringRuleSetId,
      scoringRuleSetName,
      scoringRuleSetVersionNumber,
    };
  }
}
