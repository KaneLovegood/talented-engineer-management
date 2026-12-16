import type { AuthUser } from '../../../src/auth/auth.types';
import { NotificationsService } from '../../../src/notifications/notifications.service';

jest.mock('uuid', () => ({ v7: () => 'notification-id-123' }));

const mockNotificationModel = () => ({
  create: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  updateOne: jest.fn(),
  updateMany: jest.fn(),
  deleteOne: jest.fn(),
  deleteMany: jest.fn(),
});

const mockAuthUserModel = () => ({
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
});

const mockApplicationModel = () => ({
  findById: jest.fn(),
});

const mockCycleModel = () => ({
  findById: jest.fn(),
});

const mockProgramModel = () => ({
  findById: jest.fn(),
});

const mockEnrollmentModel = () => ({
  find: jest.fn(),
});

const mockMailerService = () => ({
  sendMail: jest.fn().mockResolvedValue(undefined),
});

const mockAuthEngine = () => ({
  checkAccess: jest.fn().mockResolvedValue(true),
});

function createService(mocks?: {
  notifications?: ReturnType<typeof mockNotificationModel>;
  authUsers?: ReturnType<typeof mockAuthUserModel>;
  applications?: ReturnType<typeof mockApplicationModel>;
  cycles?: ReturnType<typeof mockCycleModel>;
  programs?: ReturnType<typeof mockProgramModel>;
  enrollments?: ReturnType<typeof mockEnrollmentModel>;
  mailer?: ReturnType<typeof mockMailerService>;
  authEngine?: ReturnType<typeof mockAuthEngine>;
}) {
  const notifications = mocks?.notifications ?? mockNotificationModel();
  const authUsers = mocks?.authUsers ?? mockAuthUserModel();
  const applications = mocks?.applications ?? mockApplicationModel();
  const cycles = mocks?.cycles ?? mockCycleModel();
  const programs = mocks?.programs ?? mockProgramModel();
  const enrollments = mocks?.enrollments ?? mockEnrollmentModel();
  const mailer = mocks?.mailer ?? mockMailerService();
  const authEngine = mocks?.authEngine ?? mockAuthEngine();

  const service = new NotificationsService(
    notifications as never,
    authUsers as never,
    applications as never,
    cycles as never,
    programs as never,
    enrollments as never,
    mailer as never,
    authEngine as never,
  );

  return {
    service,
    notifications,
    authUsers,
    applications,
    cycles,
    programs,
    enrollments,
    mailer,
    authEngine,
  };
}

function leanChain(result: unknown) {
  return {
    lean: () => ({
      exec: () => Promise.resolve(result),
    }),
  };
}

function selectChain(result: unknown) {
  return {
    select: () => leanChain(result),
    lean: () => ({ exec: () => Promise.resolve(result) }),
  };
}

