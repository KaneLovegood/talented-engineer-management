import type { AuthUser } from '../../src/auth/auth.types';

export const user = { id: 'u1' } as AuthUser;
export const now = new Date('2026-11-16T09:00:00.000Z');

export function query<T>(value: T) {
  return {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(value),
  };
}

export function modelMock() {
  return {
    init: jest.fn().mockResolvedValue(undefined),
    find: jest.fn().mockReturnValue(query([])),
    findOne: jest.fn().mockReturnValue(query(null)),
    countDocuments: jest.fn().mockReturnValue(query(0)),
    create: jest.fn(),
    updateOne: jest.fn().mockReturnValue(query({ modifiedCount: 0 })),
    findOneAndUpdate: jest.fn().mockReturnValue(query(null)),
    deleteOne: jest.fn().mockReturnValue(query({ deletedCount: 0 })),
  };
}
