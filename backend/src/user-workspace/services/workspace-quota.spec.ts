import type { Schema } from 'mongoose';

import { modelMock, query } from '../../../test/helpers/workspace';
import { ValidationDomainError } from '../../common/errors/domain.error';
import { UserContactEntity, UserContactSchema } from '../schemas/user-contact.schema';
import { UserEventEntity, UserEventSchema } from '../schemas/user-event.schema';
import { UserNoteEntity, UserNoteSchema } from '../schemas/user-note.schema';
import { UserTaskEntity, UserTaskSchema } from '../schemas/user-task.schema';
import { createWithinQuota } from './workspace-quota';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('Workspace quota', () => {
  it('keeps concurrent creates within the limit and reuses deleted slots', async () => {
    const model = modelMock();
    const records = new Map<number, { userId: string; quotaSlot: number }>();
    model.find.mockImplementation(() => query([...records.values()]));
    model.create.mockImplementation(async (doc: { userId: string; quotaSlot: number }) => {
      if (records.has(doc.quotaSlot)) {
        throw { code: 11000, keyPattern: { userId: 1, quotaSlot: 1 } };
      }
      records.set(doc.quotaSlot, doc);
      return doc;
    });
    const create = () => createWithinQuota(model as never, 'u1', 2, 'Đã đầy.', {});
    const results = await Promise.allSettled([create(), create(), create()]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    const failure = results.find((result) => result.status === 'rejected');
    expect(failure?.status === 'rejected' && failure.reason).toBeInstanceOf(ValidationDomainError);
    expect(records.size).toBe(2);
    records.delete(0);
    await create();
    expect([...records.keys()].sort()).toEqual([0, 1]);
    expect(model.find).toHaveBeenCalledWith({ userId: 'u1' });
    expect(model.init).toHaveBeenCalled();
  });

  it('does not retry unrelated duplicate keys or persistence failures', async () => {
    const model = modelMock();
    const error = { code: 11000, keyPattern: { _id: 1 } };
    model.create.mockRejectedValue(error);
    await expect(createWithinQuota(model as never, 'u1', 2, 'Đã đầy.', {})).rejects.toBe(error);
    expect(model.create).toHaveBeenCalledTimes(1);
  });

  it.each<readonly [unknown, Schema, number]>([
    [UserNoteEntity, UserNoteSchema, 200],
    [UserTaskEntity, UserTaskSchema, 500],
    [UserEventEntity, UserEventSchema, 500],
    [UserContactEntity, UserContactSchema, 200],
  ])('defines bounded unique quota slots for %s', (_entity, schema, limit) => {
    const options = schema.path('quotaSlot').options;
    expect(options).toMatchObject({ required: true, min: 0, max: limit - 1 });
    expect(schema.indexes()).toEqual(
      expect.arrayContaining([
        [{ userId: 1, quotaSlot: 1 }, expect.objectContaining({ unique: true })],
      ]),
    );
    expect(schema.indexes().some(([keys]) => '_id' in keys)).toBe(false);
  });
});
