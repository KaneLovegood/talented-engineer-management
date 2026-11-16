import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateNoteDto, UpdateNoteDto } from '../dto/note.dto';
import { UserNoteEntity } from '../schemas/user-note.schema';
import { type NoteResponse, WORKSPACE_LIMITS } from '../user-workspace.types';
import { createWithinQuota } from './workspace-quota';

function toNoteResponse(doc: UserNoteEntity): NoteResponse {
  return {
    id: doc._id,
    title: doc.title,
    content: doc.content,
    color: doc.color,
    isPinned: doc.isPinned,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

@Injectable()
export class NotesService {
  constructor(@InjectModel(UserNoteEntity.name) private readonly notes: Model<UserNoteEntity>) {}

  async list(user: AuthUser): Promise<NoteResponse[]> {
    const docs = await this.notes
      .find({ userId: user.id })
      .sort({ isPinned: -1, updatedAt: -1 })
      .limit(WORKSPACE_LIMITS.notes)
      .lean()
      .exec();
    return docs.map(toNoteResponse);
  }

  async create(user: AuthUser, dto: CreateNoteDto): Promise<NoteResponse> {
    const doc = await createWithinQuota(
      this.notes,
      user.id,
      WORKSPACE_LIMITS.notes,
      'Chỉ lưu tối đa 200 ghi chú.',
      {
        title: dto.title ?? '',
        content: dto.content,
        color: dto.color ?? 'default',
        isPinned: dto.isPinned ?? false,
      },
    );
    return toNoteResponse(doc);
  }

  async update(user: AuthUser, id: string, dto: UpdateNoteDto): Promise<NoteResponse> {
    const changes: Partial<UserNoteEntity> = {};
    if (dto.title !== undefined) {
      changes.title = dto.title;
    }
    if (dto.content !== undefined) {
      changes.content = dto.content;
    }
    if (dto.color !== undefined) {
      changes.color = dto.color;
    }
    if (dto.isPinned !== undefined) {
      changes.isPinned = dto.isPinned;
    }
    const doc = await this.notes
      .findOneAndUpdate(
        { _id: id, userId: user.id },
        { $set: changes },
        { new: true, runValidators: true },
      )
      .lean()
      .exec();
    if (!doc) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy ghi chú.');
    }
    return toNoteResponse(doc);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const result = await this.notes.deleteOne({ _id: id, userId: user.id }).exec();
    if (!result.deletedCount) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy ghi chú.');
    }
  }
}
