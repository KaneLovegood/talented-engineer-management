import { modelMock, now, query, user } from '../../../test/helpers/workspace';
import { NotFoundDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { CalendarService } from './calendar.service';

jest.mock('uuid', () => ({ v7: () => 'workspace-id' }));

describe('CalendarService', () => {
  const from = new Date('2026-11-16T00:00:00Z');
  const to = new Date('2026-11-23T00:00:00Z');
  const milestone = new Date('2026-11-20T10:00:00Z');
  let events: ReturnType<typeof modelMock>;
  let cycles: ReturnType<typeof modelMock>;
  let service: CalendarService;

  beforeEach(() => {
    events = modelMock();
    cycles = modelMock();
    service = new CalendarService(events as never, cycles as never);
  });

  it('maps cycle milestones inside the range with Vietnamese labels', async () => {
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'c1',
          name: 'Đợt 1 2026',
          applicationEndAt: milestone,
          applicationStartAt: new Date('2026-11-01'),
          reviewStartAt: new Date('2026-12-01'),
        },
      ]),
    );
    expect(await service.listCycleMilestones(from, to)).toEqual([
      {
        id: 'cycle:c1:applicationEndAt',
        source: 'CYCLE',
        title: 'Hạn nộp hồ sơ · Đợt 1 2026',
        startTime: milestone.toISOString(),
        endTime: milestone.toISOString(),
        location: null,
        cycleId: 'c1',
      },
    ]);
  });

  it('merges personal events and milestones sorted by startTime', async () => {
    events.find.mockReturnValue(
      query([
        {
          _id: 'e1',
          title: 'Họp',
          startTime: now,
          endTime: now,
          location: null,
        },
      ]),
    );
    cycles.find.mockReturnValue(query([{ _id: 'c1', name: 'Đợt', applicationEndAt: milestone }]));
    const result = await service.listRange(user, from, to);
    expect(result.map((item) => item.id)).toEqual(['e1', 'cycle:c1:applicationEndAt']);
    expect(events.find).toHaveBeenCalledWith({
      userId: 'u1',
      startTime: { $lt: to },
      endTime: { $gte: from },
    });
  });

  it('queries only non-deleted IN_PROGRESS/ENDED cycles', async () => {
    await service.listCycleMilestones(from, to);
    expect(cycles.find).toHaveBeenCalledWith(
      expect.objectContaining({
        deletedAt: null,
        status: { $in: ['IN_PROGRESS', 'ENDED'] },
      }),
    );
  });

  it('includes cycle milestones on both boundaries as specified', async () => {
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'c1',
          name: 'Đợt',
          applicationStartAt: from,
          applicationEndAt: to,
        },
      ]),
    );
    expect(await service.listCycleMilestones(from, to)).toHaveLength(2);
  });

  it.each([from, new Date('2026-11-15')])('rejects a range where to <= from (%s)', async (end) => {
    await expect(service.listRange(user, from, end)).rejects.toBeInstanceOf(ValidationDomainError);
    expect(events.find).not.toHaveBeenCalled();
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
    expect(events.create).not.toHaveBeenCalled();
  });

  it('creates a zero-duration personal event owned by the caller', async () => {
    events.create.mockResolvedValue({
      _id: 'e1',
      title: 'x',
      startTime: now,
      endTime: now,
      location: null,
    });
    expect(
      await service.createEvent(user, {
        title: 'x',
        startTime: now.toISOString(),
        endTime: now.toISOString(),
      }),
    ).toMatchObject({ id: 'e1', source: 'PERSONAL', cycleId: null });
    expect(events.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1' }));
  });

  it('rejects creating beyond 500 events', async () => {
    events.countDocuments.mockReturnValue(query(500));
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
    expect(events.deleteOne).toHaveBeenCalledWith({ _id: 'e1', userId: 'u1' });
  });
});
