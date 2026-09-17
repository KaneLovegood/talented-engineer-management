import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from '../auth/schemas/student.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { type ProgramClassDocument, ProgramClassEntity } from './schemas/program-class.schema';

@Injectable()
export class ProgramClassesRepository {
  constructor(
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly classModel: Model<ProgramClassDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
    @InjectModel(StudentEntity.name)
    private readonly studentModel: Model<StudentDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  findProgram(programId: string) {
    return this.programModel.findById(programId).exec();
  }

  findClass(classId: string) {
    return this.classModel.findById(classId).exec();
  }

  findEnrollment(enrollmentId: string) {
    return this.enrollmentModel.findById(enrollmentId).exec();
  }

  findActiveEnrollmentForStudent(programId: string, studentId: string) {
    return this.enrollmentModel.findOne({ programId, status: 'ACTIVE', studentId }).lean().exec();
  }

  moveEnrollment(enrollmentId: string, expectedClassId: string | null, classId: string | null) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, classId: expectedClassId, status: 'ACTIVE' },
        { $set: { classId } },
        { returnDocument: 'after' },
      )
      .exec();
  }

  createClass(programId: string, code: string, name: string, capacity: number) {
    return this.classModel.create({ _id: uuidv7(), capacity, code, name, programId });
  }

  updateClass(classId: string, input: { capacity?: number; code?: string; name?: string }) {
    return this.classModel
      .findByIdAndUpdate(classId, { $set: input }, { returnDocument: 'after' })
      .exec();
  }

  deleteClass(classId: string) {
    return this.classModel.findByIdAndDelete(classId).exec();
  }

  countEnrollmentsInClass(classId: string) {
    return this.enrollmentModel.countDocuments({ classId, status: 'ACTIVE' }).exec();
  }

  findStudent(studentId: string) {
    return this.userModel
      .findById(studentId)
      .select('institutionalCode institutionalEmail name')
      .lean()
      .exec();
  }

  findProfile(studentId: string) {
    return this.studentModel
      .findOne({ accountId: studentId })
      .select(
        '+avatarStorageKey className cohort dateOfBirth phone placeOfBirth publishedFields specialization accountId',
      )
      .lean()
      .exec();
  }

  findActiveEnrollment(studentId: string) {
    return this.enrollmentModel.findOne({ status: 'ACTIVE', studentId }).lean().exec();
  }

  updateStudent(
    studentId: string,
    input: {
      className?: string;
      dateOfBirth?: Date;
      name?: string;
      phone?: string;
      placeOfBirth?: string;
      publishedFields?: string[];
      specialization?: string;
    },
  ) {
    const { name, ...profile } = input;
    const tasks: Array<Promise<unknown>> = [];
    if (name !== undefined) {
      tasks.push(this.userModel.updateOne({ _id: studentId }, { $set: { name } }).exec());
    }
    const cleanProfile: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(profile)) {
      if (value !== undefined) {
        cleanProfile[key] = value;
      }
    }
    if (Object.keys(cleanProfile).length) {
      tasks.push(
        this.studentModel
          .findOneAndUpdate(
            { accountId: studentId },
            { $set: cleanProfile },
            { returnDocument: 'after' },
          )
          .exec(),
      );
    }
    return Promise.all(tasks);
  }

  createAudit(input: {
    action: string;
    actorRole: string;
    actorUserId: string;
    afterState?: Record<string, unknown> | null;
    beforeState?: Record<string, unknown> | null;
    entityId: string;
    entityType: string;
    reason?: string | null;
  }) {
    return this.auditModel.create({
      _id: uuidv7(),
      ...input,
      afterState: input.afterState ?? null,
      beforeState: input.beforeState ?? null,
      reason: input.reason ?? null,
    });
  }

  async listClasses(programId: string) {
    const classes = await this.classModel.find({ programId }).sort({ code: 1 }).lean().exec();
    const counts = await this.enrollmentModel.aggregate<{ _id: string; memberCount: number }>([
      { $match: { classId: { $in: classes.map((item) => item._id) }, status: 'ACTIVE' } },
      { $group: { _id: '$classId', memberCount: { $sum: 1 } } },
    ]);
    const countByClassId = new Map(counts.map((item) => [item._id, item.memberCount]));
    const legacyCapacity = classes.some((item) => item.capacity === undefined)
      ? (await this.programModel.findById(programId).select('studentsPerClass').lean().exec())
          ?.studentsPerClass
      : undefined;
    return classes.map((item) => ({
      ...item,
      capacity: item.capacity ?? legacyCapacity,
      memberCount: countByClassId.get(item._id) ?? 0,
    }));
  }

  async listClassEnrollments(classId: string, page: number, limit: number, search?: string) {
    const filter: Record<string, unknown> = { classId, status: 'ACTIVE' };
    if (search) {
      const matchingUsers = await this.userModel
        .find({
          $or: [{ institutionalCode: new RegExp(search, 'i') }, { name: new RegExp(search, 'i') }],
        })
        .select('_id')
        .lean()
        .exec();
      filter.studentId = { $in: matchingUsers.map((item) => item._id) };
    }
    const total = await this.enrollmentModel.countDocuments(filter).exec();
    const enrollments = await this.enrollmentModel
      .find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec();
    const users = await this.userModel
      .find({ _id: { $in: enrollments.map((item) => item.studentId) } })
      .select('institutionalCode institutionalEmail name')
      .lean()
      .exec();
    const usersById = new Map(users.map((item) => [item._id.toString(), item]));
    const visibleEnrollments = enrollments.filter((item) => usersById.has(item.studentId));
    const profiles = await this.studentModel
      .find({ accountId: { $in: visibleEnrollments.map((item) => item.studentId) } })
      .select('+avatarStorageKey dateOfBirth phone placeOfBirth publishedFields accountId')
      .lean()
      .exec();
    return {
      items: visibleEnrollments.map((enrollment) => ({
        enrollment,
        profile: profiles.find((item) => item.accountId === enrollment.studentId) ?? null,
        user: usersById.get(enrollment.studentId)!,
      })),
      total,
    };
  }
}
