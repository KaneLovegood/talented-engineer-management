import { ApplicationTransitionHistoryService } from '../../../src/achievements/services/application-transition-history.service';
import { ReviewScoringService } from '../../../src/achievements/services/review-scoring.service';
import { ReviewerApplicationsService } from '../../../src/achievements/services/reviewer-applications.service';
import { ReviewerListEnrichService } from '../../../src/achievements/services/reviewer-list-enrich.service';
import { ReviewerListQueryService } from '../../../src/achievements/services/reviewer-list-query.service';
import { ReviewerScopeService } from '../../../src/achievements/services/reviewer-scope.service';
import type { AuthUser } from '../../../src/auth/auth.types';
import { CLOSED_UNSUBMITTED_DECISION_REASONS } from '../../../src/cycles/cycle-type';
import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

describe('ReviewerApplicationsService list pagination', () => {
  let service: ReviewerApplicationsService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let authUserModel: any;
  let evaluationCycleModel: any;
  let programModel: any;

  const reviewer: AuthUser = {
    createdAt: null,
    email: 'reviewer@example.com',
    facultyCodes: [],
    id: 'reviewer-1',
    institutionalCode: 'reviewer',
    majorCodes: [],
    name: 'Reviewer',
    programIds: ['program-1'],
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
  };

  const systemAdmin: AuthUser = {
    ...reviewer,
    programIds: [],
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
  };

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, authUserModel, evaluationCycleModel, programModel } = mocks);
    const scope = new ReviewerScopeService(
      mocks.evaluationCycleModel as never,
      mocks.applicationModel as never,
      mocks.programModel as never,
      mocks.ruleSetVersionModel as never,
    );
    const listQuery = new ReviewerListQueryService(
      mocks.authUserModel as never,
      mocks.applicationModel as never,
      scope,
    );
    const enrich = new ReviewerListEnrichService(
      mocks.authUserModel as never,
      mocks.evaluationCycleModel as never,
      mocks.programModel as never,
      mocks.facultyModel as never,
      mocks.programEnrollmentModel as never,
      mocks.ruleSetVersionModel as never,
    );
    const scoring = new ReviewScoringService(
      mocks.ruleSetVersionModel as never,
      mocks.applicationModel as never,
    );
    const transitions = new ApplicationTransitionHistoryService(
      mocks.applicationTransitionModel as never,
      mocks.auditModel as never,
    );
    service = new ReviewerApplicationsService(
      mocks.applicationModel as never,
      mocks.evaluationCycleModel as never,
      mocks.authUserModel as never,
      mocks.ruleSetVersionModel as never,
      mocks.achievementTypeModel as never,
      scope,
      listQuery,
      enrich,
      scoring,
      transitions,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not list draft applications for a reviewer draft filter', async () => {
    await expect(
      service.listApplicationsForReviewer(systemAdmin, { status: 'DRAFT' }),
    ).resolves.toEqual([]);
  });

  describe('server-side filter/sort/cursor pagination', () => {
    const makeApp = (id: string, overrides: Record<string, unknown> = {}) => ({
      _id: id,
      evaluationCycleId: 'cycle-1',
      paperReceivedAt: null,
      requiresCriteriaResubmission: false,
      scoreBreakdown: [],
      status: 'PENDING',
      studentId: `student-${id}`,
      submissionMethod: 'ONLINE',
      submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      totalScore: { toString: () => '8' },
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      ...overrides,
    });

    const mockListModels = (options: {
      candidates?: any[];
      docs?: any[];
      limitDocs?: any[];
      total?: number;
      users?: any[];
    }) => {
      const captured: { filter?: any; limit?: number; sort?: any } = {};
      const docs = options.limitDocs ?? options.docs ?? [];
      applicationModel.find = jest.fn().mockImplementation((filter: any) => ({
        lean: () => ({ exec: () => Promise.resolve(docs) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(options.candidates ?? []) }),
        }),
        sort: jest.fn().mockImplementation((sort: any) => ({
          lean: () => ({ exec: () => Promise.resolve(docs) }),
          limit: jest.fn().mockImplementation((limit: number) => {
            captured.filter = filter;
            captured.limit = limit;
            captured.sort = sort;
            return { lean: () => ({ exec: () => Promise.resolve(docs) }) };
          }),
        })),
      }));
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValue({ exec: () => Promise.resolve(options.total ?? docs.length) });
      const users = options.users ?? [];
      authUserModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(users) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(users) }),
          limit: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve(users) }),
          }),
        }),
      });
      evaluationCycleModel.find = jest.fn().mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve([{ _id: 'cycle-1', programId: 'program-1' }]),
        }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
        }),
      });
      programModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([{ _id: 'program-1' }]) }),
      });
      mocks.facultyModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      });
      return captured;
    };

    it('returns a keyset envelope with stable sort when limit is set', async () => {
      const apps = [makeApp('app-1'), makeApp('app-2'), makeApp('app-3')];
      const captured = mockListModels({ docs: apps, total: 3 });
      const users = apps.map((app) => ({
        _id: app.studentId,
        institutionalCode: `MSSV-${app._id}`,
        name: `Student ${app._id}`,
      }));
      authUserModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(users) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(users) }),
          limit: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve(users) }),
          }),
        }),
      });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 2,
      })) as any;

      expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
      expect(captured.limit).toBe(3);
      expect(result.items).toHaveLength(2);
      expect(result.hasMore).toBe(true);
      expect(result.total).toBe(3);
      expect(typeof result.nextCursor).toBe('string');
      expect(result.items[0].studentName).toBe('Student app-1');
    });

    it('maps PENDING decision group to a $nin status filter excluding decided and supplement statuses', async () => {
      const captured = mockListModels({ docs: [], total: 0 });

      await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        decisionGroup: 'PENDING',
        limit: 20,
      });

      expect(captured.filter.status).toEqual({
        $nin: expect.arrayContaining(['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT', 'DRAFT']),
      });
    });

    it('maps DECIDED decision group to include APPROVED, REJECTED, and NEEDS_SUPPLEMENT', async () => {
      const captured = mockListModels({ docs: [], total: 0 });

      await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        decisionGroup: 'DECIDED',
        limit: 20,
      });

      expect(captured.filter.status).toEqual({
        $in: expect.arrayContaining(['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT']),
      });
    });

    it('maps UNSUBMITTED decision group to DRAFT status filter', async () => {
      const captured = mockListModels({ docs: [makeApp('app-1', { status: 'DRAFT' })], total: 1 });

      await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        decisionGroup: 'UNSUBMITTED',
        limit: 20,
      });

      expect(captured.filter.$or).toEqual([
        { status: 'DRAFT' },
        {
          status: 'REJECTED',
          submittedAt: null,
          decisionReason: { $in: [...CLOSED_UNSUBMITTED_DECISION_REASONS] },
        },
      ]);
    });

    it('sorts by status in the database with an _id tie-breaker', async () => {
      const captured = mockListModels({ docs: [makeApp('app-1')], total: 1 });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
        order: 'asc',
        sortBy: 'status',
      })) as any;

      expect(captured.sort).toEqual({ status: 1, _id: 1 });
      expect(result.items).toHaveLength(1);
    });

    it('ignores a malformed cursor instead of throwing', async () => {
      mockListModels({ docs: [makeApp('app-1')], total: 1 });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cursor: 'not-a-valid-cursor!!!',
        cycleId: 'cycle-1',
        limit: 20,
      })) as any;

      expect(result.hasMore).toBe(false);
      expect(result.nextCursor).toBeNull();
      expect(result.items).toHaveLength(1);
    });

    it('sorts by Vietnamese given name with _id tie-breaker', async () => {
      const candidates = [
        { _id: 'app-1', studentId: 'student-1' },
        { _id: 'app-2', studentId: 'student-2' },
      ];
      const docs = [
        makeApp('app-1', { studentId: 'student-1' }),
        makeApp('app-2', { studentId: 'student-2' }),
      ];
      const users = [
        { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
        { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
      ];
      mockListModels({ candidates, docs, total: 2, users });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 10,
        order: 'asc',
        sortBy: 'name',
      })) as any;

      expect(result.items.map((item: any) => item.studentName)).toEqual([
        'Nguyen Van An',
        'Tran Thi Binh',
      ]);
    });

    it('searches users without an _id condition for plain text', async () => {
      mockListModels({ docs: [], total: 0 });

      await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
        q: 'khang',
      });

      const userFilter = authUserModel.find.mock.calls[0][0];
      expect(userFilter.$or).toHaveLength(2);
      expect(JSON.stringify(userFilter)).not.toContain('_id');
    });

    it('includes an _id condition when the keyword is an ObjectId', async () => {
      mockListModels({ docs: [], total: 0 });
      const objectId = '507f1f77bcf86cd799439011';

      await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
        q: objectId,
      });

      const userFilter = authUserModel.find.mock.calls[0][0];
      expect(userFilter.$or).toHaveLength(3);
      expect(userFilter.$or).toContainEqual({ _id: objectId });
    });

    it('skips the faculties $in query when programs have no facultyId', async () => {
      mockListModels({ docs: [makeApp('app-1')], total: 1 });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
      })) as any;

      const facultyFind = mocks.facultyModel.find as jest.Mock;
      expect(facultyFind).not.toHaveBeenCalled();
      expect(result.items).toHaveLength(1);
      expect(result.items[0].facultyName).toBe('Khoa đào tạo');
    });

    it('queries faculties by real ids only, without an "undefined" entry', async () => {
      mockListModels({ docs: [makeApp('app-1')], total: 1 });
      programModel.find = jest.fn().mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve([{ _id: 'program-1', facultyId: 'faculty-1' }]),
        }),
      });
      mocks.facultyModel.find = jest.fn().mockReturnValue({
        lean: () => ({
          exec: () => Promise.resolve([{ _id: 'faculty-1', name: 'Khoa CNTT' }]),
        }),
      });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
      })) as any;

      const facultyFind = mocks.facultyModel.find as jest.Mock;
      expect(facultyFind).toHaveBeenCalledTimes(1);
      expect(facultyFind).toHaveBeenCalledWith({ _id: { $in: ['faculty-1'] } });
      expect(result.items[0].facultyName).toBe('Khoa CNTT');
    });
  });
});
