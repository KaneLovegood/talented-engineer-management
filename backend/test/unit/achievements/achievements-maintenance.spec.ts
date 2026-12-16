import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';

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

  describe('Application Attached Achievements Snapshot', () => {
    it('replaceApplicationSelections populates attachedAchievements and preserves IDs and createdAt on updates', async () => {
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
                files: [],
              }),
            }),
          }),
        })),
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
      (service as any).studentAchievementModel = mockStudentAchModel;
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

      // Verify embedded update on applicationModel
      expect(updatedApplicationModel['app-1']).toBeDefined();
      expect(updatedApplicationModel['app-1'].attachedAchievements).toHaveLength(2);
      expect(updatedApplicationModel['app-1'].attachedAchievements[0]._id).toBe('existing-row-1');
      expect(updatedApplicationModel['app-1'].attachedAchievements[0].createdAt).toEqual(
        existingAttached[0].createdAt,
      );
      expect(updatedApplicationModel['app-1'].attachedAchievements[1].criterionCode).toBe('MATH');
      expect(updatedApplicationModel['app-1'].attachedAchievements[1]._id).toBeDefined();
    });

    it('mapApplication reads embedded attachedAchievements directly and sorts by criterionCode and createdAt', async () => {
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
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ criteria: [] }),
          }),
        }),
      };

      const appDoc = {
        _id: 'app-1',
        studentId: 'student-1',
        evaluationCycleId: 'cycle-1',
        status: 'DRAFT',
        attachedAchievements: [
          {
            _id: 'att-math',
            sourceAchievementId: 'ach-math',
            criterionCode: 'MATH',
            achievementSnapshot: { title: 'Olympiad' },
            reviewStatus: 'PENDING',
            createdAt: new Date('2026-01-01T00:00:00Z'),
          },
          {
            _id: 'att-eng-2',
            sourceAchievementId: 'ach-eng-2',
            criterionCode: 'ENG',
            achievementSnapshot: { title: 'IELTS 8.5' },
            reviewStatus: 'PENDING',
            createdAt: new Date('2026-01-03T00:00:00Z'),
          },
          {
            _id: 'att-eng-1',
            sourceAchievementId: 'ach-eng-1',
            criterionCode: 'ENG',
            achievementSnapshot: { title: 'IELTS 8.0' },
            reviewStatus: 'PENDING',
            createdAt: new Date('2026-01-02T00:00:00Z'),
          },
        ],
      };

      const res = await (service as any).mapApplication(appDoc);
      expect(res.selections).toBeDefined();
      expect(res.selections.map((s: any) => s.criterionCode)).toEqual(['ENG', 'MATH']);
      expect(res.selections[0].items.map((i: any) => i.sourceAchievementId)).toEqual([
        'ach-eng-1',
        'ach-eng-2',
      ]);
      expect(res.selections[1].items[0].sourceAchievementId).toBe('ach-math');
    });
  });
});
