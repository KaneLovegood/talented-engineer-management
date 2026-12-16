import {
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../../src/common/errors/domain.error';
import { TasksService } from '../../../../src/user-workspace/services/tasks.service';
import { modelMock, now, query, user } from '../../../helpers/workspace';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('TasksService', () => {
  const doc = {
    _id: 't1',
    title: 'Nộp hồ sơ',
    dueDate: null,
    isCompleted: false,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  let workspaces: ReturnType<typeof modelMock>;
  let service: TasksService;

  beforeEach(() => {
    workspaces = modelMock();
    service = new TasksService(workspaces as never);
    workspaces.findOneAndUpdate.mockReturnValue(query({ _id: 'w1', tasks: [doc] }));
  });

  it('sets completedAt when a task is completed', async () => {
    await service.update(user, 't1', { isCompleted: true });
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'tasks._id': 't1' },
      {
        $set: {
          'tasks.$.isCompleted': true,
          'tasks.$.completedAt': expect.any(Date),
          'tasks.$.updatedAt': expect.any(Date),
        },
      },
      {
        returnDocument: 'after',
        projection: { tasks: { $elemMatch: { _id: 't1' } } },
        runValidators: true,
      },
    );
  });

  it('clears completedAt when a task is reopened', async () => {
    await service.update(user, 't1', { isCompleted: false });
    expect(workspaces.findOneAndUpdate.mock.calls[0][1]).toEqual({
      $set: {
        'tasks.$.isCompleted': false,
        'tasks.$.completedAt': null,
        'tasks.$.updatedAt': expect.any(Date),
      },
    });
  });

  it('clears dueDate explicitly without changing completion', async () => {
    await service.update(user, 't1', { dueDate: null });
    expect(workspaces.findOneAndUpdate.mock.calls[0][1]).toEqual({
      $set: {
        'tasks.$.dueDate': null,
        'tasks.$.updatedAt': expect.any(Date),
      },
    });
  });

  it('creates an incomplete owned task inside user_workspaces and serializes dates', async () => {
    const res = await service.create(user, { title: doc.title, dueDate: now.toISOString() });
    expect(res).toEqual({
      id: 'workspace-id',
      title: doc.title,
      dueDate: now.toISOString(),
      isCompleted: false,
      completedAt: null,
      createdAt: expect.any(String),
    });
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'tasks.499': { $exists: false } },
      { $push: { tasks: expect.objectContaining({ _id: 'workspace-id', dueDate: now }) } },
      { returnDocument: 'after', projection: { _id: 1 }, runValidators: true },
    );
  });

  it('lists only owned tasks sorted by completion, due date and creation order', async () => {
    const later = new Date(now.getTime() + 60_000);
    workspaces.findOne.mockReturnValue(
      query({
        tasks: [
          { ...doc, _id: 't-done', isCompleted: true, createdAt: now },
          { ...doc, _id: 't-due', dueDate: later, createdAt: now },
          { ...doc, _id: 't-nodue', dueDate: null, createdAt: now },
        ],
      }),
    );
    const items = await service.list(user);
    expect(items.map((item) => item.id)).toEqual(['t-nodue', 't-due', 't-done']);
    expect(workspaces.findOne).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('rejects creating beyond 500 tasks', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query(null));
    await expect(service.create(user, { title: 'x' })).rejects.toBeInstanceOf(
      ValidationDomainError,
    );
  });

  it("rejects other user's task on update and delete", async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query(null));
    workspaces.updateOne.mockReturnValue(query({ modifiedCount: 0 }));
    await expect(service.update(user, 't1', { title: 'x' })).rejects.toBeInstanceOf(
      NotFoundDomainError,
    );
    await expect(service.remove(user, 't1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(workspaces.findOneAndUpdate.mock.calls[0][0]).toEqual({
      userId: 'u1',
      'tasks._id': 't1',
    });
    expect(workspaces.updateOne).toHaveBeenCalledWith(
      { userId: 'u1', 'tasks._id': 't1' },
      { $pull: { tasks: { _id: 't1' } } },
    );
  });
});
