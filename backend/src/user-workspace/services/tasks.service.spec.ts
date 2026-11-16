import { modelMock, now, query, user } from '../../../test/helpers/workspace';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { TasksService } from './tasks.service';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('TasksService', () => {
  const doc = {
    _id: 't1',
    title: 'Nộp hồ sơ',
    dueDate: null,
    isCompleted: false,
    completedAt: null,
    createdAt: now,
  };
  let model: ReturnType<typeof modelMock>;
  let service: TasksService;

  beforeEach(() => {
    model = modelMock();
    service = new TasksService(model as never);
    model.findOneAndUpdate.mockReturnValue(query(doc));
  });

  it('sets completedAt when a task is completed', async () => {
    await service.update(user, 't1', { isCompleted: true });
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 't1', userId: 'u1' },
      { $set: { isCompleted: true, completedAt: expect.any(Date) } },
      { new: true, runValidators: true },
    );
  });

  it('clears completedAt when a task is reopened', async () => {
    await service.update(user, 't1', { isCompleted: false });
    expect(model.findOneAndUpdate.mock.calls[0][1]).toEqual({
      $set: { isCompleted: false, completedAt: null },
    });
  });

  it('clears dueDate explicitly without changing completion', async () => {
    await service.update(user, 't1', { dueDate: null });
    expect(model.findOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { dueDate: null } });
  });

  it('creates an incomplete owned task and serializes dates', async () => {
    model.create.mockResolvedValue({ ...doc, dueDate: now });
    expect(await service.create(user, { title: doc.title, dueDate: now.toISOString() })).toEqual({
      id: 't1',
      title: doc.title,
      dueDate: now.toISOString(),
      isCompleted: false,
      completedAt: null,
      createdAt: now.toISOString(),
    });
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', dueDate: now }),
    );
  });

  it('lists only owned tasks in completion, due date and creation order', async () => {
    const result = query([doc]);
    model.find.mockReturnValue(result);
    expect(await service.list(user)).toHaveLength(1);
    expect(model.find).toHaveBeenCalledWith({ userId: 'u1' });
    expect(result.sort).toHaveBeenCalledWith({ isCompleted: 1, dueDate: 1, createdAt: 1 });
    expect(result.limit).toHaveBeenCalledWith(500);
  });

  it('rejects creating beyond 500 tasks', async () => {
    model.countDocuments.mockReturnValue(query(500));
    await expect(service.create(user, { title: 'x' })).rejects.toBeInstanceOf(
      ValidationDomainError,
    );
    expect(model.create).not.toHaveBeenCalled();
  });

  it("rejects other user's task on update and delete", async () => {
    model.findOneAndUpdate.mockReturnValue(query(null));
    await expect(service.update(user, 't1', { title: 'x' })).rejects.toBeInstanceOf(
      NotFoundDomainError,
    );
    await expect(service.remove(user, 't1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(model.findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: 't1', userId: 'u1' });
    expect(model.deleteOne).toHaveBeenCalledWith({ _id: 't1', userId: 'u1' });
  });
});
