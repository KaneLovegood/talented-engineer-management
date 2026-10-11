import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import { type EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { type ProgramDocument } from '../../programs/schemas/program.schema';
import { type MajorDocument, MajorEntity } from '../../programs/schemas/major.schema';
import {
  type NotificationDocument,
  NotificationEntity,
} from '../notification.schema';

@Injectable()
export class NotificationTargetingService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
  ) {}

  getMajorModel(): Model<MajorDocument> {
    return this.majorModel;
  }

  async findStudentUserIdsByMajorFaculty(
    facultyCode: string,
    majorCode: string,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        facultyCodes: facultyCode,
        majorCodes: majorCode,
        role: 'STUDENT',
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return users.map((u) => u._id.toString());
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
    const users = await this.authUserModel
      .find({
        role: 'STUDENT',
        $or: [
          ...(validObjectIds.length > 0 ? [{ _id: { $in: validObjectIds } }] : []),
          { institutionalCode: { $in: studentIds } },
        ],
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return users.map((u) => u._id.toString());
  }

  async findStudentUserByStudentId(studentId: string): Promise<AuthUserDocument | null> {
    const isObjectId = Types.ObjectId.isValid(studentId);
    return this.authUserModel
      .findOne({
        $or: [...(isObjectId ? [{ _id: studentId }] : []), { institutionalCode: studentId }],
        role: 'STUDENT',
      })
      .lean()
      .exec();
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
      .select({ _id: 1 })
      .lean()
      .exec();

    return [...new Set(users.map((u) => u._id.toString()))];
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
