import { describe, expect, it } from 'vitest';

import {
  collectMissingFormFields,
  findBlockingIssueForStep,
  findFirstBlockingIssue,
  validateApplicationSteps,
} from '@/features/achievements/lib/student-application-validation';
import type {
  ActiveCycleCriterion,
  StudentAchievement,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';

const COMPLETE_FORM = {
  className: 'K65-CLC',
  cohortCode: 'K65',
  commitmentAccepted: true,
  dateOfBirth: '2003-01-01',
  facultyName: 'Khoa CNTT',
  fullName: 'Nguyễn Văn A',
  majorName: 'Khoa học máy tính',
  studentCode: 'SV12345',
};

const STUDY_PLAN: StudyPlanData = {
  items: [{ expectedOutcome: '', goals: 'Học tốt GPA', id: 'stage-1', stage: 'Học kỳ 5' }],
};

function gpaCriterion(overrides: Partial<ActiveCycleCriterion> = {}): ActiveCycleCriterion {
  return {
    code: 'GPA',
    condition: 'GPA tích lũy ≥ 3.2',
    evidence: 'Bảng điểm',
    gpaConfig: {
      baseScore: 0,
      gpaIncrement: 0.2,
      maximumGpa: 4,
      minimumGpa: 3.2,
      pointsPerIncrement: 10,
      scale: 4,
    },
    isMandatory: true,
    name: 'Điểm GPA',
    pointsDescription: '',
    requiresStudentSelection: true,
    ...overrides,
  };
}

function achievement(overrides: Partial<StudentAchievement> = {}): StudentAchievement {
  return {
    achievementType: {
      attributesSchema: [],
      code: 'ACADEMIC_TRANSCRIPT',
      description: '',
      id: 'type-1',
      name: 'Bảng điểm',
    },
    attributes: {},
    createdAt: '',
    evidence: [],
    id: 'ach-1',
    issuedDate: '2026-01-01',
    issuer: 'Trường',
    level: null,
    locked: false,
    numericValue: 3.5,
    reviewerComment: null,
    sourceFlow: 'MANUAL',
    status: 'PENDING',
    textValue: null,
    title: 'Bảng điểm học kỳ',
    updatedAt: '',
    ...overrides,
  };
}

const validate = (overrides: Partial<Parameters<typeof validateApplicationSteps>[0]> = {}) =>
  validateApplicationSteps({
    achievements: [],
    applicationForm: COMPLETE_FORM,
    criteria: [],
    selections: {},
    studyPlan: STUDY_PLAN,
    ...overrides,
  });

describe('collectMissingFormFields', () => {
  it('accepts a fully filled form with the commitment', () => {
    expect(collectMissingFormFields(COMPLETE_FORM)).toEqual([]);
  });

  it('lists every missing text field and the unchecked commitment', () => {
    expect(collectMissingFormFields({})).toEqual([
      'Họ và tên',
      'Ngày sinh',
      'MSSV',
      'Lớp',
      'Khóa học',
      'Ngành',
      'Khoa / Viện',
      'Cam kết tính trung thực',
    ]);
  });

  it('treats whitespace as empty', () => {
    expect(collectMissingFormFields({ ...COMPLETE_FORM, fullName: '   ' })).toEqual(['Họ và tên']);
  });
});

describe('validateApplicationSteps', () => {
  it('accepts mandatory criteria backed by evidence that clears the floor', () => {
    const result = validate({
      achievements: [achievement()],
      criteria: [gpaCriterion()],
      selections: { GPA: ['ach-1'] },
    });
    expect(result).toEqual({
      belowFloorEvidence: [],
      missingFormFields: [],
      missingMandatoryCriteria: [],
      studyPlanComplete: true,
      studyPlanDateErrors: [],
    });
  });

  it('reports a mandatory criterion with no selection', () => {
    const result = validate({ criteria: [gpaCriterion()], selections: {} });
    expect(result.missingMandatoryCriteria.map((criterion) => criterion.code)).toEqual(['GPA']);
  });

  it('reports a mandatory criterion whose only evidence is below the floor', () => {
    const result = validate({
      achievements: [achievement({ id: 'ach-low', numericValue: 2.0 })],
      criteria: [gpaCriterion()],
      selections: { GPA: ['ach-low'] },
    });
    expect(result.belowFloorEvidence).toEqual([
      {
        achievementId: 'ach-low',
        criterionCode: 'GPA',
        criterionName: 'Điểm GPA',
        floor: 3.2,
        title: 'Bảng điểm học kỳ',
      },
    ]);
    expect(result.missingMandatoryCriteria.map((criterion) => criterion.code)).toEqual(['GPA']);
  });

  it('still counts a mandatory criterion as satisfied when one selection clears the floor', () => {
    const result = validate({
      achievements: [
        achievement({ id: 'ach-low', numericValue: 2.0 }),
        achievement({ id: 'ach-good', numericValue: 3.8 }),
      ],
      criteria: [gpaCriterion()],
      selections: { GPA: ['ach-low', 'ach-good'] },
    });
    expect(result.missingMandatoryCriteria).toEqual([]);
    expect(result.belowFloorEvidence.map((item) => item.achievementId)).toEqual(['ach-low']);
  });

  it('applies the floor to an optional criterion too', () => {
    const result = validate({
      achievements: [achievement({ id: 'ach-low', numericValue: 1.0 })],
      criteria: [gpaCriterion({ isMandatory: false, name: 'GPA tùy chọn' })],
      selections: { GPA: ['ach-low'] },
    });
    expect(result.missingMandatoryCriteria).toEqual([]);
    expect(result.belowFloorEvidence).toHaveLength(1);
  });

  it('ignores selections for criteria the cycle no longer lists', () => {
    const result = validate({
      achievements: [achievement({ id: 'ach-low', numericValue: 1.0 })],
      criteria: [],
      selections: { RETIRED: ['ach-low'] },
    });
    expect(result).toMatchObject({ belowFloorEvidence: [], missingMandatoryCriteria: [] });
  });

  it('requires a study plan item with a goal', () => {
    expect(validate({ studyPlan: { items: [] } }).studyPlanComplete).toBe(false);
    expect(
      validate({
        studyPlan: { items: [{ expectedOutcome: '', goals: '  ', id: 's', stage: 'k' }] },
      }).studyPlanComplete,
    ).toBe(false);
  });

  it('tolerates a draft studyPlan without an items array instead of crashing', () => {
    const result = validate({ studyPlan: {} as StudyPlanData });
    expect(result.studyPlanComplete).toBe(false);
    expect(result.missingMandatoryCriteria).toEqual([]);
  });

  it('tolerates missing collections from the server instead of crashing', () => {
    const result = validate({
      achievements: undefined as unknown as StudentAchievement[],
      applicationForm: undefined as unknown as Record<string, unknown>,
      criteria: undefined as unknown as ActiveCycleCriterion[],
      selections: undefined as unknown as Record<string, string[]>,
      studyPlan: undefined as unknown as StudyPlanData,
    });
    expect(result).toEqual({
      belowFloorEvidence: [],
      missingFormFields: [
        'Họ và tên',
        'Ngày sinh',
        'MSSV',
        'Lớp',
        'Khóa học',
        'Ngành',
        'Khoa / Viện',
        'Cam kết tính trung thực',
      ],
      missingMandatoryCriteria: [],
      studyPlanComplete: false,
      studyPlanDateErrors: [],
    });
  });
});

describe('findFirstBlockingIssue', () => {
  it('returns nothing when everything is valid', () => {
    expect(findFirstBlockingIssue(validate())).toBeNull();
  });

  it('walks the steps in order 1 then 2 then 3', () => {
    expect(findFirstBlockingIssue(validate({ applicationForm: {} }))?.step).toBe(1);
    expect(findFirstBlockingIssue(validate({ criteria: [gpaCriterion()] }))?.step).toBe(2);
    // A mandatory criterion with only failing evidence is reported as missing,
    // because it has no usable evidence at all.
    expect(
      findFirstBlockingIssue(
        validate({
          achievements: [achievement({ numericValue: 1 })],
          criteria: [gpaCriterion()],
          selections: { GPA: ['ach-1'] },
          studyPlan: { items: [] },
        }),
      ),
    ).toMatchObject({ step: 2 });
    expect(findFirstBlockingIssue(validate({ studyPlan: { items: [] } }))?.step).toBe(3);
  });

  it('names the criterion when a selected achievement is below the floor', () => {
    const issue = findFirstBlockingIssue(
      validate({
        achievements: [achievement({ id: 'ach-low', numericValue: 1 })],
        criteria: [gpaCriterion({ isMandatory: false, name: 'GPA tùy chọn' })],
        selections: { GPA: ['ach-low'] },
        studyPlan: { items: [] },
      }),
    );
    expect(issue).toMatchObject({ criterionCode: 'GPA', step: 2 });
  });
});

describe('findBlockingIssueForStep', () => {
  it('blocks keeping returned evidence but lets the student omit an optional criterion', () => {
    const input = {
      achievements: [achievement()],
      criteria: [gpaCriterion({ isMandatory: false })],
      returnedCriteria: [{ criterionCode: 'GPA', returnedIds: ['ach-1'] }],
    };

    expect(
      findBlockingIssueForStep(validate({ ...input, selections: { GPA: ['ach-1'] } }), 2),
    ).toMatchObject({ criterionCode: 'GPA', step: 2 });
    expect(findBlockingIssueForStep(validate({ ...input, selections: { GPA: [] } }), 2)).toBeNull();
  });

  it('only checks the step being left', () => {
    // A missing study plan must not block leaving step 1.
    expect(findBlockingIssueForStep(validate({ studyPlan: { items: [] } }), 1)).toBeNull();
    expect(findBlockingIssueForStep(validate({ studyPlan: { items: [] } }), 3)?.step).toBe(3);
  });

  it('ignores a missing form when validating step 2', () => {
    expect(findBlockingIssueForStep(validate({ applicationForm: {} }), 2)).toBeNull();
  });
});
