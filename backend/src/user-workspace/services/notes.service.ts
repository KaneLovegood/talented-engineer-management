import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { NotFoundDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateNoteDto, UpdateNoteDto } from '../dto/note.dto';
import { type EmbeddedUserNote, UserWorkspaceEntity } from '../schemas/user-workspace.schema';
import { type NoteResponse, WORKSPACE_LIMITS } from '../user-workspace.types';
import { appendWorkspaceItem, removeWorkspaceItem } from './workspace-store';

function toNoteResponse(doc: EmbeddedUserNote): NoteResponse {
  return {
    id: doc._id,
    title: doc.title,
    content: doc.content,
    color: doc.color,
    isPinned: doc.isPinned,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

@Injectable()
export class NotesService {
  constructor(
    @InjectModel(UserWorkspaceEntity.name)
    private readonly workspaces: Model<UserWorkspaceEntity>,
  ) {}

  async list(user: AuthUser): Promise<NoteResponse[]> {
    const workspace = await this.workspaces
      .findOne({ userId: user.id })
      .select('notes')
      .lean()
      .exec();

    return [...(workspace?.notes ?? [])]
      .sort(
        (a, b) =>
          Number(b.isPinned) - Number(a.isPinned) ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, WORKSPACE_LIMITS.notes)
      .map(toNoteResponse);
  }

  async create(user: AuthUser, dto: CreateNoteDto): Promise<NoteResponse> {
    const now = new Date();
    const item: EmbeddedUserNote = {
      _id: uuidv7(),
      title: (dto.title ?? '').trim(),
      content: dto.content.trim(),
      color: dto.color ?? 'default',
      isPinned: dto.isPinned ?? false,
      createdAt: now,
      updatedAt: now,
    };

    await appendWorkspaceItem(
      this.workspaces,
      user.id,
      'notes',
      WORKSPACE_LIMITS.notes,
      'Chỉ lưu tối đa 200 ghi chú.',
      item,
    );

    return toNoteResponse(item);
  }

  async update(user: AuthUser, id: string, dto: UpdateNoteDto): Promise<NoteResponse> {
    const changes: Record<string, unknown> = {
      'notes.$.updatedAt': new Date(),
    };
    if (dto.title !== undefined) {
      changes['notes.$.title'] = dto.title.trim();
    }
    if (dto.content !== undefined) {
      changes['notes.$.content'] = dto.content.trim();
    }
    if (dto.color !== undefined) {
      changes['notes.$.color'] = dto.color;
    }
    if (dto.isPinned !== undefined) {
      changes['notes.$.isPinned'] = dto.isPinned;
    }

    const workspace = await this.workspaces
      .findOneAndUpdate(
        { userId: user.id, 'notes._id': id },
        { $set: changes },
        {
          projection: { notes: { $elemMatch: { _id: id } } },
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .lean()
      .exec();

    const doc = workspace?.notes?.[0];
    if (!doc) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy ghi chú.');
    }
    return toNoteResponse(doc);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    await removeWorkspaceItem(this.workspaces, user.id, 'notes', id, 'Không tìm thấy ghi chú.');
  }
}
