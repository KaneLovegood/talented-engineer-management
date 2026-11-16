import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateTaskDto, UpdateTaskDto } from '../dto/task.dto';
import { UserTaskEntity } from '../schemas/user-task.schema';
import { type TaskResponse, WORKSPACE_LIMITS } from '../user-workspace.types';
import { createWithinQuota } from './workspace-quota';

function toTaskResponse(doc: UserTaskEntity): TaskResponse {
  return {
    id: doc._id,
    title: doc.title,
    dueDate: doc.dueDate?.toISOString() ?? null,
    isCompleted: doc.isCompleted,
    completedAt: doc.completedAt?.toISOString() ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

@Injectable()
export class TasksService {
  constructor(@InjectModel(UserTaskEntity.name) private readonly tasks: Model<UserTaskEntity>) {}

  async list(user: AuthUser): Promise<TaskResponse[]> {
    const docs = await this.tasks
      .find({ userId: user.id })
      .sort({ isCompleted: 1, dueDate: 1, createdAt: 1 })
      .limit(WORKSPACE_LIMITS.tasks)
      .lean()
      .exec();
    return docs.map(toTaskResponse);
  }

  async create(user: AuthUser, dto: CreateTaskDto): Promise<TaskResponse> {
    const doc = await createWithinQuota(
      this.tasks,
      user.id,
      WORKSPACE_LIMITS.tasks,
      'Chỉ lưu tối đa 500 nhiệm vụ.',
      {
        title: dto.title,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        isCompleted: false,
        completedAt: null,
      },
    );
    return toTaskResponse(doc);
  }

  async update(user: AuthUser, id: string, dto: UpdateTaskDto): Promise<TaskResponse> {
    const changes: Partial<UserTaskEntity> = {};
    if (dto.title !== undefined) {
      changes.title = dto.title;
    }
    if (dto.dueDate !== undefined) {
      changes.dueDate = dto.dueDate === null ? null : new Date(dto.dueDate);
    }
    if (dto.isCompleted !== undefined) {
      changes.isCompleted = dto.isCompleted;
      changes.completedAt = dto.isCompleted ? new Date() : null;
    }
    const doc = await this.tasks
      .findOneAndUpdate(
        { _id: id, userId: user.id },
        { $set: changes },
        { new: true, runValidators: true },
      )
      .lean()
      .exec();
    if (!doc) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy nhiệm vụ.');
    }
    return toTaskResponse(doc);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const result = await this.tasks.deleteOne({ _id: id, userId: user.id }).exec();
    if (!result.deletedCount) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy nhiệm vụ.');
    }
  }
}
