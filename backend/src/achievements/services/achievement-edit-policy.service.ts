import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';

import { LOCKING_APPLICATION_STATUSES } from '../constants/application-status.constants';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';

@Injectable()
export class AchievementEditPolicyService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly achievements: Model<StudentAchievementDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievements: Model<ApplicationAchievementDocument>,
    @InjectModel(ApplicationEntity.name) private readonly applications: Model<ApplicationDocument>,
  ) {}

  async assertAchievementEditable(
    achievementId: string,
    studentId: string,
    session?: ClientSession,
  ): Promise<StudentAchievementDocument> {
    const achievement = await this.achievements
      .findOne({ _id: achievementId, studentId })
      .session(session ?? null)
      .exec();
    if (!achievement) {
      throw new NotFoundException('Không tìm thấy thành tích.');
    }
    if (
      achievement.status !== 'DRAFT' &&
      achievement.status !== 'NEEDS_SUPPLEMENT' &&
      achievement.status !== 'PENDING'
    ) {
      throw new ConflictException({
        code: 'ACHIEVEMENT_LOCKED',
        message: 'Thành tích không còn ở trạng thái có thể chỉnh sửa.',
      });
    }
    const links = await this.applicationAchievements
      .find({ sourceAchievementId: achievementId })
      .select({ applicationId: 1 })
      .session(session ?? null)
      .lean()
      .exec();
    if (
      links.length &&
      (await this.applications
        .exists({
          _id: { $in: links.map((link) => link.applicationId) },
          status: { $in: LOCKING_APPLICATION_STATUSES },
        })
        .session(session ?? null))
    ) {
      throw new ConflictException({
        code: 'ACHIEVEMENT_LOCKED',
        message: 'Thành tích đang thuộc một hồ sơ đã khóa.',
      });
    }
    return achievement;
  }
}
