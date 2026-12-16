import type { AuthUser } from '../../../../src/auth/auth.types';
import {
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../../src/common/errors/domain.error';
import { CalendarService } from '../../../../src/user-workspace/services/calendar.service';
import { modelMock, now, query, user } from '../../../helpers/workspace';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('CalendarService', () => {
  const from = new Date('2026-11-16T00:00:00Z');
  const to = new Date('2026-11-23T00:00:00Z');
  const milestone = new Date('2026-11-20T10:00:00Z');
  let workspaces: ReturnType<typeof modelMock>;
  let cycles: ReturnType<typeof modelMock>;
  let programs: ReturnType<typeof modelMock>;
  let enrollments: ReturnType<typeof modelMock>;
  let applications: ReturnType<typeof modelMock>;
  let service: CalendarService;

  beforeEach(() => {
    workspaces = modelMock();
    cycles = modelMock();
    programs = modelMock();
    enrollments = modelMock();
    applications = modelMock();
    service = new CalendarService(
      workspaces as never,
      cycles as never,
      programs as never,
      enrollments as never,
      applications as never,
    );
  });

  it('maps cycle milestones inside the range with Vietnamese labels and program metadata', async () => {
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'c1',
          name: 'Đợt 1 2026',
          programId: 'prog-1',
          status: 'IN_PROGRESS',
          applicationEndAt: milestone,
          applicationStartAt: new Date('2026-11-01'),
          reviewStartAt: new Date('2026-12-01'),
          publishedAt: milestone,
        },
      ]),
    );
    programs.find.mockReturnValue(query([{ _id: 'prog-1', name: 'KSTN KTPM' }]));

    expect(await service.listCycleMilestones(user, from, to)).toEqual([
      {
        id: 'cycle:c1:applicationEndAt',
        source: 'CYCLE',
        title: 'Hạn nộp hồ sơ · Đợt 1 2026',
        startTime: milestone.toISOString(),
        endTime: milestone.toISOString(),
        location: null,
        cycleId: 'c1',
        programId: 'prog-1',
        programName: 'KSTN KTPM',
        taskId: null,
        isCompleted: null,
        milestoneType: 'APPLICATION_END',
        cycleStatus: 'IN_PROGRESS',
      },
      {
        id: 'cycle:c1:publishedAt',
        source: 'CYCLE',
        title: 'Công bố kết quả · Đợt 1 2026',
        startTime: milestone.toISOString(),
        endTime: milestone.toISOString(),
        location: null,
        cycleId: 'c1',
        programId: 'prog-1',
        programName: 'KSTN KTPM',
        taskId: null,
        isCompleted: null,
        milestoneType: 'PUBLISHED',
        cycleStatus: 'IN_PROGRESS',
      },
    ]);
  });

  it('merges personal events, task deadlines, and milestones sorted by startTime', async () => {
    const taskDue = new Date('2026-11-18T17:00:00.000Z');
    workspaces.findOne.mockReturnValue(
      query({
        events: [
          {
            _id: 'e1',
            title: 'Họp',
            startTime: now,
            endTime: now,
            location: null,
            createdAt: now,
            updatedAt: now,
          },
          {
            _id: 'e-outside',
            title: 'Ngoài vùng',
            startTime: new Date('2026-10-01T00:00:00Z'),
            endTime: new Date('2026-10-01T01:00:00Z'),
            location: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
        tasks: [
          {
            _id: 't1',
            title: 'Nộp minh chứng IELTS',
            dueDate: taskDue,
            isCompleted: false,
            completedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    );
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'c1',
          name: 'Đợt',
          programId: 'p1',
          status: 'IN_PROGRESS',
          applicationEndAt: milestone,
        },
      ]),
    );

    const result = await service.listRange(user, from, to);
    expect(result.map((item) => item.id)).toEqual(['e1', 'task:t1', 'cycle:c1:applicationEndAt']);
    expect(result[1]).toMatchObject({
      source: 'TASK',
      taskId: 't1',
      isCompleted: false,
    });
    expect(workspaces.findOne).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('scopes cycles for MAJOR_HEAD by majorCodes and allows DRAFT status', async () => {
    const majorHead = {
      id: 'mh-1',
      roleCodes: ['MAJOR_HEAD'],
      majorCodes: ['SE'],
      facultyCodes: [],
      programIds: [],
    } as unknown as AuthUser;

    programs.find.mockReturnValue(query([{ _id: 'prog-se', name: 'KSTN KTPM' }]));
    await service.listCycleMilestones(majorHead, from, to);

    expect(programs.find).toHaveBeenCalledWith({ majorCode: { $in: ['SE'] } });
    expect(cycles.find).toHaveBeenCalledWith(
      expect.objectContaining({
        deletedAt: null,
        programId: { $in: ['prog-se'] },
        status: { $in: ['DRAFT', 'IN_PROGRESS', 'ENDED'] },
      }),
    );
  });

  it('scopes cycles for STUDENT by applications, enrollments, and active recruitment', async () => {
    const student = {
      id: 'stu-1',
      roleCodes: ['STUDENT'],
      majorCodes: ['SE'],
      facultyCodes: ['FIT'],
      programIds: [],
    } as unknown as AuthUser;

    applications.find.mockReturnValue(query([{ evaluationCycleId: 'c-applied' }]));
    enrollments.find.mockReturnValue(query([{ programId: 'p-enrolled' }]));
    programs.find.mockReturnValue(query([{ _id: 'p-open', name: 'KSTN KTPM' }]));

    await service.listCycleMilestones(student, from, to);

    expect(cycles.find).toHaveBeenCalledWith(
      expect.objectContaining({
        deletedAt: null,
        $and: expect.arrayContaining([
          {
            $or: [
              { _id: { $in: ['c-applied'] }, status: { $in: ['IN_PROGRESS', 'ENDED'] } },
              { programId: { $in: ['p-enrolled'] }, status: { $in: ['IN_PROGRESS', 'ENDED'] } },
              {
                programId: { $in: ['p-open'] },
                status: 'IN_PROGRESS',
                type: { $in: ['ADMISSION', 'SUPPLEMENTARY_RECRUITMENT'] },
              },
            ],
          },
        ]),
      }),
    );
  });

  it('includes cycle milestones on both boundaries as specified', async () => {
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'c1',
          name: 'Đợt',
          programId: 'p1',
          status: 'IN_PROGRESS',
          applicationStartAt: from,
          applicationEndAt: to,
        },
      ]),
    );
    expect(await service.listCycleMilestones(user, from, to)).toHaveLength(2);
  });

  it.each([from, new Date('2026-11-15')])('rejects a range where to <= from (%s)', async (end) => {
    await expect(service.listRange(user, from, end)).rejects.toBeInstanceOf(ValidationDomainError);
    expect(workspaces.findOne).not.toHaveBeenCalled();
  });

  it('rejects invalid dates and a range longer than 62 days', async () => {
    await expect(service.listRange(user, from, new Date('invalid'))).rejects.toBeInstanceOf(
      ValidationDomainError,
    );
    await expect(
      service.listRange(user, from, new Date(from.getTime() + 63 * 86400000)),
    ).rejects.toBeInstanceOf(ValidationDomainError);
  });

  it('accepts a range of exactly 62 days', async () => {
    await expect(
      service.listRange(user, from, new Date(from.getTime() + 62 * 86400000)),
    ).resolves.toEqual([]);
  });

  it('rejects an event ending before it starts', async () => {
    await expect(
      service.createEvent(user, {
        title: 'x',
        startTime: to.toISOString(),
        endTime: from.toISOString(),
      }),
    ).rejects.toBeInstanceOf(ValidationDomainError);
    expect(workspaces.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('creates a zero-duration personal event owned by the caller', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query({ _id: 'w1' }));
    expect(
      await service.createEvent(user, {
        title: 'x',
        startTime: now.toISOString(),
        endTime: now.toISOString(),
      }),
    ).toMatchObject({ id: 'workspace-id', source: 'PERSONAL', cycleId: null });
    expect(workspaces.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'u1', 'events.499': { $exists: false } },
      { $push: { events: expect.objectContaining({ title: 'x' }) } },
      { returnDocument: 'after', projection: { _id: 1 }, runValidators: true },
    );
  });

  it('updates a personal event partially and rejects invalid times or missing owner', async () => {
    workspaces.findOne.mockReturnValueOnce(
      query({
        events: [
          {
            _id: 'e1',
            title: 'Cũ',
            startTime: from,
            endTime: to,
            location: 'Phòng A',
          },
        ],
      }),
    );
    workspaces.findOneAndUpdate.mockReturnValueOnce(
      query({
        events: [
          {
            _id: 'e1',
            title: 'Mới',
            startTime: from,
            endTime: to,
            location: null,
          },
        ],
      }),
    );

    const updated = await service.updateEvent(user, 'e1', { title: 'Mới', location: null });
    expect(updated).toMatchObject({ id: 'e1', title: 'Mới', location: null });

    workspaces.findOne.mockReturnValueOnce(
      query({
        events: [
          {
            _id: 'e1',
            title: 'Cũ',
            startTime: to,
            endTime: to,
            location: null,
          },
        ],
      }),
    );
    await expect(
      service.updateEvent(user, 'e1', { endTime: from.toISOString() }),
    ).rejects.toBeInstanceOf(ValidationDomainError);

    workspaces.findOne.mockReturnValueOnce(query(null));
    await expect(service.updateEvent(user, 'other', { title: 'x' })).rejects.toBeInstanceOf(
      NotFoundDomainError,
    );
  });

  it('rejects creating beyond 500 events', async () => {
    workspaces.findOneAndUpdate.mockReturnValue(query(null));
    await expect(
      service.createEvent(user, {
        title: 'x',
        startTime: now.toISOString(),
        endTime: now.toISOString(),
      }),
    ).rejects.toBeInstanceOf(ValidationDomainError);
  });

  it("rejects deleting other user's event", async () => {
    await expect(service.removeEvent(user, 'e1')).rejects.toBeInstanceOf(NotFoundDomainError);
    expect(workspaces.updateOne).toHaveBeenCalledWith(
      { userId: 'u1', 'events._id': 'e1' },
      { $pull: { events: { _id: 'e1' } } },
    );
  });
});
