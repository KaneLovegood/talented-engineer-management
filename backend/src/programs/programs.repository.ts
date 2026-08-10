import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';

import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  CriteriaProfileDocument,
  CriteriaProfileEntity,
} from './schemas/criteria-profile.schema';
import { FacultyDocument, FacultyEntity } from './schemas/faculty.schema';
import { MajorDocument, MajorEntity } from './schemas/major.schema';
import {
  ProgramVersionDocument,
  ProgramVersionEntity,
} from './schemas/program-version.schema';
import {
  ProgramDocument,
  ProgramEntity,
  type ProgramStatus,
} from './schemas/program.schema';
import {
  ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-rule-set.schema';
import {
  ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-rule-set-version.schema';

export interface CreateProgramPersistenceInput {
  actorRole: string;
  actorUserId: string;
  adminReason?: string;
  cohortYear: number;
  code: string;
  criteriaProfileIds: string[];
  description: string;
  facultyCode: string;
  majorCode: string;
  name: string;
  scoringRuleSetVersionIds: string[];
  totalKstnYears: number;
}

export interface ProgramScopeFilter {
  code?: { $in: string[] };
  facultyCode?: { $in: string[] };
  majorCode?: { $in: string[] };
  status?: ProgramStatus;
}

@Injectable()
export class ProgramsRepository {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(CriteriaProfileEntity.name)
    private readonly criteriaProfileModel: Model<CriteriaProfileDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramVersionEntity.name)
    private readonly programVersionModel: Model<ProgramVersionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly scoringRuleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly scoringRuleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
  ) {}

  findActiveFaculties(codes?: string[]): Promise<FacultyDocument[]> {
    return this.facultyModel
      .find({
        isActive: true,
        ...(codes ? { code: { $in: codes } } : {}),
      })
      .sort({ name: 1 })
      .exec();
  }

  findActiveMajors(facultyCodes?: string[]): Promise<MajorDocument[]> {
    return this.majorModel
      .find({
        isActive: true,
        ...(facultyCodes ? { facultyCode: { $in: facultyCodes } } : {}),
      })
      .sort({ facultyCode: 1, name: 1 })
      .exec();
  }

  findActiveMajorInScope(
    code: string,
    scope?: { facultyCodes: string[]; majorCodes: string[] },
  ): Promise<MajorDocument | null> {
    return this.majorModel
      .findOne({
        code: scope ? { $eq: code, $in: scope.majorCodes } : code,
        isActive: true,
        ...(scope
          ? {
              facultyCode: { $in: scope.facultyCodes },
            }
          : {}),
      })
      .exec();
  }

  findActiveCriteriaProfiles(): Promise<CriteriaProfileDocument[]> {
    return this.criteriaProfileModel
      .find({ isActive: true })
      .sort({ universityYear: 1, versionCode: -1 })
      .exec();
  }

  findActiveCriteriaProfileById(id: string): Promise<CriteriaProfileDocument | null> {
    return this.criteriaProfileModel.findOne({ _id: id, isActive: true }).exec();
  }

  findActiveCriteriaProfilesByIds(ids: string[]): Promise<CriteriaProfileDocument[]> {
    return this.criteriaProfileModel
      .find({
        _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
        isActive: true,
      })
      .exec();
  }

  async findPublishedScoringRuleSetVersionsByOwner(userId?: string) {
    const ruleSets = await this.scoringRuleSetModel
      .find({
        isActive: { $ne: false },
        ...(userId
          ? {
              $or: [
                { ownerMajorHeadId: userId },
                { isSystemTemplate: true },
              ],
            }
          : {}),
      })
      .select({
        _id: 1,
        description: 1,
        isSystemTemplate: 1,
        name: 1,
        programId: 1,
        templateKind: 1,
      })
      .lean()
      .exec();
    if (!ruleSets.length) return [];

    const ruleSetById = new Map(ruleSets.map((ruleSet) => [ruleSet._id, ruleSet]));
    const versions = await this.scoringRuleSetVersionModel
      .find({
        scoringRuleSetId: { $in: ruleSets.map((ruleSet) => ruleSet._id) },
        status: 'PUBLISHED',
      })
      .sort({ publishedAt: -1, versionNumber: -1 })
      .lean()
      .exec();

    const latestVersionsByRuleSetId = new Map<string, (typeof versions)[0]>();
    for (const version of versions) {
      if (!latestVersionsByRuleSetId.has(version.scoringRuleSetId)) {
        latestVersionsByRuleSetId.set(version.scoringRuleSetId, version);
      }
    }
    const latestVersions = Array.from(latestVersionsByRuleSetId.values());

    const criterionCounts = await this.connection
      .collection('evaluation_criteria')
      .aggregate<{ _id: string; count: number }>([
        { $match: { scoringRuleSetVersionId: { $in: latestVersions.map((version) => version._id) } } },
        { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
      ])
      .toArray();
    const criterionCountByVersionId = new Map(
      criterionCounts.map((item) => [item._id, item.count]),
    );

    return latestVersions.flatMap((version) => {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      if (!ruleSet) return [];
      return [{
        description: ruleSet.description,
        criterionCount: criterionCountByVersionId.get(version._id) ?? 0,
        id: version._id,
        isSystemTemplate: ruleSet.isSystemTemplate === true,
        name: ruleSet.name,
        programId: ruleSet.programId,
        templateKind: ruleSet.templateKind ?? null,
        versionNumber: version.versionNumber,
      }];
    });
  }

  findPrograms(filter: ProgramScopeFilter): Promise<ProgramDocument[]> {
    return this.programModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  findProgramVersions(programIds: Types.ObjectId[]): Promise<ProgramVersionDocument[]> {
    return this.programVersionModel.find({ programId: { $in: programIds } }).exec();
  }

  async createProgram(input: CreateProgramPersistenceInput): Promise<{
    program: ProgramDocument;
    version: ProgramVersionDocument;
  }> {
    const session = await this.connection.startSession();
    let createdProgram: ProgramDocument | undefined;
    let createdVersion: ProgramVersionDocument | undefined;

    try {
      await session.withTransaction(async () => {
        const [program] = await this.programModel.create(
          [
            {
              code: input.code,
              createdByUserId: input.actorUserId,
              description: input.description,
              facultyCode: input.facultyCode,
              majorCode: input.majorCode,
              name: input.name,
              status: 'DRAFT',
            },
          ],
          { session },
        );

        const [version] = await this.programVersionModel.create(
          [
            {
              cohortYear: input.cohortYear,
              createdByUserId: input.actorUserId,
              criteriaProfileIds: input.criteriaProfileIds.map(
                (id) => new Types.ObjectId(id),
              ),
              programId: program._id,
              scoringRuleSetVersionIds: input.scoringRuleSetVersionIds,
              status: 'DRAFT',
              totalKstnYears: input.totalKstnYears,
              versionCode: '1.0',
            },
          ],
          { session },
        );

        program.currentVersionId = version._id;
        await program.save({ session });
        await this.auditModel.create(
          [
            {
              action: 'CREATE_PROGRAM',
              actorRole: input.actorRole,
              actorUserId: input.actorUserId,
              afterState: {
                code: program.code,
                criteriaProfileIds: input.criteriaProfileIds,
                facultyCode: program.facultyCode,
                majorCode: program.majorCode,
                status: program.status,
                scoringRuleSetVersionIds: input.scoringRuleSetVersionIds,
                versionCode: version.versionCode,
              },
              entityId: program._id.toString(),
              entityType: 'PROGRAM',
              reason: input.adminReason,
            },
          ],
          { session },
        );

        createdProgram = program;
        createdVersion = version;
      });
    } finally {
      await session.endSession();
    }

    if (!createdProgram || !createdVersion) {
      throw new Error('Program transaction completed without a result.');
    }

    return { program: createdProgram, version: createdVersion };
  }
}
