import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
import { isApplicationAchievementsMigrated } from './schemas/application.schema';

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

describe('AchievementsService - attached snapshot maintenance', () => {
  let service: AchievementsService;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Stage 2 — Application Attached Achievements Snapshot Optimization', () => {
    it('isApplicationAchievementsMigrated correctly distinguishes migrated from legacy applications', () => {
      expect(isApplicationAchievementsMigrated(null)).toBe(false);
      expect(isApplicationAchievementsMigrated(undefined)).toBe(false);
      expect(isApplicationAchievementsMigrated({})).toBe(false);
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [],
          attachedAchievementsMigratedAt: null,
        }),
      ).toBe(false);
      // Legitimate empty attached achievements on migrated app
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [],
          attachedAchievementsMigratedAt: new Date(),
        }),
      ).toBe(true);
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [{ _id: '1', sourceAchievementId: 'ach-1', criterionCode: 'C1' }],
          attachedAchievementsMigratedAt: new Date(),
        }),
      ).toBe(true);
    });

    it('replaceApplicationSelections populates attachedAchievements, preserves IDs on updates, and dual-writes', async () => {
      const existingAttached = [
        {
          _id: 'existing-row-1',
          sourceAchievementId: 'ach-1',
          criterionCode: 'ENG',
          achievementSnapshot: { title: 'TOEFL 100' },
          reviewStatus: 'PENDING',
          reviewerComment: null,
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ];

      const applicationDoc = {
        _id: 'app-1',
        attachedAchievements: existingAttached,
        attachedAchievementsMigratedAt: new Date('2026-01-01T00:00:00Z'),
      };

      const updatedApplicationModel: Record<string, any> = {};
      const mockAppModel = {
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            session: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(applicationDoc),
              }),
            }),
          }),
        }),
        updateOne: jest.fn().mockImplementation((filter, update) => {
          updatedApplicationModel[filter._id] = update.$set;
          return Promise.resolve({ matchedCount: 1 });
        }),
      };

      let insertedRows: any[] = [];
      let deletedAppId: string | null = null;
      const mockAppAchievementModel = {
        deleteMany: jest.fn().mockImplementation((filter) => {
          deletedAppId = filter.applicationId;
          return Promise.resolve({ deletedCount: 1 });
        }),
        insertMany: jest.fn().mockImplementation((rows) => {
          insertedRows = rows;
          return Promise.resolve(rows);
        }),
      };

      const mockStudentAchModel = {
        findOne: jest.fn().mockImplementation((filter) => ({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue({
                _id: filter._id,
                title: filter._id === 'ach-1' ? 'TOEFL 100' : 'Math Olympiad Gold',
                issuer: 'ETS',
                attributes: {},
                achievementTypeId: 'type-1',
                status: 'ACTIVE',
              }),
            }),
          }),
        })),
      };

      const mockAchFileModel = {
        find: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      };

      const mockFileModel = {
        find: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      };

      (service as any).applicationModel = mockAppModel;
      (service as any).applicationAchievementModel = mockAppAchievementModel;
      (service as any).studentAchievementModel = mockStudentAchModel;
      (service as any).achievementFileModel = mockAchFileModel;
      (service as any).fileModel = mockFileModel;

      const profile = [
        { code: 'ENG', name: 'English', inputSchema: [] },
        { code: 'MATH', name: 'Mathematics', inputSchema: [] },
      ] as any[];

      // Update selections: keep ach-1 under ENG, add ach-2 under MATH
      const selections = [
        { criterionCode: 'ENG', achievementIds: ['ach-1'] },
        { criterionCode: 'MATH', achievementIds: ['ach-2'] },
      ];

      const mockSession = {} as any;

      await (service as any).applicationDrafts.replaceApplicationSelections(
        'app-1',
        'student-1',
        profile,
        selections,
        mockSession,
      );

      // Verify dual-write to application_achievements
      expect(deletedAppId).toBe('app-1');
      expect(insertedRows).toHaveLength(2);
      expect(insertedRows[0]._id).toBe('existing-row-1'); // ID preserved
      expect(insertedRows[0].criterionCode).toBe('ENG');
      expect(insertedRows[1].criterionCode).toBe('MATH');
      expect(insertedRows[1]._id).toBeDefined();

      // Verify embedded update on applicationModel
      expect(updatedApplicationModel['app-1']).toBeDefined();
      expect(updatedApplicationModel['app-1'].attachedAchievements).toHaveLength(2);
      expect(updatedApplicationModel['app-1'].attachedAchievements[0]._id).toBe('existing-row-1');
      expect(updatedApplicationModel['app-1'].attachedAchievements[0].createdAt).toEqual(
        existingAttached[0].createdAt,
      );
      expect(updatedApplicationModel['app-1'].attachedAchievements[1].criterionCode).toBe('MATH');
      expect(updatedApplicationModel['app-1'].attachedAchievementsMigratedAt).toBeInstanceOf(Date);
    });

    it('mapApplication reads embedded attachedAchievements directly when application is migrated', async () => {
      const mockCycle = {
        _id: 'cycle-1',
        name: 'Đợt KSTN 2026',
        programId: 'prog-1',
      };
      (service as any).evaluationCycleModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockCycle),
        }),
      };
      (service as any).programModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'prog-1', name: 'CNTT KSTN', facultyId: null }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      };

      const legacyFindSpy = jest.fn();
      (service as any).applicationAchievementModel = {
        find: legacyFindSpy,
      };

      const migratedApp = {
        _id: 'app-migrated',
        studentId: 'student-1',
        evaluationCycleId: 'cycle-1',
        status: 'DRAFT',
        attachedAchievements: [
          {
            _id: 'att-1',
            sourceAchievementId: 'ach-1',
            criterionCode: 'ENG',
            achievementSnapshot: { title: 'IELTS 8.0' },
            reviewStatus: 'PENDING',
            createdAt: new Date(),
          },
        ],
        attachedAchievementsMigratedAt: new Date(),
      };

      const res = await (service as any).mapApplication(migratedApp);
      expect(legacyFindSpy).not.toHaveBeenCalled();
      expect(res.selections).toBeDefined();
      expect(res.selections).toHaveLength(1);
      expect(res.selections[0].criterionCode).toBe('ENG');
      expect(res.selections[0].items[0].sourceAchievementId).toBe('ach-1');
    });

    it('mapApplication falls back to applicationAchievementModel for unmigrated applications', async () => {
      const mockCycle = {
        _id: 'cycle-1',
        name: 'Đợt KSTN 2026',
        programId: 'prog-1',
      };
      (service as any).evaluationCycleModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockCycle),
        }),
      };
      (service as any).programModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'prog-1', name: 'CNTT KSTN', facultyId: null }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      };

      const legacyItems = [
        {
          _id: 'leg-1',
          applicationId: 'app-legacy',
          sourceAchievementId: 'ach-legacy',
          criterionCode: 'LEGACY_CRIT',
          achievementSnapshot: { title: 'Legacy Paper' },
          reviewStatus: 'PENDING',
          createdAt: new Date(),
        },
      ];

      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue(legacyItems),
            }),
          }),
        }),
      };

      const legacyApp = {
        _id: 'app-legacy',
        studentId: 'student-2',
        evaluationCycleId: 'cycle-1',
        status: 'DRAFT',
      };

      const res = await (service as any).mapApplication(legacyApp);
      expect((service as any).applicationAchievementModel.find).toHaveBeenCalledWith({
        applicationId: 'app-legacy',
      });
      expect(res.selections).toHaveLength(1);
      expect(res.selections[0].criterionCode).toBe('LEGACY_CRIT');
      expect(res.selections[0].items[0].sourceAchievementId).toBe('ach-legacy');
    });
  });
});
