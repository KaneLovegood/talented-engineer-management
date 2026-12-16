import { runBackfillApplicationAttachedAchievements } from '../../../src/migrations/backfill-application-attached-achievements';

describe('backfillApplicationAttachedAchievements migration', () => {
  it('correctly migrates unmigrated applications and skips already migrated applications', async () => {
    const applications = [
      {
        _id: 'app-unmigrated',
        studentProfileId: 'student-1',
      },
      {
        _id: 'app-migrated',
        studentProfileId: 'student-2',
        attachedAchievements: [
          {
            _id: 'attach-1',
            sourceAchievementId: 'ach-1',
            criterionCode: 'ENG_CERT',
            achievementSnapshot: { title: 'IELTS 7.5' },
            reviewStatus: 'APPROVED',
            reviewerComment: null,
            createdAt: new Date(),
          },
        ],
        attachedAchievementsMigratedAt: new Date('2026-03-01T00:00:00Z'),
      },
    ];

    const applicationAchievements = [
      {
        _id: 'item-1',
        applicationId: 'app-unmigrated',
        sourceAchievementId: 'ach-10',
        criterionCode: 'MATH_OLYMPIAD',
        achievementSnapshot: { title: 'First Prize Math' },
        reviewStatus: 'PENDING',
        reviewerComment: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      // Duplicate pair to test deduplication
      {
        _id: 'item-1-dup',
        applicationId: 'app-unmigrated',
        sourceAchievementId: 'ach-10',
        criterionCode: 'MATH_OLYMPIAD',
        achievementSnapshot: { title: 'First Prize Math (duplicate)' },
        reviewStatus: 'PENDING',
        reviewerComment: null,
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
      {
        _id: 'item-2',
        applicationId: 'app-unmigrated',
        sourceAchievementId: 'ach-20',
        criterionCode: 'ENG_CERT',
        achievementSnapshot: { title: 'TOEIC 900' },
        reviewStatus: 'APPROVED',
        reviewerComment: 'Good job',
        createdAt: new Date('2026-01-03T00:00:00Z'),
      },
    ];

    const updatedDocs: Record<string, any> = {};

    const mockDb = {
      collection: (name: string) => {
        if (name === 'applications') {
          return {
            find: () => ({
              toArray: jest.fn().mockResolvedValue(applications),
            }),
            updateOne: jest.fn().mockImplementation((filter, update) => {
              updatedDocs[filter._id] = update.$set;
              return Promise.resolve({ modifiedCount: 1 });
            }),
          };
        }
        if (name === 'application_achievements') {
          return {
            find: (filter: { applicationId: string }) => ({
              sort: () => ({
                toArray: jest
                  .fn()
                  .mockResolvedValue(
                    applicationAchievements.filter(
                      (aa) => aa.applicationId === filter.applicationId,
                    ),
                  ),
              }),
            }),
          };
        }
        throw new Error(`Unexpected collection ${name}`);
      },
    };

    const mockClient = {
      db: jest.fn().mockReturnValue(mockDb),
    } as any;

    // Test Dry Run
    const dryRunResult = await runBackfillApplicationAttachedAchievements(
      mockClient,
      'testdb',
      false,
    );
    expect(dryRunResult.totalApplications).toBe(2);
    expect(dryRunResult.migratedApplications).toEqual(['app-unmigrated']);
    expect(dryRunResult.skippedApplications).toEqual(['app-migrated']);
    expect(dryRunResult.totalAttachedAchievementsMigrated).toBe(2); // 2 distinct pairs
    expect(Object.keys(updatedDocs)).toHaveLength(0);

    // Test Apply
    const applyResult = await runBackfillApplicationAttachedAchievements(
      mockClient,
      'testdb',
      true,
    );
    expect(applyResult.migratedApplications).toEqual(['app-unmigrated']);
    expect(applyResult.totalAttachedAchievementsMigrated).toBe(2);
    expect(updatedDocs['app-unmigrated']).toBeDefined();
    expect(updatedDocs['app-unmigrated'].attachedAchievements).toHaveLength(2);
    expect(updatedDocs['app-unmigrated'].attachedAchievements[0]).toMatchObject({
      sourceAchievementId: 'ach-10',
      criterionCode: 'MATH_OLYMPIAD',
      reviewStatus: 'PENDING',
    });
    expect(updatedDocs['app-unmigrated'].attachedAchievements[1]).toMatchObject({
      sourceAchievementId: 'ach-20',
      criterionCode: 'ENG_CERT',
      reviewStatus: 'APPROVED',
      reviewerComment: 'Good job',
    });
    expect(updatedDocs['app-unmigrated'].attachedAchievementsMigratedAt).toBeInstanceOf(Date);
  });

  it('throws an error if an application exceeds the 200 attached achievements limit', async () => {
    const applications = [{ _id: 'app-huge' }];
    const items = Array.from({ length: 201 }, (_, i) => ({
      _id: `item-${i}`,
      applicationId: 'app-huge',
      sourceAchievementId: `ach-${i}`,
      criterionCode: `CRIT_${i}`,
    }));

    const mockDb = {
      collection: (name: string) => {
        if (name === 'applications') {
          return {
            find: () => ({ toArray: jest.fn().mockResolvedValue(applications) }),
          };
        }
        if (name === 'application_achievements') {
          return {
            find: () => ({
              sort: () => ({ toArray: jest.fn().mockResolvedValue(items) }),
            }),
          };
        }
        throw new Error(`Unexpected collection ${name}`);
      },
    };

    const mockClient = { db: jest.fn().mockReturnValue(mockDb) } as any;

    await expect(
      runBackfillApplicationAttachedAchievements(mockClient, 'testdb', false),
    ).rejects.toThrow('safety limit of 200');
  });
});
