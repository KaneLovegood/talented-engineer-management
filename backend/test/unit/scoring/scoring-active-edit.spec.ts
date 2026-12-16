import { ConflictException } from '@nestjs/common';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ScoringActiveEditService } from '../../../src/scoring/services/scoring-active-edit.service';

function chainQuery<T>(resolveValue: () => T) {
  const q: Record<string, unknown> = {
    exec: jest.fn(async () => resolveValue()),
    lean: jest.fn(() => q),
    select: jest.fn(() => q),
    session: jest.fn(() => q),
    sort: jest.fn(() => q),
  };
  return q;
}

const manager: AuthUser = {
  createdAt: null,
  email: 'head@example.edu.vn',
  facultyCodes: ['FIT'],
  id: '01991f90-5f6b-7000-8000-000000000010',
  institutionalCode: 'head1',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

function createActiveEditFixture(options?: {
  achievements?: Array<Record<string, unknown>>;
  applications?: Array<Record<string, unknown>>;
  applicationEndAt?: Date;
  cycleProposal?: Record<string, unknown>;
  cycleStatus?: 'DRAFT' | 'IN_PROGRESS' | 'ENDED';
  cycleType?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  editingForActiveCycles?: boolean;
  enrollments?: Array<Record<string, unknown>>;
  otherCycleRefs?: Array<Record<string, unknown>>;
  pausedForRuleSetEditVersionId?: string | null;
  programMajorCode?: string;
  shouldFailAudit?: boolean;
}) {
  const versionDoc = {
    _id: 'ver-1',
    applicationFormTemplate: { blocks: [{ content: '{{criterion:GPA}}', id: 'b1' }] },
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    criteria: [
      {
        _id: 'crit-1',
        categoryCode: 'ACADEMIC',
        code: 'GPA',
        criterionTypeCode: 'GPA_THRESHOLD',
        description: 'GPA',
        inputSchema: [],
        isMandatory: true,
        maxScore: 40,
        name: 'GPA',
        rules: [
          {
            _id: 'rule-1',
            convertedScore: 40,
            metricCode: 'GPA',
            minInclusive: true,
            minValue: 3.2,
            ruleType: 'NUMERIC_RANGE',
          },
        ],
        weight: 1,
      },
    ],
    editingForActiveCycles: options?.editingForActiveCycles ?? false,
    isActive: !(options?.editingForActiveCycles ?? false),
    publishedAt: new Date('2026-01-01T00:00:00.000Z'),
    scoringPolicy: 'SUBMITTED_ONLY' as const,
    scoringRuleSetId: 'rs-1',
    status: 'PUBLISHED' as const,
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    versionNumber: 1,
  };
  const ruleSetDoc = {
    _id: 'rs-1',
    applicationFormTemplate: { blocks: [{ content: '{{criterion:GPA}}', id: 'b1' }] },
    entryCohortCode: 'K68',
    isActive: !(options?.editingForActiveCycles ?? false),
    name: 'Bộ SE K68',
  };
  const cycleDoc = {
    _id: 'cycle-1',
    applicationEndAt: options?.applicationEndAt ?? new Date(Date.now() + 86_400_000),
    applicationFormTemplate: null,
    deletedAt: null,
    intakePaused: Boolean(options?.pausedForRuleSetEditVersionId),
    name: 'Đợt tuyển sinh K68',
    pausedForRuleSetEditVersionId: options?.pausedForRuleSetEditVersionId ?? null,
    programId: 'prog-1',
    proposal: options?.cycleProposal ?? { status: 'DRAFT', proposedCandidateIds: [] },
    reviewRevision: 3,
    rosterEnrollmentIds: [],
    scoringRuleSetVersionId: 'ver-1',
    sourceCycleId: null,
    sourceKstnYear: 1,
    status: options?.cycleStatus ?? 'IN_PROGRESS',
    targetKstnYear: null,
    type: options?.cycleType ?? 'ADMISSION',
  };
  const programDoc = {
    _id: 'prog-1',
    code: 'KSTN-SE-K68',
    facultyCode: 'FIT',
    majorCode: options?.programMajorCode ?? 'SE',
    name: 'Kỹ sư tài năng SE',
    talentedEngineerYear: 1,
  };
  const apps = options?.applications ?? [
    {
      _id: 'app-1',
      attachedAchievements: [{ achievementId: 'ach-wh' }, { achievementId: 'ach-iso' }],
      evaluationCycleId: 'cycle-1',
      outcomeStatus: null,
      paperFormFileId: null,
      status: 'PENDING',
      studentId: 'student-1',
    },
    {
      _id: 'app-2',
      attachedAchievements: [{ achievementId: 'ach-shared-other' }],
      evaluationCycleId: 'cycle-1',
      outcomeStatus: null,
      paperFormFileId: null,
      status: 'DRAFT',
      studentId: 'student-2',
    },
  ];
  const enrollments = options?.enrollments ?? [];
  const otherRefs = options?.otherCycleRefs ?? [];

  const session = {
    endSession: jest.fn(async () => undefined),
    withTransaction: jest.fn(async (work: () => Promise<unknown>) => work()),
  };
  const connection = { startSession: jest.fn(async () => session) };

  const ruleSetModel = {
    findById: jest.fn().mockReturnValue(chainQuery(() => ruleSetDoc)),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const versionModel = {
    findById: jest.fn().mockReturnValue(chainQuery(() => versionDoc)),
    findOneAndUpdate: jest.fn().mockReturnValue(
      chainQuery(() => ({
        ...versionDoc,
        editingForActiveCycles: false,
        isActive: true,
        updatedAt: new Date(),
      })),
    ),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const cycleModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => [cycleDoc])),
    findById: jest.fn().mockReturnValue(chainQuery(() => cycleDoc)),
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const programModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => [programDoc])),
    findById: jest.fn().mockReturnValue(chainQuery(() => programDoc)),
  };
  const applicationModel = {
    countDocuments: jest.fn().mockReturnValue(chainQuery(() => 0)),
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: apps.length }),
    find: jest.fn((filter: Record<string, unknown>) => {
      if (filter && '$nin' in ((filter.evaluationCycleId as Record<string, unknown>) ?? {})) {
        return chainQuery(() => otherRefs);
      }
      return chainQuery(() => apps);
    }),
    insertMany: jest.fn().mockResolvedValue([]),
  };
  const submissionModel = { deleteMany: jest.fn().mockResolvedValue({ deletedCount: 2 }) };
  const transitionModel = { deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }) };
  const achievementModel = {
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    find: jest.fn().mockReturnValue(
      chainQuery(
        () =>
          options?.achievements ?? [
            { _id: 'ach-iso', declarationCycleId: 'cycle-1', inWarehouse: false },
            { _id: 'ach-shared-other', declarationCycleId: 'cycle-1', inWarehouse: false },
          ],
      ),
    ),
  };
  const enrollmentModel = {
    exists: jest
      .fn()
      .mockReturnValue(chainQuery(() => (enrollments.length ? { _id: enrollments[0]._id } : null))),
    find: jest.fn().mockReturnValue(chainQuery(() => enrollments)),
  };
  const auditModel = {
    create: options?.shouldFailAudit
      ? jest.fn().mockRejectedValue(new Error('Audit write failure'))
      : jest.fn().mockResolvedValue([]),
  };
  const notificationsService = {
    createNotification: jest.fn().mockResolvedValue(undefined),
  };
  const scoringService = {
    getVersionUsageSummary: jest.fn().mockResolvedValue({
      activeCycleCount: 1,
      applicationCount: apps.length,
      endedCycleCount: 0,
      evaluationCycleCount: 1,
      externalRuleSourceReferenceCount: 0,
      isInUse: true,
      pausedForEditCycleCount: 0,
    }),
    listCriteria: jest.fn().mockResolvedValue([
      {
        id: 'crit-1',
        code: 'GPA',
        categoryCode: 'ACADEMIC',
        criterionTypeCode: 'GPA_THRESHOLD',
        name: 'GPA',
        description: 'GPA',
        maxScore: 40,
        weight: 1,
        isMandatory: true,
        inputSchema: [],
        scoring: { groups: [] },
        rules: [
          {
            id: 'rule-1',
            ruleType: 'NUMERIC_RANGE',
            metricCode: 'GPA',
            minValue: 3.2,
            minInclusive: true,
            maxValue: null,
            maxInclusive: null,
            categoryValue: null,
            convertedScore: 40,
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        versionId: 'ver-1',
      },
    ]),
    verifyOwnedPublishedVersion: jest
      .fn()
      .mockResolvedValue({ ruleSet: ruleSetDoc, version: versionDoc }),
  };
  const validator = { validateCriterion: jest.fn() };

  const service = new ScoringActiveEditService(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    cycleModel as never,
    programModel as never,
    applicationModel as never,
    submissionModel as never,
    transitionModel as never,
    achievementModel as never,
    enrollmentModel as never,
    auditModel as never,
    scoringService as never,
    validator as never,
    notificationsService as never,
  );

  return {
    achievementModel,
    applicationModel,
    auditModel,
    cycleModel,
    notificationsService,
    ruleSetModel,
    service,
    submissionModel,
    transitionModel,
    versionModel,
  };
}

describe('ScoringActiveEditService', () => {
  it('detects all hard blockers on getActiveEditImpact', async () => {
    const blockedCases: Array<[string, Parameters<typeof createActiveEditFixture>[0]]> = [
      ['APPROVED_PROPOSAL', { cycleProposal: { status: 'APPROVED_BY_RECTOR' } }],
      ['PUBLISHED_PROPOSAL', { cycleProposal: { publishedAt: new Date(), status: 'DRAFT' } }],
      [
        'CLASS_ASSIGNED_APPLICATION',
        {
          applications: [
            { _id: 'a1', evaluationCycleId: 'cycle-1', status: 'CLASS_ASSIGNED', studentId: 's1' },
          ],
        },
      ],
      [
        'OUTCOME_RECORDED',
        {
          applications: [
            {
              _id: 'a1',
              evaluationCycleId: 'cycle-1',
              outcomeStatus: 'PROMOTED',
              status: 'APPROVED',
              studentId: 's1',
            },
          ],
        },
      ],
      ['PROGRAM_ENROLLMENT_EXISTS', { enrollments: [{ _id: 'enr-1', entryCycleId: 'cycle-1' }] }],
      ['CYCLE_PERMISSION_DENIED', { programMajorCode: 'CE' }],
    ];

    for (const [expectedCode, opts] of blockedCases) {
      const { service } = createActiveEditFixture(opts);
      const impact = await service.getActiveEditImpact(manager, 'ver-1');
      expect(impact.canUnlock).toBe(false);
      expect(impact.blockers.map((b) => b.code)).toContain(expectedCode);
    }
  });

  it('transactionally pauses cycles, deletes applications/transitions/isolated declarations, and notifies affected students on unlock', async () => {
    const fixture = createActiveEditFixture({
      otherCycleRefs: [{ attachedAchievements: [{ achievementId: 'ach-shared-other' }] }],
    });

    const result = await fixture.service.unlockForActiveEdit(manager, 'ver-1', { confirmed: true });

    expect(result.pausedCycleCount).toBe(1);
    expect(result.deletedApplicationCount).toBe(2);
    expect(result.notifiedStudentCount).toBe(2);
    expect(fixture.submissionModel.deleteMany).toHaveBeenCalledWith(
      { applicationId: { $in: ['app-1', 'app-2'] } },
      { session: expect.any(Object) },
    );
    expect(fixture.transitionModel.deleteMany).toHaveBeenCalledWith(
      { applicationId: { $in: ['app-1', 'app-2'] } },
      { session: expect.any(Object) },
    );
    expect(fixture.applicationModel.deleteMany).toHaveBeenCalledWith(
      { evaluationCycleId: { $in: ['cycle-1'] } },
      { session: expect.any(Object) },
    );
    expect(fixture.achievementModel.deleteMany).toHaveBeenCalledWith(
      { _id: { $in: ['ach-iso'] }, inWarehouse: false },
      { session: expect.any(Object) },
    );
    expect(fixture.cycleModel.updateMany).toHaveBeenCalledWith(
      { _id: { $in: ['cycle-1'] }, deletedAt: null, status: { $ne: 'ENDED' } },
      expect.objectContaining({
        $set: expect.objectContaining({
          intakePaused: true,
          pausedForRuleSetEditVersionId: 'ver-1',
          reviewRevision: 0,
        }),
      }),
      { session: expect.any(Object) },
    );
    expect(fixture.versionModel.updateOne).toHaveBeenCalledWith(
      { _id: 'ver-1', editingForActiveCycles: { $ne: true }, status: 'PUBLISHED' },
      { $set: { editingForActiveCycles: true, isActive: false } },
      { session: expect.any(Object) },
    );
    expect(fixture.notificationsService.createNotification).toHaveBeenCalledTimes(2);
  });

  it('aborts cleanly without sending notifications when unlock transaction fails', async () => {
    const fixture = createActiveEditFixture({ shouldFailAudit: true });

    await expect(
      fixture.service.unlockForActiveEdit(manager, 'ver-1', { confirmed: true }),
    ).rejects.toThrow('Audit write failure');
    expect(fixture.notificationsService.createNotification).not.toHaveBeenCalled();
  });

  it('syncs snapshot, clears pausedForRuleSetEditVersionId, and re-seeds roster cycles on completeActiveEdit', async () => {
    const fixture = createActiveEditFixture({
      applications: [],
      cycleStatus: 'IN_PROGRESS',
      cycleType: 'PROMOTION',
      editingForActiveCycles: true,
      enrollments: [
        {
          _id: 'enr-1',
          currentKstnYear: 1,
          programId: 'prog-1',
          status: 'ACTIVE',
          studentId: 's1',
        },
      ],
      pausedForRuleSetEditVersionId: 'ver-1',
    });

    const result = await fixture.service.completeActiveEdit(manager, 'ver-1', {});

    expect(result.syncedCycleCount).toBe(1);
    expect(result.pausedCycles[0]).toMatchObject({
      canReopen: true,
      cycleId: 'cycle-1',
      intakePaused: true,
      wasInProgress: true,
    });
    expect(fixture.applicationModel.insertMany).toHaveBeenCalled();
    expect(fixture.cycleModel.updateOne).toHaveBeenCalledWith(
      { _id: 'cycle-1', pausedForRuleSetEditVersionId: 'ver-1' },
      {
        $set: expect.objectContaining({
          pausedForRuleSetEditVersionId: null,
          scoringRuleSetSnapshot: expect.objectContaining({ versionId: 'ver-1' }),
        }),
      },
      { session: expect.any(Object) },
    );
  });

  it('reopens selected IN_PROGRESS cycles and rejects expired ones on reopenPausedCycles', async () => {
    const valid = createActiveEditFixture({
      cycleStatus: 'IN_PROGRESS',
      pausedForRuleSetEditVersionId: null,
    });
    const ok = await valid.service.reopenPausedCycles(manager, 'ver-1', { cycleIds: ['cycle-1'] });
    expect(ok.reopenedCount).toBe(1);

    const expired = createActiveEditFixture({
      applicationEndAt: new Date(Date.now() - 60_000),
      cycleStatus: 'IN_PROGRESS',
      pausedForRuleSetEditVersionId: null,
    });
    await expect(
      expired.service.reopenPausedCycles(manager, 'ver-1', { cycleIds: ['cycle-1'] }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
