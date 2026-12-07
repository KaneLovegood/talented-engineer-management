import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateTaskDto, UpdateTaskDto } from '../dto/task.dto';
import { type EmbeddedUserTask, UserWorkspaceEntity } from '../schemas/user-workspace.schema';
import { type TaskResponse, WORKSPACE_LIMITS } from '../user-workspace.types';
import { WorkflowTasksService } from './workflow-tasks.service';
import { appendWorkspaceItem, removeWorkspaceItem } from './workspace-store';

function toTaskResponse(doc: EmbeddedUserTask): TaskResponse {
  return {
    id: doc._id,
    title: doc.title,
    dueDate: doc.dueDate ? new Date(doc.dueDate).toISOString() : null,
    isCompleted: doc.isCompleted,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function compareTasks(a: EmbeddedUserTask, b: EmbeddedUserTask): number {
  if (a.isCompleted !== b.isCompleted) {
    return Number(a.isCompleted) - Number(b.isCompleted);
  }
  const aDue = a.dueDate ? new Date(a.dueDate).getTime() : -Infinity;
  const bDue = b.dueDate ? new Date(b.dueDate).getTime() : -Infinity;
  if (aDue !== bDue) {
    return aDue - bDue;
  }
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(UserWorkspaceEntity.name)
    private readonly workspaces: Model<UserWorkspaceEntity>,
    @Optional()
    private readonly workflowTasks?: WorkflowTasksService,
  ) {}

  async list(user: AuthUser): Promise<TaskResponse[]> {
    const [workspace, derivedWorkflowTasks] = await Promise.all([
      this.workspaces.findOne({ userId: user.id }).select('tasks').lean().exec(),
      this.workflowTasks ? this.workflowTasks.listForUser(user) : Promise.resolve([]),
    ]);

    const personalTasks = [...(workspace?.tasks ?? [])]
      .sort(compareTasks)
      .slice(0, WORKSPACE_LIMITS.tasks)
      .map(toTaskResponse);

    if (derivedWorkflowTasks.length === 0) {
      return personalTasks;
    }
    return [...derivedWorkflowTasks, ...personalTasks];
  }

  async create(user: AuthUser, dto: CreateTaskDto): Promise<TaskResponse> {
    const now = new Date();
    const item: EmbeddedUserTask = {
      _id: uuidv7(),
      title: dto.title.trim(),
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      isCompleted: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await appendWorkspaceItem(
      this.workspaces,
      user.id,
      'tasks',
      WORKSPACE_LIMITS.tasks,
      'Chỉ lưu tối đa 500 nhiệm vụ.',
      item,
    );

    return toTaskResponse(item);
  }

  async update(user: AuthUser, id: string, dto: UpdateTaskDto): Promise<TaskResponse> {
    const changes: Record<string, unknown> = {
      'tasks.$.updatedAt': new Date(),
    };
    if (dto.title !== undefined) {
      changes['tasks.$.title'] = dto.title.trim();
    }
    if (dto.dueDate !== undefined) {
      changes['tasks.$.dueDate'] = dto.dueDate === null ? null : new Date(dto.dueDate);
    }
    if (dto.isCompleted !== undefined) {
      changes['tasks.$.isCompleted'] = dto.isCompleted;
      changes['tasks.$.completedAt'] = dto.isCompleted ? new Date() : null;
    }

    const workspace = await this.workspaces
      .findOneAndUpdate(
        { userId: user.id, 'tasks._id': id },
        { $set: changes },
        {
          projection: { tasks: { $elemMatch: { _id: id } } },
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .lean()
      .exec();

    const doc = workspace?.tasks?.[0];
    if (!doc) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy nhiệm vụ.');
    }
    return toTaskResponse(doc);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    await removeWorkspaceItem(this.workspaces, user.id, 'tasks', id, 'Không tìm thấy nhiệm vụ.');
  }
}
