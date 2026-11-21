import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { ApplicationEntity } from '../../achievements/schemas/application.schema';
import { EvaluationCycleEntity } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import { ProgramEnrollmentEntity } from '../../enrollments/schemas/program-enrollment.schema';
import { ProgramEntity } from '../../programs/schemas/program.schema';
import type { CreateEventDto, UpdateEventDto } from '../dto/calendar.dto';
import { UserEventEntity } from '../schemas/user-event.schema';
import { UserTaskEntity } from '../schemas/user-task.schema';
import {
  type CalendarItemResponse,
  type CalendarMilestoneType,
  WORKSPACE_LIMITS,
} from '../user-workspace.types';
import { resolveUserCycleFilter } from './calendar-scope';
import { createWithinQuota } from './workspace-quota';

const MILESTONES: ReadonlyArray<
  readonly [
    'applicationStartAt' | 'applicationEndAt' | 'reviewStartAt' | 'reviewEndAt' | 'publishedAt',
    string,
    CalendarMilestoneType,
  ]
> = [
  ['applicationStartAt', 'Mở nhận hồ sơ', 'APPLICATION_START'],
  ['applicationEndAt', 'Hạn nộp hồ sơ', 'APPLICATION_END'],
  ['reviewStartAt', 'Bắt đầu xét duyệt', 'REVIEW_START'],
  ['reviewEndAt', 'Kết thúc xét duyệt', 'REVIEW_END'],
  ['publishedAt', 'Công bố kết quả', 'PUBLISHED'],
];

function toEventResponse(doc: UserEventEntity): CalendarItemResponse {
  return {
    id: doc._id,
    source: 'PERSONAL',
    title: doc.title,
    startTime: doc.startTime.toISOString(),
    endTime: doc.endTime.toISOString(),
    location: doc.location ?? null,
    cycleId: null,
    programId: null,
    programName: null,
    taskId: null,
    isCompleted: null,
    milestoneType: null,
    cycleStatus: null,
  };
}

function toTaskCalendarResponse(doc: UserTaskEntity): CalendarItemResponse | null {
  if (!doc.dueDate) {
    return null;
  }
  const dueIso = doc.dueDate.toISOString();
  return {
    id: `task:${doc._id}`,
    source: 'TASK',
    title: doc.title,
    startTime: dueIso,
    endTime: dueIso,
    location: null,
    cycleId: null,
    programId: null,
    programName: null,
    taskId: doc._id,
    isCompleted: doc.isCompleted,
    milestoneType: null,
    cycleStatus: null,
  };
}

@Injectable()
export class CalendarService {
  constructor(
    @InjectModel(UserEventEntity.name) private readonly events: Model<UserEventEntity>,
    @InjectModel(EvaluationCycleEntity.name) private readonly cycles: Model<EvaluationCycleEntity>,
    @InjectModel(UserTaskEntity.name) private readonly tasks: Model<UserTaskEntity>,
    @InjectModel(ProgramEntity.name) private readonly programs: Model<ProgramEntity>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollments: Model<ProgramEnrollmentEntity>,
    @InjectModel(ApplicationEntity.name)
    private readonly applications: Model<ApplicationEntity>,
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

    const [events, tasks, milestones] = await Promise.all([
      this.events
        .find({ userId: user.id, startTime: { $lt: to }, endTime: { $gte: from } })
        .sort({ startTime: 1 })
        .limit(WORKSPACE_LIMITS.events)
        .lean()
        .exec(),
      this.tasks
        .find({ userId: user.id, dueDate: { $gte: from, $lte: to } })
        .sort({ dueDate: 1, createdAt: 1 })
        .limit(WORKSPACE_LIMITS.tasks)
        .lean()
        .exec(),
      this.listCycleMilestones(user, from, to),
    ]);

    const taskItems = tasks
      .map(toTaskCalendarResponse)
      .filter((item): item is CalendarItemResponse => item !== null);

    return [...events.map(toEventResponse), ...taskItems, ...milestones].sort(
      (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime),
    );
  }

  async listCycleMilestones(user: AuthUser, from: Date, to: Date): Promise<CalendarItemResponse[]> {
    const { filter: scopeFilter, programNameById } = await resolveUserCycleFilter(user, {
      programs: this.programs,
      enrollments: this.enrollments,
      applications: this.applications,
    });

    if (!scopeFilter) {
      return [];
    }

    const dateRangeClause = {
      $or: MILESTONES.map(([field]) => ({ [field]: { $gte: from, $lte: to } })),
    };

    const queryFilter: Record<string, unknown> = scopeFilter.$or
      ? { deletedAt: null, $and: [scopeFilter, dateRangeClause] }
      : { deletedAt: null, ...scopeFilter, ...dateRangeClause };

    const cycles = await this.cycles
      .find(queryFilter)
      .select(
        'name programId status applicationStartAt applicationEndAt reviewStartAt reviewEndAt publishedAt',
      )
      .lean()
      .exec();

    const missingProgramIds = Array.from(
      new Set(
        cycles
          .map((cycle) => cycle.programId)
          .filter((id): id is string => Boolean(id) && !programNameById.has(id)),
      ),
    );

    if (missingProgramIds.length > 0) {
      const extraPrograms = await this.programs
        .find({ _id: { $in: missingProgramIds } })
        .select('_id name')
        .lean()
        .exec();
      for (const program of extraPrograms) {
        if (program.name) {
          programNameById.set(String(program._id), program.name);
        }
      }
    }

    const items: CalendarItemResponse[] = [];
    for (const cycle of cycles) {
      const programId = cycle.programId ?? null;
      const programName = programId ? (programNameById.get(programId) ?? null) : null;
      const cycleStatus = cycle.status ?? null;

      for (const [field, label, milestoneType] of MILESTONES) {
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
          programId,
          programName,
          taskId: null,
          isCompleted: null,
          milestoneType,
          cycleStatus,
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

  async updateEvent(
    user: AuthUser,
    id: string,
    dto: UpdateEventDto,
  ): Promise<CalendarItemResponse> {
    const existing = await this.events.findOne({ _id: id, userId: user.id }).lean().exec();
    if (!existing) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy sự kiện.');
    }

    const nextStart = dto.startTime !== undefined ? new Date(dto.startTime) : existing.startTime;
    const nextEnd = dto.endTime !== undefined ? new Date(dto.endTime) : existing.endTime;

    if (!Number.isFinite(nextStart.getTime()) || !Number.isFinite(nextEnd.getTime())) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Thời gian sự kiện không hợp lệ.',
      );
    }
    if (nextEnd < nextStart) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Thời gian kết thúc phải sau thời gian bắt đầu.',
      );
    }

    const changes: Partial<UserEventEntity> = {};
    if (dto.title !== undefined) {
      changes.title = dto.title;
    }
    if (dto.startTime !== undefined) {
      changes.startTime = nextStart;
    }
    if (dto.endTime !== undefined) {
      changes.endTime = nextEnd;
    }
    if (dto.location !== undefined) {
      changes.location = dto.location ?? null;
    }

    const updated = await this.events
      .findOneAndUpdate(
        { _id: id, userId: user.id },
        { $set: changes },
        { new: true, runValidators: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy sự kiện.');
    }
    return toEventResponse(updated);
  }

  async removeEvent(user: AuthUser, id: string): Promise<void> {
    const result = await this.events.deleteOne({ _id: id, userId: user.id }).exec();
    if (!result.deletedCount) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy sự kiện.');
    }
  }
}
