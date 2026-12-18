import type { ActiveCycleResponse } from '../../../src/achievements/achievement.types';
import {
  admissionSnapshot,
  selectAdmissionCycle,
} from '../../../src/ai-assistant/ai-admission-advice.helper';
import {
  type DomainToolDeps,
  runCycleDetailsAndCriteriaTool,
} from '../../../src/ai-assistant/ai-domain-tools.helper';
import { planAgentExecution } from '../../../src/ai-assistant/ai-orchestrator.helper';
import { runEstimateStudentScoreTool } from '../../../src/ai-assistant/ai-score-estimator.helper';
import type { AuthUser } from '../../../src/auth/auth.types';

const user = { roleCodes: ['STUDENT'] } as AuthUser;
const cycle = {
  id: 'cycle-1',
  name: 'Đợt A',
  criteria: [
    {
      code: 'GPA',
      name: 'Điểm học tập',
      condition: 'GPA từ 3.0 trên thang 4',
      evidence: 'Bảng điểm',
      inputSchema: [{ key: 'gpa', type: 'number', label: 'GPA', required: true }],
      isMandatory: true,
      maxScore: 10,
      weight: 1,
      scoring: {
        groups: [{ id: 'gpa-group', fieldKey: 'gpa', method: 'TIER', disqualifyIfUnmatched: true }],
      },
    },
  ],
} as unknown as ActiveCycleResponse;

function deps(cycles: ActiveCycleResponse[]): DomainToolDeps {
  return {
    studentApplications: { getAdmissionCycles: jest.fn().mockResolvedValue(cycles) },
    safeCall: (fn: () => Promise<unknown>) => fn(),
  } as unknown as DomainToolDeps;
}

describe('admission advice grounded in current criteria', () => {
  it.each([
    'Các tiêu chí xét tuyển đợt này gồm những cái nào?',
    'Ví dụ tôi có GPA 3.2 thì có xét tuyển được không?',
  ])('retrieves live criteria for %s', (question) => {
    expect(planAgentExecution(question).needsCycleCriteria).toBe(true);
  });

  it('keeps criteria context for a short follow-up', () => {
    expect(
      planAgentExecution('Còn 3.2 thì sao?', [
        { role: 'user', content: 'GPA 3.0 có xét tuyển được không?' },
      ]).needsCycleCriteria,
    ).toBe(true);
  });

  it('asks to select a cycle instead of silently choosing the first', async () => {
    const cycles = [cycle, { ...cycle, id: 'cycle-2', name: 'Đợt B' }];
    expect(selectAdmissionCycle(cycles)).toBeUndefined();
    expect(selectAdmissionCycle(cycles, 'không tồn tại')).toBeUndefined();
    expect(selectAdmissionCycle(cycles, 'cycle-2')?.name).toBe('Đợt B');
    expect(selectAdmissionCycle(cycles, undefined, 'Tiêu chí Đợt B gồm gì?')?.id).toBe('cycle-2');
    expect(selectAdmissionCycle(cycles, undefined, 'So sánh Đợt A và Đợt B')).toBeUndefined();
    const result = await runCycleDetailsAndCriteriaTool(deps(cycles), user);
    expect(result.data).toMatchObject({ requiresCycleSelection: true });
  });

  it('retains all criteria, field keys and scoring rules in tool data', async () => {
    const criteria = Array.from({ length: 14 }, (_, i) => ({
      ...cycle.criteria[0],
      code: `C${i}`,
    }));
    const result = await runCycleDetailsAndCriteriaTool(deps([{ ...cycle, criteria }]), user);
    const data = result.data as { criteria: unknown[] };
    expect(data.criteria).toHaveLength(14);
    expect(data.criteria[0]).toMatchObject({
      fields: [{ key: 'gpa' }],
      scoring: cycle.criteria[0].scoring,
    });
    expect(admissionSnapshot(result.data as Record<string, unknown>)).toContain('C13');
  });

  it('does not disqualify an applicant or assign zero when required inputs are missing', async () => {
    const result = await runEstimateStudentScoreTool(deps([cycle]), user, {
      entries: { ielts: 6.5 },
    });
    expect(result.data).toMatchObject({
      isPartial: true,
      hasDisqualified: false,
      breakdown: [{ estimatedScore: null, missingFields: ['gpa'] }],
    });
  });
});
