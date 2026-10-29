import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { StudentAchievementResponse } from '../achievement.types';
import { assertStudent } from '../lib/achievement-utils';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import {
  type StudentSubmissionLockDocument,
  StudentSubmissionLockEntity,
} from '../schemas/student-submission-lock.schema';
import { StudentAchievementService } from './student-achievement.service';

export const ACHIEVEMENT_WAREHOUSE_LIMIT = 20;

@Injectable()
export class AchievementWarehouseService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly achievements: Model<StudentAchievementDocument>,
    @InjectModel(StudentSubmissionLockEntity.name)
    private readonly studentLocks: Model<StudentSubmissionLockDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly studentAchievements: StudentAchievementService,
  ) {}

  async list(user: AuthUser): Promise<StudentAchievementResponse[]> {
    assertStudent(user);
    return this.studentAchievements.listMine(user);
  }

  async getSummary(user: AuthUser) {
    assertStudent(user);
    const used = await this.achievements
      .countDocuments({
        studentId: user.id,
        inWarehouse: { $ne: false },
      })
      .exec();
    return {
      used,
      limit: ACHIEVEMENT_WAREHOUSE_LIMIT,
      remaining: Math.max(0, ACHIEVEMENT_WAREHOUSE_LIMIT - used),
      canStore: used < ACHIEVEMENT_WAREHOUSE_LIMIT,
    };
  }

  /** Must run before the insert in the same transaction. Shared student writes serialize quota checks. */
  async assertCapacity(studentId: string, session: ClientSession): Promise<void> {
    await this.lockStudent(studentId, session);
    await this.checkCapacity(studentId, session);
  }

  async store(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    assertStudent(user);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockStudent(user.id, session);
        const record = await this.owned(user.id, id, session);
        if (record.inWarehouse !== false) {
          return;
        }
        await this.checkCapacity(user.id, session);
        await this.achievements.updateOne(
          { _id: id, studentId: user.id, inWarehouse: false },
          { $set: { inWarehouse: true } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.studentAchievements.getOwnedResponse(user.id, id);
  }

  /** Removing a warehouse item must not destroy snapshots or evidence referenced by applications. */
  async remove(user: AuthUser, id: string): Promise<null> {
    assertStudent(user);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockStudent(user.id, session);
        await this.owned(user.id, id, session);
        await this.achievements.updateOne(
          { _id: id, studentId: user.id },
          { $set: { inWarehouse: false } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  private async lockStudent(studentId: string, session: ClientSession): Promise<void> {
    await this.studentLocks
      .findOneAndUpdate(
        { _id: studentId },
        { $inc: { revision: 1 }, $setOnInsert: { _id: studentId } },
        { session, upsert: true },
      )
      .exec();
  }

  private async checkCapacity(studentId: string, session: ClientSession): Promise<void> {
    const used = await this.achievements
      .countDocuments({
        studentId,
        inWarehouse: { $ne: false },
      })
      .session(session)
      .exec();
    if (used >= ACHIEVEMENT_WAREHOUSE_LIMIT) {
      throw new ConflictException({
        code: 'ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED',
        message: 'Kho cá nhân đã đủ 20 mục. Vui lòng xóa một mục trước khi lưu thêm.',
        limit: ACHIEVEMENT_WAREHOUSE_LIMIT,
        used,
      });
    }
  }

  private async owned(studentId: string, id: string, session: ClientSession) {
    const record = await this.achievements
      .findOne({ _id: id, studentId })
      .session(session)
      .lean()
      .exec();
    if (!record) {
      throw new NotFoundException({
        code: 'ACHIEVEMENT_NOT_FOUND',
        message: 'Không tìm thấy thành tích.',
      });
    }
    return record;
  }
}
