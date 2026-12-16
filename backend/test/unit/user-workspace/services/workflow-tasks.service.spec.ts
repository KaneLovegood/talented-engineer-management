import type { AuthUser } from '../../../../src/auth/auth.types';
import { WorkflowTasksService } from '../../../../src/user-workspace/services/workflow-tasks.service';
import { modelMock, query } from '../../../helpers/workspace';

const baseUser: AuthUser = {
  createdAt: null,
  email: 'staff@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'u1',
  institutionalCode: 'staff01',
  majorCodes: ['SE'],
  name: 'Cán bộ',
  permissions: ['PROGRAM_CYCLE_CREATE'],
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

const programDoc = {
  _id: 'prog-1',
  classes: [{ _id: 'cls-1', code: 'DHKTPM18AKSTN', isAnnounced: false, name: 'DHKTPM18AKSTN' }],
  code: 'FIT_SE_K18',
  createdAt: new Date('2026-01-10T00:00:00Z'),
  facultyCode: 'FIT',
  majorCode: 'SE',
  name: 'Kỹ Sư Tài Năng - KTPM K18',
  status: 'ACTIVE',
};

describe('WorkflowTasksService', () => {
  let programs: ReturnType<typeof modelMock>;
  let cycles: ReturnType<typeof modelMock>;
  let applications: ReturnType<typeof modelMock>;
  let enrollments: ReturnType<typeof modelMock>;
  let service: WorkflowTasksService;

  beforeEach(() => {
    programs = modelMock();
    cycles = modelMock();
    applications = modelMock();
    enrollments = modelMock();
    service = new WorkflowTasksService(
      programs as never,
      cycles as never,
      applications as never,
      enrollments as never,
    );
  });

  it('creates an active CREATE_CYCLE task when a program has no cycles yet', async () => {
    programs.find.mockReturnValue(query([programDoc]));
    cycles.find.mockReturnValue(query([]));
    enrollments.find.mockReturnValue(query([]));

    const tasks = await service.listForUser(baseUser);
    expect(tasks).toHaveLength(4);
    expect(tasks[0]).toMatchObject({
      isCompleted: false,
      programId: 'prog-1',
      requiresMyAction: true,
      source: 'WORKFLOW',
      stage: 'CREATE_CYCLE',
      stageState: 'ACTIVE',
      stepOrder: 1,
    });
    expect(tasks.slice(1).every((t) => t.stageState === 'UPCOMING')).toBe(true);
  });

  it('marks CREATE_CYCLE completed and activates REVIEW_APPLICATIONS when pending apps exist', async () => {
    programs.find.mockReturnValue(query([programDoc]));
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'cyc-1',
          createdAt: new Date('2026-02-01T00:00:00Z'),
          name: 'Đợt 1',
          programId: 'prog-1',
          proposal: { status: 'DRAFT' },
          status: 'IN_PROGRESS',
        },
      ]),
    );
    enrollments.find.mockReturnValue(query([]));
    applications.find.mockReturnValue(
      query([
        { attemptNumber: 1, evaluationCycleId: 'cyc-1', status: 'PENDING', studentId: 's1' },
        { attemptNumber: 1, evaluationCycleId: 'cyc-1', status: 'PENDING', studentId: 's2' },
      ]),
    );

    const tasks = await service.listForUser(baseUser);
    expect(tasks.find((t) => t.stage === 'CREATE_CYCLE')?.isCompleted).toBe(true);
    expect(tasks.find((t) => t.stage === 'REVIEW_APPLICATIONS')).toMatchObject({
      pendingCount: 2,
      requiresMyAction: true,
      stageState: 'ACTIVE',
      stepOrder: 2,
    });
    expect(tasks.find((t) => t.stage === 'SUBMIT_PROPOSAL')?.stageState).toBe('UPCOMING');
  });

  it('activates SUBMIT_PROPOSAL once all pending applications are reviewed', async () => {
    programs.find.mockReturnValue(query([programDoc]));
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'cyc-1',
          createdAt: new Date('2026-02-01T00:00:00Z'),
          name: 'Đợt 1',
          programId: 'prog-1',
          proposal: { status: 'DRAFT' },
          status: 'IN_PROGRESS',
        },
      ]),
    );
    enrollments.find.mockReturnValue(query([{ classId: 'cls-1', programId: 'prog-1' }]));
    applications.find.mockReturnValue(
      query([
        { attemptNumber: 1, evaluationCycleId: 'cyc-1', status: 'APPROVED', studentId: 's1' },
      ]),
    );

    const tasks = await service.listForUser(baseUser);
    expect(tasks.find((t) => t.stage === 'REVIEW_APPLICATIONS')?.isCompleted).toBe(true);
    expect(tasks.find((t) => t.stage === 'SUBMIT_PROPOSAL')).toMatchObject({
      requiresMyAction: true,
      stageState: 'ACTIVE',
      stepOrder: 3,
    });
  });

  it('derives approval & return pipeline for Academic Affairs and School Leadership', async () => {
    programs.find.mockReturnValue(query([programDoc]));
    cycles.find.mockReturnValue(
      query([
        {
          _id: 'cyc-1',
          createdAt: new Date('2026-02-01T00:00:00Z'),
          name: 'Đợt 1',
          programId: 'prog-1',
          proposal: {
            academicAffairsReviewedAt: new Date('2026-02-05T00:00:00Z'),
            proposedAt: new Date('2026-02-03T00:00:00Z'),
            status: 'SUBMITTED_TO_RECTOR',
          },
          status: 'IN_PROGRESS',
        },
      ]),
    );
    enrollments.find.mockReturnValue(query([{ classId: 'cls-1', programId: 'prog-1' }]));
    applications.find.mockReturnValue(query([]));

    const aaUser: AuthUser = {
      ...baseUser,
      permissions: ['PROPOSAL_READ', 'PROPOSAL_APPROVE'],
      roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
    };
    const aaTasks = await service.listForUser(aaUser);
    expect(aaTasks.find((t) => t.stage === 'ACADEMIC_AFFAIRS_REVIEW')?.isCompleted).toBe(true);
    expect(aaTasks.find((t) => t.stage === 'RETURN_RESULT')?.stageState).toBe('UPCOMING');

    const rectorUser: AuthUser = {
      ...baseUser,
      permissions: ['PROPOSAL_READ', 'PROPOSAL_APPROVE'],
      roleCodes: ['SCHOOL_LEADERSHIP'],
    };
    const rectorTasks = await service.listForUser(rectorUser);
    expect(rectorTasks.find((t) => t.stage === 'RECTOR_APPROVAL')).toMatchObject({
      requiresMyAction: true,
      stageState: 'ACTIVE',
      stepOrder: 2,
    });
  });
});
