import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import {
  ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import { AuthUserEntity, type AuthUserDocument } from '../auth/schemas/auth-user.schema';
import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { FacultyDocument, FacultyEntity } from './schemas/faculty.schema';
import { MajorDocument, MajorEntity } from './schemas/major.schema';
import { ProgramVersionDocument, ProgramVersionEntity } from './schemas/program-version.schema';
import { ProgramDocument, ProgramEntity, type ProgramStatus } from './schemas/program.schema';

import {
  ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-set-version.schema';
import {
  ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-set.schema';
import { ProgramClassDocument, ProgramClassEntity } from '../program-classes/schemas/program-class.schema';

export interface CreateProgramPersistenceInput {
  actorRole: string;
  actorUserId: string;
  adminReason?: string;
  code: string;
  description?: string;
  entryCohortCode: string;
  entryYear: number;
  facultyCode: string;
  initialClasses: Array<{ code: string; name: string }>;
  majorCode: string;
  name: string;
  scoringRuleSetVersionIds: string[];
  studentsPerClass: number;
  totalKstnYears: number;
}

export interface ProgramScopeFilter {
  _id?: { $in: string[] };
  facultyCode?: { $in: string[] };
  majorCode?: { $in: string[] };
  status?: ProgramStatus;
}

@Injectable()
export class ProgramsRepository {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramVersionEntity.name)
    private readonly programVersionModel: Model<ProgramVersionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly scoringRuleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly scoringRuleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly programClassModel: Model<ProgramClassDocument>,
  ) {}

  findProgramById(id: string): Promise<ProgramDocument | null> {
    return this.programModel.findById(id).exec();
  }

  updateProgramStatus(id: string, status: ProgramStatus): Promise<ProgramDocument | null> {
    return this.programModel.findByIdAndUpdate(id, { status }, { returnDocument: 'after' }).exec();
  }

  async hasApplications(programId: string): Promise<boolean> {
    const cycles = await this.evaluationCycleModel
      .find({ programId })
      .select({ _id: 1 })
      .exec();

    const cycleIds = cycles.map((c) => c._id.toString());
    if (cycleIds.length > 0) {
      const count = await this.applicationModel.countDocuments({
        evaluationCycleId: { $in: cycleIds },
      });
      if (count > 0) return true;
    }
    return false;
  }

  async hasCycles(programId: string): Promise<boolean> {
    return (await this.evaluationCycleModel.countDocuments({ programId })) > 0;
  }

  async deleteProgram(programId: string): Promise<void> {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.authUserModel.updateMany(
          { programIds: programId },
          { $pull: { programIds: programId } },
          { session },
        );
        await this.programVersionModel.deleteMany({ programId }, { session });
        await this.programModel.findByIdAndDelete(programId, { session });
      });
    } finally {
      await session.endSession();
    }
  }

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
    const hasMajorScope = Boolean(scope && scope.majorCodes && scope.majorCodes.length > 0);
    const hasFacultyScope = Boolean(scope && scope.facultyCodes && scope.facultyCodes.length > 0);

    return this.majorModel
      .findOne({
        code: hasMajorScope ? { $eq: code, $in: scope!.majorCodes } : code,
        isActive: true,
        ...(hasFacultyScope
          ? {
              facultyCode: { $in: scope!.facultyCodes },
            }
          : {}),
      })
      .exec();
  }

  async findPublishedScoringRuleSetVersionsByOwner(userId?: string) {
    const ruleSets = await this.scoringRuleSetModel
      .find({
        deletedAt: null,
        isActive: { $ne: false },
        ...(userId
          ? {
              $or: [{ ownerMajorHeadId: userId }, { isSystemTemplate: true }],
            }
          : {}),
      })
      .select({
        _id: 1,
        description: 1,
        isSystemTemplate: 1,
        managingDepartment: 1,
        majorCode: 1,
        name: 1,
        programId: 1,
        publicationScope: 1,
        templateKind: 1,
      })
      .lean()
      .exec();
    if (!ruleSets.length) {
      return [];
    }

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
        {
          $match: {
            scoringRuleSetVersionId: { $in: latestVersions.map((version) => version._id) },
          },
        },
        { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
      ])
      .toArray();
    const criterionCountByVersionId = new Map(
      criterionCounts.map((item) => [item._id, item.count]),
    );

    return latestVersions.flatMap((version) => {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      if (!ruleSet) {
        return [];
      }
      return [
        {
          criterionCount: criterionCountByVersionId.get(version._id) ?? 0,
          description: ruleSet.description,
          id: version._id,
          isSystemTemplate: ruleSet.isSystemTemplate === true,
          majorCode: ruleSet.majorCode ?? null,
          managingDepartment: ruleSet.managingDepartment ?? null,
          name: ruleSet.name,
          programId: ruleSet.programId,
          publicationScope: ruleSet.publicationScope ?? null,
          templateKind: ruleSet.templateKind ?? null,
          versionNumber: version.versionNumber,
        },
      ];
    });
  }

  findPrograms(filter: ProgramScopeFilter): Promise<ProgramDocument[]> {
    return this.programModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  findProgramVersions(programIds: string[]): Promise<ProgramVersionDocument[]> {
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
              entryCohortCode: input.entryCohortCode,
              entryYear: input.entryYear,
              facultyCode: input.facultyCode,
              majorCode: input.majorCode,
              name: input.name,
              status: 'DRAFT',
              studentsPerClass: input.studentsPerClass,
            },
          ],
          { session },
        );

        const [version] = await this.programVersionModel.create(
          [
            {
              createdByUserId: input.actorUserId,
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
        await this.programClassModel.create(
          input.initialClasses.map((programClass) => ({
            ...programClass,
            programId: program._id,
          })),
          { session },
        );
        await this.auditModel.create(
          [
            {
              action: 'CREATE_PROGRAM',
              actorRole: input.actorRole,
              actorUserId: input.actorUserId,
              afterState: {
                code: program.code,
                entryCohortCode: program.entryCohortCode,
                entryYear: program.entryYear,
                facultyCode: program.facultyCode,
                initialClassCodes: input.initialClasses.map((programClass) => programClass.code),
                majorCode: program.majorCode,
                status: program.status,
                scoringRuleSetVersionIds: input.scoringRuleSetVersionIds,
                studentsPerClass: input.studentsPerClass,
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