describe('NotificationsService', () => {
  describe('subscribe / sendToUser', () => {
    it('delivers messages to subscribed SSE clients', async () => {
      const { service } = createService();

      const stream = service.subscribe('user-1');

      const chunks: string[] = [];
      stream.on('data', (chunk: Buffer) => {
        chunks.push(chunk.toString());
      });

      service.sendToUser('user-1', {
        createdAt: '2026-01-01T00:00:00.000Z',
        data: { cycleId: 'cycle-1' },
        id: 'notif-1',
        message: 'Test message',
        read: false,
        readAt: null,
        title: 'Test Title',
        type: 'CYCLE_OPENED',
      });

      await new Promise((resolve) => setImmediate(resolve));

      expect(chunks[0]).toContain('data:');
      expect(chunks[0]).toContain('notif-1');
      expect(chunks[0]).toContain('Test Title');
    });

    it('does not deliver to users with no SSE connection', () => {
      const { service } = createService();
      expect(() =>
        service.sendToUser('user-not-connected', {
          createdAt: '2026-01-01T00:00:00.000Z',
          data: {},
          id: 'notif-2',
          message: 'Test',
          read: false,
          readAt: null,
          title: 'Test',
          type: 'APPLICATION_SUBMITTED',
        }),
      ).not.toThrow();
    });
  });

  describe('createNotification', () => {
    it('persists and pushes in-app notifications', async () => {
      const { service, notifications, mailer } = createService();
      const savedDoc = {
        _id: 'notif-1',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        data: { cycleId: 'cycle-1' },
        message: 'Test message',
        read: false,
        readAt: null,
        title: 'Test Title',
        type: 'CYCLE_OPENED',
      };
      notifications.create.mockResolvedValue(savedDoc);

      const result = await service.createNotification({
        channel: 'IN_APP',
        data: { cycleId: 'cycle-1' },
        message: 'Test message',
        recipientUserId: 'user-1',
        title: 'Test Title',
        type: 'CYCLE_OPENED',
      });

      expect(notifications.create).toHaveBeenCalled();
      expect(mailer.sendMail).not.toHaveBeenCalled();
      expect(result._id).toBe('notif-1');
    });

    it('sends email for EMAIL/BOTH channels', async () => {
      const { service, notifications, authUsers, mailer } = createService();
      const savedDoc = {
        _id: 'notif-1',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        data: { applicationId: 'app-1' },
        message: 'Test message',
        read: false,
        readAt: null,
        title: 'Test Title',
        type: 'APPLICATION_APPROVED',
      };
      notifications.create.mockResolvedValue(savedDoc);
      authUsers.findById.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve({ email: 'student@example.com' }),
        }),
      });

      await service.createNotification({
        channel: 'BOTH',
        data: { applicationId: 'app-1', score: 8.5, result: 'ADMITTED' },
        message: 'Hồ sơ của bạn đã được duyệt.',
        recipientUserId: 'student-1',
        title: 'Hồ sơ đã được duyệt',
        type: 'APPLICATION_APPROVED',
      });

      expect(mailer.sendMail).toHaveBeenCalled();
      expect(mailer.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'student@example.com',
          subject: 'Hồ sơ đã được duyệt',
        }),
      );
    });

    it('defaults to BOTH channel when channel is omitted', async () => {
      const { service, notifications, authUsers, mailer } = createService();
      const savedDoc = {
        _id: 'notif-def',
        createdAt: new Date(),
        data: {},
        message: 'Default channel message',
        read: false,
        readAt: null,
        title: 'Default Title',
        type: 'CYCLE_OPENED',
      };
      notifications.create.mockResolvedValue(savedDoc);
      authUsers.findById.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve({ institutionalEmail: 'user@example.com' }),
        }),
      });

      await service.createNotification({
        data: {},
        message: 'Default channel message',
        recipientUserId: 'user-def',
        title: 'Default Title',
        type: 'CYCLE_OPENED',
      });

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'BOTH' }),
      );
      expect(mailer.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'user@example.com' }),
      );
    });

    it('skips email when SMTP user has no email', async () => {
      const { service, notifications, authUsers, mailer } = createService();
      const savedDoc = {
        _id: 'notif-1',
        createdAt: new Date(),
        data: {},
        message: 'msg',
        read: false,
        readAt: null,
        title: 'Test',
        type: 'CYCLE_OPENED',
      };
      notifications.create.mockResolvedValue(savedDoc);
      authUsers.findById.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve(null),
        }),
      });

      await service.createNotification({
        channel: 'EMAIL',
        data: {},
        message: 'msg',
        recipientUserId: 'user-1',
        title: 'Test',
        type: 'CYCLE_OPENED',
      });

      expect(mailer.sendMail).not.toHaveBeenCalled();
    });
  });

  describe('notifyCycleOpened', () => {
    it('targets students by faculty/major for ADMISSION cycles', async () => {
      const { service, cycles, programs, authUsers } = createService();

      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          name: 'Đợt 1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'PUBLISHED',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
          facultyCode: 'FIT',
          majorCode: 'SE',
        }),
      );
      authUsers.find.mockReturnValue({
        select: () => ({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'student-1' }, { _id: 'student-2' }]),
          }),
        }),
      });

      await service.notifyCycleOpened('cycle-1');

      expect(authUsers.find).toHaveBeenCalledWith(
        expect.objectContaining({
          facultyCodes: 'FIT',
          majorCodes: 'SE',
          role: 'STUDENT',
        }),
      );
    });

    it('filters ADMISSION cycle notifications to students matching program entryCohortCode', async () => {
      const { service, cycles, programs, authUsers, notifications } = createService();

      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-k21',
          name: 'Xét tuyển đầu vào Năm 1 - Kỹ Sư Tài Năng - Kỹ thuật Phần mềm - K21',
          programId: 'program-k21',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-k21',
          code: 'FIT_SE_K21',
          entryCohortCode: 'K21',
          facultyCode: 'FIT',
          majorCode: 'SE',
          name: 'Kỹ Sư Tài Năng - Kỹ thuật Phần mềm - K21',
        }),
      );
      authUsers.find.mockReturnValue({
        select: () => ({
          lean: () => ({
            exec: () =>
              Promise.resolve([
                {
                  _id: 'student-k18',
                  institutionalCode: '22666191',
                  studentProfile: {
                    className: 'DHKTPM18ATT',
                    cohort: 'K18',
                    studentCode: '22666191',
                  },
                },
                {
                  _id: 'student-k21',
                  institutionalCode: '25670101',
                  studentProfile: {
                    className: 'DHKTPM21A',
                    cohort: 'K21',
                    studentCode: '25670101',
                  },
                },
                {
                  _id: 'student-k21-fallback',
                  institutionalCode: '25670102',
                },
              ]),
          }),
        }),
      });
      notifications.create.mockResolvedValue({
        _id: 'notif-1',
        createdAt: new Date(),
        data: {},
        message: 'ok',
        read: false,
        readAt: null,
        title: 'ok',
        type: 'CYCLE_OPENED',
      });
      authUsers.findById.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve(null),
        }),
      });

      await service.notifyCycleOpened('cycle-k21');

      const notifiedUserIds = notifications.create.mock.calls.map(
        (call: any[]) => call[0].recipientUserId,
      );
      expect(notifiedUserIds).toEqual(['student-k21', 'student-k21-fallback']);
      expect(notifiedUserIds).not.toContain('student-k18');
    });

    it('targets students by program enrollment for PROMOTION cycles', async () => {
      const { service, cycles, programs, authUsers, enrollments } = createService();

      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          name: 'Đợt lên lớp',
          programId: 'program-1',
          type: 'PROMOTION',
          status: 'PUBLISHED',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
          facultyCode: 'FIT',
          majorCode: 'SE',
        }),
      );
      enrollments.find.mockReturnValue({
        select: () => ({
          lean: () => ({
            exec: () => Promise.resolve([{ studentId: 'student-1' }]),
          }),
        }),
      });
      authUsers.find.mockReturnValue({
        select: () => ({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'user-1' }]),
          }),
        }),
      });

      await service.notifyCycleOpened('cycle-1');

      expect(enrollments.find).toHaveBeenCalledWith(
        expect.objectContaining({ programId: 'program-1', status: 'ACTIVE' }),
      );
    });

    it('returns early when cycle not found', async () => {
      const { service, cycles } = createService();
      cycles.findById.mockReturnValue(leanChain(null));

      await service.notifyCycleOpened('cycle-nonexistent');
      expect(cycles.findById).toHaveBeenCalled();
    });
  });

  describe('notifyApplicationSubmitted', () => {
    it('notifies coordinators matching the program scope', async () => {
      const { service, applications, cycles, programs, authUsers } = createService();

      applications.findById.mockReturnValue(
        leanChain({
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
        }),
      );
      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          programId: 'program-1',
          name: 'Đợt 1',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
          facultyCode: 'FIT',
          majorCode: 'SE',
          code: 'KSTN-CNTT-K18',
        }),
      );
      authUsers.find.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve([{ _id: 'coordinator-1', role: 'KSTN_PROGRAM_COORDINATOR' }]),
        }),
      });

      await service.notifyApplicationSubmitted('app-1');

      expect(authUsers.find).toHaveBeenCalledWith(
        expect.objectContaining({
          role: { $in: expect.arrayContaining(['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR']) },
        }),
      );
    });

    it('filters out coordinators who do not have PROGRAM_CYCLE_APPROVE permission (e.g. MAJOR_HEAD)', async () => {
      const { service, applications, cycles, programs, authUsers, authEngine, notifications } =
        createService();

      applications.findById.mockReturnValue(
        leanChain({
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
        }),
      );
      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          programId: 'program-1',
          name: 'Đợt 1',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
          facultyCode: 'FIT',
          majorCode: 'SE',
          code: 'KSTN-CNTT-K18',
        }),
      );
      authUsers.find.mockReturnValue({
        lean: () => ({
          exec: () =>
            Promise.resolve([
              { _id: 'major-head-1', role: 'MAJOR_HEAD' },
              { _id: 'coordinator-1', role: 'KSTN_PROGRAM_COORDINATOR' },
            ]),
        }),
      });

      authEngine.checkAccess.mockImplementation(async (user: { role?: string }) => {
        return user.role === 'KSTN_PROGRAM_COORDINATOR';
      });

      await service.notifyApplicationSubmitted('app-1');

      expect(notifications.create).toHaveBeenCalledTimes(1);
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 'coordinator-1',
        }),
      );
    });
  });

  describe('notifyApplicationApproved', () => {
    it('sends notification to the student user', async () => {
      const { service, applications, cycles, programs, authUsers, notifications } = createService();

      applications.findById.mockReturnValue(
        leanChain({
          _id: 'app-1',
          studentId: 'student-code-1',
          evaluationCycleId: 'cycle-1',
        }),
      );
      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          programId: 'program-1',
          name: 'Đợt 1',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
        }),
      );
      authUsers.findOne.mockReturnValue({
        lean: () => ({
          exec: () =>
            Promise.resolve({
              _id: 'user-1',
              email: 'student@example.com',
            }),
        }),
      });

      await service.notifyApplicationApproved('app-1', 8.5);

      expect(authUsers.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: expect.arrayContaining([{ institutionalCode: 'student-code-1' }]),
          role: 'STUDENT',
        }),
      );
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'IN_APP', type: 'APPLICATION_APPROVED' }),
      );
    });

    it('uses BOTH channel and sends email when sendEmail option is true', async () => {
      const { service, applications, cycles, programs, authUsers, notifications, mailer } =
        createService();

      applications.findById.mockReturnValue(
        leanChain({
          _id: 'app-1',
          studentId: 'student-code-1',
          evaluationCycleId: 'cycle-1',
        }),
      );
      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          programId: 'program-1',
          name: 'Đợt 1',
        }),
      );
      programs.findById.mockReturnValue(
        selectChain({
          _id: 'program-1',
          name: 'KSTN CNTT',
        }),
      );
      authUsers.findOne.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve({ _id: 'user-1', email: 'student@example.com' }),
        }),
      });
      authUsers.findById.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve({ institutionalEmail: 'student@example.com' }),
        }),
      });
      notifications.create.mockResolvedValue({
        _id: 'notif-1',
        type: 'APPLICATION_APPROVED',
        title: 'ok',
        message: 'ok',
      });

      await service.notifyApplicationApproved('app-1', 8.5, { sendEmail: true });

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ channel: 'BOTH', type: 'APPLICATION_APPROVED' }),
      );
      expect(mailer.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'student@example.com' }),
      );
    });

    it('returns silently when student user not found', async () => {
      const { service, applications, authUsers } = createService();

      applications.findById.mockReturnValue(
        leanChain({
          _id: 'app-1',
          studentId: 'unknown-student',
          evaluationCycleId: 'cycle-1',
        }),
      );
      authUsers.findOne.mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve(null),
        }),
      });

      await expect(service.notifyApplicationApproved('app-1', 8.5)).resolves.toBeUndefined();
    });
  });

  describe('listForUser / markRead / markAllRead / getUnreadCount', () => {
    const mockUser: AuthUser = {
      createdAt: null,
      email: 'student@example.com',
      facultyCodes: ['FIT'],
      id: 'user-1',
      institutionalCode: 'student-1',
      majorCodes: ['SE'],
      name: 'Student',
      permissions: [],
      programIds: [],
      roleCodes: ['STUDENT'],
    };

    it('lists notifications for the user sorted by createdAt desc', async () => {
      const { service, notifications } = createService();
      notifications.find.mockReturnValue({
        sort: () => ({
          limit: () => ({
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  {
                    _id: 'n1',
                    createdAt: new Date('2026-01-02'),
                    title: 'A',
                    message: 'msg',
                    data: {},
                    read: false,
                    readAt: null,
                    type: 'CYCLE_OPENED',
                  },
                  {
                    _id: 'n2',
                    createdAt: new Date('2026-01-01'),
                    title: 'B',
                    message: 'msg',
                    data: {},
                    read: true,
                    readAt: new Date(),
                    type: 'APPLICATION_APPROVED',
                  },
                ]),
            }),
          }),
        }),
      });

      const result = await service.listForUser(mockUser);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('n1');
      expect(result[0].read).toBe(false);
    });

    it('marks a notification as read', async () => {
      const { service, notifications } = createService();
      notifications.updateOne = jest.fn().mockResolvedValue({ modified: 1 });

      await service.markRead(mockUser, 'notif-1');
      expect(notifications.updateOne).toHaveBeenCalledWith(
        expect.objectContaining({ _id: 'notif-1', recipientUserId: 'user-1', read: false }),
        expect.objectContaining({ $set: expect.objectContaining({ read: true }) }),
      );
    });

    it('marks all notifications as read', async () => {
      const { service, notifications } = createService();
      notifications.updateMany = jest.fn().mockResolvedValue({ modified: 5 });

      await service.markAllRead(mockUser);
      expect(notifications.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ recipientUserId: 'user-1', read: false }),
        expect.objectContaining({ $set: expect.objectContaining({ read: true }) }),
      );
    });

    it('counts unread notifications', async () => {
      const { service, notifications } = createService();
      notifications.countDocuments.mockResolvedValue(3);

      const count = await service.getUnreadCount(mockUser);
      expect(count).toBe(3);
      expect(notifications.countDocuments).toHaveBeenCalledWith({
        recipientUserId: 'user-1',
        read: false,
      });
    });

    it('deletes a notification', async () => {
      const { service, notifications } = createService();
      notifications.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });

      await service.deleteNotification(mockUser, 'notif-1');
      expect(notifications.deleteOne).toHaveBeenCalledWith({
        _id: 'notif-1',
        recipientUserId: 'user-1',
      });
    });

    it('deletes all notifications for user', async () => {
      const { service, notifications } = createService();
      notifications.deleteMany = jest.fn().mockResolvedValue({ deletedCount: 5 });

      await service.deleteAllNotifications(mockUser);
      expect(notifications.deleteMany).toHaveBeenCalledWith({
        recipientUserId: 'user-1',
      });
    });
  });

  describe('notifyCycleClosedOutcomes', () => {
    it('sends IN_APP promotion retention message for unsubmitted rejected outcomes', async () => {
      const { service, authUsers, cycles, notifications, programs } = createService();
      cycles.findById.mockReturnValue(
        leanChain({
          _id: 'cycle-1',
          name: 'Xét lên lớp năm 2',
          programId: 'prog-1',
          type: 'PROMOTION',
        }),
      );
      programs.findById.mockReturnValue(selectChain({ _id: 'prog-1', name: 'KSTN CNTT' }));
      authUsers.find.mockReturnValue(selectChain([{ _id: 'user-1', institutionalCode: 'sv-1' }]));
      notifications.create.mockResolvedValue({
        _id: 'notif-1',
        createdAt: new Date(),
        toObject: () => ({ _id: 'notif-1' }),
      });

      await service.notifyCycleClosedOutcomes('cycle-1', [
        {
          applicationId: 'app-1',
          reason: 'Không nộp hồ sơ trong thời hạn của đợt xét duyệt',
          studentId: 'sv-1',
        },
      ]);

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: 'IN_APP',
          message: expect.stringContaining('giữ lại lớp hiện tại'),
          recipientUserId: 'user-1',
          type: 'APPLICATION_REJECTED',
        }),
      );
    });
  });
});
