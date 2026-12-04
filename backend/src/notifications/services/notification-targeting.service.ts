import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import { type EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import {
  AuthorizationEngineService,
  type ResourceContext,
} from '../../auth/authorization-engine.service';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { type ProgramDocument } from '../../programs/schemas/program.schema';
import { matchesStudentCohort } from '../lib/student-cohort.util';
import { type NotificationDocument, NotificationEntity } from '../notification.schema';

@Injectable()
export class NotificationTargetingService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @Optional()
    private readonly authEngine?: AuthorizationEngineService,
  ) {}

  async findStudentUserIdsByMajorFaculty(
    facultyCode: string,
    majorCode: string,
    entryCohortCode?: string | null,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        facultyCodes: facultyCode,
        majorCodes: majorCode,
        role: 'STUDENT',
        status: { $ne: 'DISABLED' },
      })
      .select({
        _id: 1,
        institutionalCode: 1,
        'studentProfile.className': 1,
        'studentProfile.cohort': 1,
        'studentProfile.studentCode': 1,
      })
      .lean()
      .exec();

    return users
      .filter((u) => matchesStudentCohort(u, entryCohortCode))
      .map((u) => u._id.toString());
  }

  async findStudentUserIdsByProgramEnrollment(programId: string): Promise<string[]> {
    const enrollments = await this.enrollmentModel
      .find({ programId, status: 'ACTIVE' })
      .select({ studentId: 1 })
      .lean()
      .exec();

    if (enrollments.length === 0) {
      return [];
    }

    const studentIds = enrollments.map((e) => e.studentId).filter(Boolean);
    const validObjectIds = studentIds.filter((sid) => Types.ObjectId.isValid(sid));
    const orConditions: Array<Record<string, unknown>> = [
      { institutionalCode: { $in: studentIds } },
    ];
    if (validObjectIds.length > 0) {
      orConditions.unshift({ _id: { $in: validObjectIds } });
    }

    try {
      const users = await this.authUserModel
        .find({
          role: 'STUDENT',
          $or: orConditions,
        })
        .select({ _id: 1 })
        .lean()
        .exec();

      if (users.length > 0) {
        return users.map((u) => u._id.toString());
      }
    } catch {
      // ignore Mongoose CastError and fallback
    }

    if (typeof this.authUserModel.collection?.find === 'function') {
      try {
        const rawUsers = await this.authUserModel.collection
          .find({
            role: 'STUDENT',
            $or: [
              { _id: { $in: studentIds as never[] } },
              { institutionalCode: { $in: studentIds } },
            ],
          })
          .project({ _id: 1 })
          .toArray();

        return rawUsers.map((u) => u._id.toString());
      } catch {
        // Fallback to empty if raw query fails
      }
    }

    return [];
  }

  async findStudentUserByStudentId(studentId: string): Promise<AuthUserDocument | null> {
    const isObjectId = Types.ObjectId.isValid(studentId);
    try {
      const user = await this.authUserModel
        .findOne({
          $or: [...(isObjectId ? [{ _id: studentId }] : []), { institutionalCode: studentId }],
          role: 'STUDENT',
        })
        .lean()
        .exec();
      if (user) {
        return user;
      }
    } catch {
      // ignore
    }

    if (typeof this.authUserModel.collection?.findOne === 'function') {
      try {
        const raw = await this.authUserModel.collection.findOne({
          $or: [{ _id: studentId as never }, { institutionalCode: studentId }],
          role: 'STUDENT',
        });
        return raw as AuthUserDocument | null;
      } catch {
        // ignore
      }
    }

    return null;
  }

  async findCoordinatorUserIds(
    cycle: EvaluationCycleDocument,
    program: ProgramDocument,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: [
            'MAJOR_HEAD',
            'KSTN_PROGRAM_COORDINATOR',
            'FACULTY_ADMINISTRATOR',
            'FACULTY_LEADERSHIP_REPRESENTATIVE',
          ],
        },
        $or: [
          { facultyCodes: program.facultyCode },
          { majorCodes: program.majorCode },
          { programIds: cycle.programId },
        ],
      })
      .lean()
      .exec();

    if (!this.authEngine) {
      return [...new Set(users.map((u) => u._id.toString()))];
    }

    const allowedUserIds: string[] = [];
    const context: ResourceContext = {
      facultyCode: program.facultyCode,
      majorCode: program.majorCode,
      programCode: program.code,
      programId: cycle.programId?.toString(),
    };

    for (const u of users) {
      const authUser: AuthUser = {
        id: u._id.toString(),
        institutionalCode: u.institutionalCode ?? '',
        email: u.institutionalEmail ?? '',
        institutionalEmail: u.institutionalEmail ?? '',
        facultyCodes: u.facultyCodes ?? [],
        majorCodes: u.majorCodes ?? [],
        programIds: u.programIds ?? [],
        roleCodes: u.role ? [u.role] : [],
        role: u.role,
        name: u.name ?? '',
        displayName: u.name ?? '',
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : null,
      };

      const hasAccess = await this.authEngine.checkAccess(
        authUser,
        'PROGRAM_CYCLE_APPROVE',
        context,
      );
      if (hasAccess) {
        allowedUserIds.push(authUser.id);
      }
    }

    return [...new Set(allowedUserIds)];
  }

  async findAcademicAffairsUserIds(): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: ['ACADEMIC_AFFAIRS_REPRESENTATIVE', 'SYSTEM_ADMINISTRATOR'],
        },
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return [...new Set(users.map((u) => u._id.toString()))];
  }

  async findSchoolLeadershipUserIds(): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: ['SCHOOL_LEADERSHIP', 'SYSTEM_ADMINISTRATOR'],
        },
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return [...new Set(users.map((u) => u._id.toString()))];
  }

  /**
   * Chống thông báo trùng theo (type, application, revision, recipient).
   * Request nộp lặp không được tạo revision/thông báo trùng.
   */
  async hasSubmissionNotification(
    type: 'APPLICATION_SUBMITTED' | 'APPLICATION_RESUBMITTED',
    recipientUserId: string,
    applicationId: string,
    submissionRevision?: number,
  ): Promise<boolean> {
    const filter: Record<string, unknown> = {
      recipientUserId,
      type,
      'data.applicationId': applicationId,
    };
    if (submissionRevision !== undefined) {
      filter['data.submissionRevision'] = submissionRevision;
    }
    const existing = await this.notificationModel.findOne(filter).select({ _id: 1 }).lean().exec();
    return Boolean(existing);
  }
}
