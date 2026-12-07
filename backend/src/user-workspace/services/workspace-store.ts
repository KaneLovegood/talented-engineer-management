import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { UserWorkspaceEntity } from '../schemas/user-workspace.schema';

export type WorkspaceArrayField = 'tasks' | 'notes' | 'events' | 'contacts';

export async function ensureUserWorkspace(
  workspaces: Model<UserWorkspaceEntity>,
  userId: string,
): Promise<void> {
  try {
    await workspaces
      .updateOne(
        { userId },
        {
          $setOnInsert: {
            _id: uuidv7(),
            userId,
            tasks: [],
            notes: [],
            events: [],
            contacts: [],
          },
        },
        { upsert: true },
      )
      .exec();
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) {
      throw error;
    }
  }
}

export async function appendWorkspaceItem<K extends WorkspaceArrayField>(
  workspaces: Model<UserWorkspaceEntity>,
  userId: string,
  field: K,
  limit: number,
  quotaMessage: string,
  item: UserWorkspaceEntity[K][number],
): Promise<UserWorkspaceEntity[K][number]> {
  await ensureUserWorkspace(workspaces, userId);

  const updated = await workspaces
    .findOneAndUpdate(
      {
        userId,
        [`${field}.${limit - 1}`]: { $exists: false },
      },
      {
        $push: { [field]: item },
      },
      { projection: { _id: 1 }, returnDocument: 'after', runValidators: true },
    )
    .lean()
    .exec();

  if (!updated) {
    throw new ValidationDomainError(ErrorCode.VALIDATION_FAILED, quotaMessage);
  }

  return item;
}

export async function removeWorkspaceItem(
  workspaces: Model<UserWorkspaceEntity>,
  userId: string,
  field: WorkspaceArrayField,
  id: string,
  notFoundMessage: string,
): Promise<void> {
  const result = await workspaces
    .updateOne({ userId, [`${field}._id`]: id }, { $pull: { [field]: { _id: id } } })
    .exec();

  if (!result.modifiedCount) {
    throw new NotFoundDomainError(ErrorCode.NOT_FOUND, notFoundMessage);
  }
}
