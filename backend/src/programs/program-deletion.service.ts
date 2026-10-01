import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import { ApplicationDocument, ApplicationEntity } from '../achievements/schemas/application.schema';
import {
  ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../achievements/schemas/application-achievement.schema';
import {
  EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import {
  ProgramClassDocument,
  ProgramClassEntity,
} from '../program-classes/schemas/program-class.schema';
import { ProgramDocument, ProgramEntity } from './schemas/program.schema';

@Injectable()
export class ProgramDeletionService {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly programClassModel: Model<ProgramClassDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionHistoryModel: Model<EnrollmentProgressionHistoryDocument>,
  ) {}

  async getDeletionImpact(program: ProgramDocument) {
    const cycles = await this.evaluationCycleModel
      .find({ programId: program._id })
      .select({ _id: 1, applicationEndAt: 1, scoringRuleSetVersionId: 1, status: 1 })
      .lean()
      .exec();
    const cycleIds = cycles.map((cycle) => cycle._id);
    const effectiveStatus = (cycle: (typeof cycles)[number]) =>
      cycle.status !== 'ENDED' && cycle.applicationEndAt.getTime() <= Date.now()
        ? 'ENDED'
        : cycle.status;
    const enrollmentIds = await this.programEnrollmentModel
      .find({ programId: program._id })
      .distinct('_id')
      .exec();
    const [applicationCount, progressionHistoryCount, classCount] = await Promise.all([
      this.applicationModel.countDocuments({ evaluationCycleId: { $in: cycleIds } }),
      this.progressionHistoryModel.countDocuments({
        $or: [{ enrollmentId: { $in: enrollmentIds } }, { evaluationCycleId: { $in: cycleIds } }],
      }),
      this.programClassModel.countDocuments({ programId: program._id }),
    ]);
    return {
      applicationCount,
      classCount,
      cycleCounts: {
        draft: cycles.filter((cycle) => effectiveStatus(cycle) === 'DRAFT').length,
        inProgress: cycles.filter((cycle) => effectiveStatus(cycle) === 'IN_PROGRESS').length,
        ended: cycles.filter((cycle) => effectiveStatus(cycle) === 'ENDED').length,
        total: cycles.length,
      },
      enrollmentCount: enrollmentIds.length,
      program: { code: program.code, id: program._id, name: program.name, status: program.status },
      progressionHistoryCount,
      scoringVersions: [...new Set(cycles.map((cycle) => cycle.scoringRuleSetVersionId))],
    };
  }

  async deleteProgram(programId: string, user: AuthUser, adminReason?: string): Promise<string[]> {
    let paperFormFileIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const cycles = await this.evaluationCycleModel
          .find({ programId })
          .select({ _id: 1, status: 1 })
          .session(session)
          .lean()
          .exec();
        const cycleIds = cycles.map((cycle) => cycle._id);
        const applications = await this.applicationModel
          .find({ evaluationCycleId: { $in: cycleIds } })
          .select({ _id: 1, paperFormFileId: 1 })
          .session(session)
          .lean()
          .exec();
        const applicationIds = applications.map((application) => application._id);
        paperFormFileIds = applications.flatMap((application) =>
          application.paperFormFileId ? [application.paperFormFileId] : [],
        );
        await this.applicationAchievementModel.deleteMany(
          { applicationId: { $in: applicationIds } },
          { session },
        );
        await this.applicationModel.deleteMany(
          { evaluationCycleId: { $in: cycleIds } },
          { session },
        );
        const enrollmentIds = await this.programEnrollmentModel
          .find({ programId })
          .distinct('_id')
          .session(session)
          .exec();
        await this.progressionHistoryModel.deleteMany(
          {
            $or: [
              { enrollmentId: { $in: enrollmentIds } },
              { evaluationCycleId: { $in: cycleIds } },
            ],
          },
          { session },
        );
        await this.programEnrollmentModel.deleteMany({ programId }, { session });
        await this.evaluationCycleModel.deleteMany({ _id: { $in: cycleIds } }, { session });
        await this.programClassModel.deleteMany({ programId }, { session });
        await this.authUserModel.updateMany(
          { programIds: programId },
          { $pull: { programIds: programId } },
          { session },
        );
        await this.programModel.findByIdAndDelete(programId, { session });
        await this.auditModel.create(
          [
            ...cycles.map((cycle) => ({
              action: 'DELETE',
              actorRole: user.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
              actorUserId: user.id,
              afterState: null,
              beforeState: cycle,
              entityId: cycle._id,
              entityType: 'PROGRAM_CYCLE',
              reason: adminReason?.trim() || null,
            })),
            {
              action: 'DELETE_PROGRAM',
              actorRole: user.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
              actorUserId: user.id,
              afterState: null,
              beforeState: { programId },
              entityId: programId,
              entityType: 'PROGRAM',
              metadata: {
                deletedApplicationCount: applications.length,
                deletedCycleCount: cycleIds.length,
              },
              reason: adminReason?.trim() || null,
            },
          ],
          { ordered: true, session },
        );
      });
    } finally {
      await session.endSession();
    }
    return paperFormFileIds;
  }
}
