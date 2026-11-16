import { modelMock, now, query, user } from '../../../test/helpers/workspace';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { NotesService } from './notes.service';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('NotesService', () => {
  const doc = {
    _id: 'n1',
    userId: user.id,
    title: '',
    content: 'Họp KSTN',
    color: 'default',
    isPinned: false,
    createdAt: now,
    updatedAt: now,
  };
  let model: ReturnType<typeof modelMock>;
  let service: NotesService;

  beforeEach(() => {
    model = modelMock();
    service = new NotesService(model as never);
  });

  it('lists only the current user notes, pinned first then newest', async () => {
    const result = query([doc]);
    model.find.mockReturnValue(result);
    expect(await service.list(user)).toEqual([
      {
        id: 'n1',
        title: '',
        content: 'Họp KSTN',
        color: 'default',
        isPinned: false,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ]);
    expect(model.find).toHaveBeenCalledWith({ userId: 'u1' });
    expect(result.sort).toHaveBeenCalledWith({ isPinned: -1, updatedAt: -1 });
    expect(result.limit).toHaveBeenCalledWith(200);
  });

  it('creates a note owned by the current user', async () => {
    model.create.mockResolvedValue(doc);
    expect(await service.create(user, { content: doc.content })).toMatchObject({ id: 'n1' });
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', content: doc.content }),
    );
  });

  it('rejects creating beyond 200 notes', async () => {
    model.countDocuments.mockReturnValue(query(200));
    await expect(service.create(user, { content: 'x' })).rejects.toBeInstanceOf(
      ValidationDomainError,
    );
    expect(model.create).not.toHaveBeenCalled();
  });

  it("rejects other user's note on update", async () => {
    await expect(service.update(user, 'n1', { content: 'x' })).rejects.toBeInstanceOf(
      NotFoundDomainError,
    );
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'n1', userId: 'u1' },
      { $set: { content: 'x' } },
      { new: true, runValidators: true },
    );
  });

  it("rejects other user's note on delete", async () => {
    await expect(service.remove(user, 'n1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(model.deleteOne).toHaveBeenCalledWith({ _id: 'n1', userId: 'u1' });
  });

  it('updates only explicitly supplied fields and returns the saved note', async () => {
    model.findOneAndUpdate.mockReturnValue(query({ ...doc, isPinned: true }));
    expect(await service.update(user, 'n1', { isPinned: true })).toMatchObject({ isPinned: true });
    expect(model.findOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { isPinned: true } });
  });

  it('deletes an owned note without a response body', async () => {
    model.deleteOne.mockReturnValue(query({ deletedCount: 1 }));
    await expect(service.remove(user, 'n1')).resolves.toBeUndefined();
  });
});
