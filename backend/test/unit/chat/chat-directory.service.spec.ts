import { Types } from 'mongoose';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ChatDirectoryService } from '../../../src/chat/chat-directory.service';
import { query } from '../../helpers/workspace';

const student = {
  _id: new Types.ObjectId(),
  role: 'STUDENT',
  status: 'ACTIVE',
  programIds: [],
  name: 'Sinh viên',
  institutionalEmail: 'sv@iuh.edu.vn',
};
const teacher = {
  ...student,
  _id: new Types.ObjectId(),
  role: 'KSTN_PROGRAM_COORDINATOR',
  programIds: ['program-1'],
};
const user = { id: student._id.toString() } as AuthUser;

describe('ChatDirectoryService assignment policy', () => {
  const users = { findById: jest.fn(), find: jest.fn() };
  const enrollments = { distinct: jest.fn() };
  const programs = { find: jest.fn() };
  const service = new ChatDirectoryService(users as never, enrollments as never, programs as never);

  beforeEach(() => {
    jest.resetAllMocks();
    users.findById.mockImplementation((id: string) => query(id === user.id ? student : teacher));
    users.find.mockReturnValue(query([teacher]));
    enrollments.distinct.mockReturnValue(query(['program-1']));
    programs.find.mockReturnValue(query([{ _id: 'program-1', name: 'Kỹ thuật phần mềm K21' }]));
  });

  it('lists only active coordinators assigned to active student enrollments', async () => {
    const peers = await service.list(user);
    expect(enrollments.distinct).toHaveBeenCalledWith('programId', {
      studentId: user.id,
      status: 'ACTIVE',
    });
    expect(users.find).toHaveBeenCalledWith({
      status: 'ACTIVE',
      role: 'KSTN_PROGRAM_COORDINATOR',
      programIds: { $in: ['program-1'] },
    });
    expect(peers[0]).toMatchObject({ canMessage: true, programNames: ['Kỹ thuật phần mềm K21'] });
  });

  it('allows both directions between an enrolled student and the assigned coordinator', async () => {
    expect((await service.requireRecipient(user, teacher._id.toString())).canMessage).toBe(true);
    expect(
      (await service.requireRecipient({ id: teacher._id.toString() } as AuthUser, user.id))
        .canMessage,
    ).toBe(true);
  });

  it('rejects unrelated coordinators and former enrollments', async () => {
    enrollments.distinct.mockReturnValue(query(['program-2']));
    await expect(service.requireRecipient(user, teacher._id.toString())).rejects.toThrow();
    enrollments.distinct.mockReturnValue(query([]));
    await expect(service.requireRecipient(user, teacher._id.toString())).rejects.toThrow();
  });

  it('rejects disabled accounts and student-to-student messages', async () => {
    users.findById.mockImplementation((id: string) =>
      query(id === user.id ? student : { ...teacher, status: 'DISABLED' }),
    );
    await expect(service.requireRecipient(user, teacher._id.toString())).rejects.toThrow();
    users.findById.mockImplementation((id: string) =>
      query(id === user.id ? student : { ...teacher, role: 'STUDENT' }),
    );
    await expect(service.requireRecipient(user, teacher._id.toString())).rejects.toThrow();
  });

  it('rejects self chat and malformed account IDs', async () => {
    await expect(service.peer(user, user.id)).rejects.toThrow();
    await expect(service.peer(user, 'not-an-id')).rejects.toThrow();
  });
});
