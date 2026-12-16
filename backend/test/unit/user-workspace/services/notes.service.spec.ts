import {
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../../src/common/errors/domain.error';
import { NotesService } from '../../../../src/user-workspace/services/notes.service';
import { modelMock, now, query, user } from '../../../helpers/workspace';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('NotesService', () => {
  const doc = {
    _id: 'n1',
    title: '',
    content: 'Họp KSTN',
    color: 'default' as const,
    isPinned: false,
    createdAt: now,
    updatedAt: now,
  };
  let workspaces: ReturnType<typeof modelMock>;
  let service: NotesService;

  beforeEach(() => {
    workspaces = modelMock();
    service = new NotesService(workspaces as never);
  });

  it('lists only the current user notes, pinned first then newest', async () => {
    const newer = new Date(now.getTime() + 10_000);
    workspaces.findOne.mockReturnValue(
      query({
        notes: [
          { ...doc, _id: 'n-old', isPinned: false, updatedAt: now },
          { ...doc, _id: 'n-pin', isPinned: true, updatedAt: now },
          { ...doc, _id: 'n-new', isPinned: false, updatedAt: newer },
        ],
      }),
    );
    const items = await service.list(user);
    expect(items.map((item) => item.id)).toEqual(['n-pin', 'n-new', 'n-old']);
    expect(workspaces.findOne).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('creates a note owned by the current user inside user_workspaces', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query({ _id: 'w1' }));
    expect(await service.create(user, { content: doc.content })).toMatchObject({
      id: 'workspace-id',
      content: doc.content,
    });
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'notes.199': { $exists: false } },
      { $push: { notes: expect.objectContaining({ content: doc.content }) } },
      { returnDocument: 'after', projection: { _id: 1 }, runValidators: true },
    );
  });

  it('rejects creating beyond 200 notes', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query(null));
    await expect(service.create(user, { content: 'x' })).rejects.toBeInstanceOf(
      ValidationDomainError,
    );
  });

  it("rejects other user's note on update", async () => {
    await expect(service.update(user, 'n1', { content: 'x' })).rejects.toBeInstanceOf(
      NotFoundDomainError,
    );
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'notes._id': 'n1' },
      { $set: { 'notes.$.content': 'x', 'notes.$.updatedAt': expect.any(Date) } },
      {
        returnDocument: 'after',
        projection: { notes: { $elemMatch: { _id: 'n1' } } },
        runValidators: true,
      },
    );
  });

  it("rejects other user's note on delete", async () => {
    await expect(service.remove(user, 'n1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(workspaces.updateOne).toHaveBeenCalledWith(
      { userId: 'u1', 'notes._id': 'n1' },
      { $pull: { notes: { _id: 'n1' } } },
    );
  });

  it('updates only explicitly supplied fields and returns the saved note', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query({ notes: [{ ...doc, isPinned: true }] }));
    expect(await service.update(user, 'n1', { isPinned: true })).toMatchObject({ isPinned: true });
    expect(workspaces.findOneAndUpdate.mock.calls[0][1]).toEqual({
      $set: { 'notes.$.isPinned': true, 'notes.$.updatedAt': expect.any(Date) },
    });
  });

  it('deletes an owned note without a response body', async () => {
    workspaces.updateOne.mockReturnValue(query({ modifiedCount: 1 }));
    await expect(service.remove(user, 'n1')).resolves.toBeUndefined();
  });
});
