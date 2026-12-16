import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import { AchievementWarehouseService } from '../../../../src/achievements/services/achievement-warehouse.service';
import type { AuthUser } from '../../../../src/auth/auth.types';

interface Item {
  _id: string;
  studentId: string;
  inWarehouse?: boolean;
}
const user = { id: 'student', roleCodes: ['STUDENT'] } as AuthUser;

function harness(count = 0) {
  const items: Item[] = Array.from({ length: count }, (_, i) => ({
    _id: `item-${i}`,
    studentId: user.id,
  }));
  let queue = Promise.resolve();
  const sessions: ClientSession[] = [];
  function newSession() {
    let release: (() => void) | undefined;
    const session = {
      acquire: async () => {
        const previous = queue;
        queue = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
      },
      withTransaction: async (work: () => Promise<void>) => {
        try {
          await work();
        } finally {
          release?.();
        }
      },
      endSession: jest.fn(),
    };
    sessions.push(session as unknown as ClientSession);
    return session;
  }
  const chain = (get: () => unknown) => {
    const q = {
      exec: jest.fn(async () => get()),
      session: jest.fn(),
      lean: jest.fn(),
      select: jest.fn(),
      sort: jest.fn(),
    };
    q.session.mockReturnValue(q);
    q.lean.mockReturnValue(q);
    q.select.mockReturnValue(q);
    q.sort.mockReturnValue(q);
    return q;
  };
  const achievements = {
    countDocuments: jest.fn((filter: { studentId: string }) =>
      chain(
        () =>
          items.filter((x) => x.studentId === filter.studentId && x.inWarehouse !== false).length,
      ),
    ),
    findOne: jest.fn((filter: { _id: string; studentId: string }) =>
      chain(
        () => items.find((x) => x._id === filter._id && x.studentId === filter.studentId) ?? null,
      ),
    ),
    find: jest.fn((filter: { studentId: string }) =>
      chain(() => items.filter((x) => x.studentId === filter.studentId && x.inWarehouse !== false)),
    ),
    updateOne: jest.fn(
      async (
        filter: { _id: string; studentId: string },
        update: { $set: { inWarehouse: boolean } },
      ) => {
        const item = items.find((x) => x._id === filter._id && x.studentId === filter.studentId);
        if (item) {
          Object.assign(item, update.$set);
        }
        return { matchedCount: item ? 1 : 0 };
      },
    ),
  };
  const authUsers = {
    updateOne: jest.fn((_filter, _update, options) => options.session.acquire()),
  };
  const connection = { startSession: jest.fn(async () => newSession()) };
  const responses = {
    getOwnedResponse: jest.fn(async (_studentId, id) => ({ id })),
    listMine: jest.fn(async (owner: AuthUser) =>
      items
        .filter((item) => item.studentId === owner.id && item.inWarehouse !== false)
        .map((item) => ({ id: item._id })),
    ),
  };
  const service = new AchievementWarehouseService(
    achievements as never,
    authUsers as never,
    connection as never,
    responses as never,
  );
  return { service, achievements, authUsers, items, responses, connection, newSession, sessions };
}

describe('AchievementWarehouseService', () => {
  it.each([20, 23])('blocks new storage at %i without deleting legacy records', async (count) => {
    const h = harness(count);
    const session = h.newSession();
    await expect(
      session.withTransaction(() =>
        h.service.assertCapacity(user.id, session as unknown as ClientSession),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.items).toHaveLength(count);
    expect(await h.service.getSummary(user)).toEqual({
      used: count,
      limit: 20,
      remaining: 0,
      canStore: false,
    });
  });

  it('counts legacy warehouse items but excludes application-only declarations', async () => {
    const h = harness(19);
    h.items.push({ _id: 'declaration', studentId: user.id, inWarehouse: false });
    expect(await h.service.getSummary(user)).toEqual({
      used: 19,
      limit: 20,
      remaining: 1,
      canStore: true,
    });
    const session = h.newSession();
    await session.withTransaction(() =>
      h.service.assertCapacity(user.id, session as unknown as ClientSession),
    );
    expect(h.authUsers.updateOne).toHaveBeenCalledWith(
      { _id: user.id },
      { $inc: { submissionLockRevision: 1 } },
      { session },
    );
  });

  it('serializes two competing inserts for the last available place', async () => {
    const h = harness(19);
    const write = async (id: string) => {
      const session = h.newSession();
      await session.withTransaction(async () => {
        await h.service.assertCapacity(user.id, session as unknown as ClientSession);
        await Promise.resolve();
        h.items.push({ _id: id, studentId: user.id, inWarehouse: true });
      });
    };
    const outcomes = await Promise.allSettled([write('a'), write('b')]);
    expect(outcomes.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((x) => x.status === 'rejected')).toHaveLength(1);
    expect(h.items).toHaveLength(20);
  });

  it('stores an owned declaration once and treats repeat storage as idempotent at capacity', async () => {
    const h = harness(19);
    h.items.push({ _id: 'declaration', studentId: user.id, inWarehouse: false });
    await h.service.store(user, 'declaration');
    await h.service.store(user, 'declaration');
    expect(h.achievements.updateOne).toHaveBeenCalledTimes(1);
    expect((await h.service.getSummary(user)).used).toBe(20);
  });

  it('removes only warehouse visibility and releases capacity without destroying source records', async () => {
    const h = harness(20);
    await h.service.remove(user, 'item-0');
    expect(h.items).toHaveLength(20);
    expect(h.items[0].inWarehouse).toBe(false);
    expect((await h.service.getSummary(user)).remaining).toBe(1);
    expect(h.achievements.updateOne).toHaveBeenCalledWith(
      { _id: 'item-0', studentId: user.id },
      { $set: { inWarehouse: false } },
      { session: h.sessions[0] },
    );
  });

  it.each(['store', 'remove'] as const)("does not %s another student's item", async (operation) => {
    const h = harness();
    h.items.push({ _id: 'other', studentId: 'other-student' });
    await expect(h.service[operation](user, 'other')).rejects.toBeInstanceOf(NotFoundException);
    expect(h.achievements.updateOne).not.toHaveBeenCalled();
    expect(h.sessions[0].endSession).toHaveBeenCalled();
  });

  it("lists only the student's active warehouse items", async () => {
    const h = harness(1);
    h.items.push(
      { _id: 'hidden', studentId: user.id, inWarehouse: false },
      { _id: 'other', studentId: 'other-student' },
    );
    expect(await h.service.list(user)).toEqual([{ id: 'item-0' }]);
  });
});
