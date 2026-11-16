import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { EvaluationCycleEntity } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateEventDto } from '../dto/calendar.dto';
import { UserEventEntity } from '../schemas/user-event.schema';
import { type CalendarItemResponse, WORKSPACE_LIMITS } from '../user-workspace.types';
import { createWithinQuota } from './workspace-quota';

const MILESTONES = [
  ['applicationStartAt', 'Mở nhận hồ sơ'],
  ['applicationEndAt', 'Hạn nộp hồ sơ'],
  ['reviewStartAt', 'Bắt đầu xét duyệt'],
  ['reviewEndAt', 'Kết thúc xét duyệt'],
] as const;

function toEventResponse(doc: UserEventEntity): CalendarItemResponse {
  return {
    id: doc._id,
    source: 'PERSONAL',
    title: doc.title,
    startTime: doc.startTime.toISOString(),
    endTime: doc.endTime.toISOString(),
    location: doc.location ?? null,
    cycleId: null,
  };
}

@Injectable()
export class CalendarService {
  constructor(
    @InjectModel(UserEventEntity.name) private readonly events: Model<UserEventEntity>,
    @InjectModel(EvaluationCycleEntity.name) private readonly cycles: Model<EvaluationCycleEntity>,
  ) {}

  async listRange(user: AuthUser, from: Date, to: Date): Promise<CalendarItemResponse[]> {
    const duration = to.getTime() - from.getTime();
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Khoảng thời gian không hợp lệ.',
      );
    }
    if (duration > WORKSPACE_LIMITS.calendarRangeDays * 86_400_000) {
      throw new ValidationDomainError(ErrorCode.VALIDATION_FAILED, 'Chỉ xem tối đa 62 ngày.');
    }
    const [events, milestones] = await Promise.all([
      this.events
        .find({ userId: user.id, startTime: { $lt: to }, endTime: { $gte: from } })
        .sort({ startTime: 1 })
        .limit(WORKSPACE_LIMITS.events)
        .lean()
        .exec(),
      this.listCycleMilestones(from, to),
    ]);
    return [...events.map(toEventResponse), ...milestones].sort(
      (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime),
    );
  }

  async listCycleMilestones(from: Date, to: Date): Promise<CalendarItemResponse[]> {
    const cycles = await this.cycles
      .find({
        deletedAt: null,
        status: { $in: ['IN_PROGRESS', 'ENDED'] },
        $or: MILESTONES.map(([field]) => ({ [field]: { $gte: from, $lte: to } })),
      })
      .select('name applicationStartAt applicationEndAt reviewStartAt reviewEndAt')
      .lean()
      .exec();
    const items: CalendarItemResponse[] = [];
    for (const cycle of cycles) {
      for (const [field, label] of MILESTONES) {
        const time = cycle[field];
        if (!time || time < from || time > to) {
          continue;
        }
        items.push({
          id: `cycle:${cycle._id}:${field}`,
          source: 'CYCLE',
          title: `${label} · ${cycle.name}`,
          startTime: time.toISOString(),
          endTime: time.toISOString(),
          location: null,
          cycleId: cycle._id,
        });
      }
    }
    return items;
  }

  async createEvent(user: AuthUser, dto: CreateEventDto): Promise<CalendarItemResponse> {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);
    if (!Number.isFinite(startTime.getTime()) || !Number.isFinite(endTime.getTime())) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Thời gian sự kiện không hợp lệ.',
      );
    }
    if (endTime < startTime) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Thời gian kết thúc phải sau thời gian bắt đầu.',
      );
    }
    const doc = await createWithinQuota(
      this.events,
      user.id,
      WORKSPACE_LIMITS.events,
      'Chỉ lưu tối đa 500 sự kiện.',
      {
        title: dto.title,
        startTime,
        endTime,
        location: dto.location ?? null,
      },
    );
    return toEventResponse(doc);
  }

  async removeEvent(user: AuthUser, id: string): Promise<void> {
    const result = await this.events.deleteOne({ _id: id, userId: user.id }).exec();
    if (!result.deletedCount) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy sự kiện.');
    }
  }
}
