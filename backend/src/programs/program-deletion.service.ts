import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import { ApplicationDocument, ApplicationEntity } from '../achievements/schemas/application.schema';
import {
  EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  getEnrollmentProgressionHistory,
  ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { getProgramClasses, ProgramDocument, ProgramEntity } from './schemas/program.schema';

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
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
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
    const [enrollments, applicationCount] = await Promise.all([
      this.programEnrollmentModel
        .find({ programId: program._id })
        .select({ _id: 1, progressionHistory: 1 })
        .lean()
        .exec(),
      this.applicationModel.countDocuments({ evaluationCycleId: { $in: cycleIds } }),
    ]);
    const progressionHistoryCount = enrollments.reduce(
      (total, enrollment) => total + getEnrollmentProgressionHistory(enrollment).length,
      0,
    );
    const classCount = getProgramClasses(program).length;
    return {
      applicationCount,
      classCount,
      cycleCounts: {
        draft: cycles.filter((cycle) => effectiveStatus(cycle) === 'DRAFT').length,
        inProgress: cycles.filter((cycle) => effectiveStatus(cycle) === 'IN_PROGRESS').length,
        ended: cycles.filter((cycle) => effectiveStatus(cycle) === 'ENDED').length,
        total: cycles.length,
      },
      enrollmentCount: enrollments.length,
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
        paperFormFileIds = applications.flatMap((application) =>
          application.paperFormFileId ? [application.paperFormFileId] : [],
        );
        await this.applicationModel.deleteMany(
          { evaluationCycleId: { $in: cycleIds } },
          { session },
        );
        // Deleting program_enrollments atomically removes their embedded progressionHistory[].
        await this.programEnrollmentModel.deleteMany({ programId }, { session });
        await this.evaluationCycleModel.deleteMany({ _id: { $in: cycleIds } }, { session });
        await this.authUserModel.updateMany(
          { programIds: programId },
          { $pull: { programIds: programId } },
          { session },
        );
        // Deleting the Program document atomically removes its embedded classes[].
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
