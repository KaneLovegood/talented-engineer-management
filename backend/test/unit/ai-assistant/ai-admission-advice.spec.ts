import type { ActiveCycleResponse } from '../../../src/achievements/achievement.types';
import {
  admissionSnapshot,
  selectAdmissionCycle,
} from '../../../src/ai-assistant/ai-admission-advice.helper';
import {
  formatCriteriaMarkdownReply,
  isPureCriteriaListQuery,
} from '../../../src/ai-assistant/ai-admission-format.helper';
import {
  buildContextAwareSearchQuery,
  buildCycleContextQuery,
} from '../../../src/ai-assistant/ai-assistant-prompt.helper';
import {
  type DomainToolDeps,
  runCycleDetailsAndCriteriaTool,
} from '../../../src/ai-assistant/ai-domain-tools.helper';
import { matchGuidesByTopic } from '../../../src/ai-assistant/ai-knowledge.data';
import { APP_NAVIGATION_GUIDES } from '../../../src/ai-assistant/ai-navigation-guides.data';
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

  it('formats concise Vietnamese criteria replies without UUIDs, raw enums, or fake totals', () => {
    const k18 = {
      name: 'Đợt tuyển đầu vào năm 2026 Kỹ sư Tài năng - Kỹ thuật Phần mềm (K18)',
      criteria: [
        {
          code: 'CHUNGCHITIENG_ANH',
          name: 'Chứng chỉ tiếng Anh',
          maxScore: 10,
          scoringMethods: ['MATRIX'],
        },
        {
          code: 'BAIBAOKHOA_HOC',
          name: 'Bài báo khoa học',
          maxScore: 7,
          scoringMethods: ['TIERS'],
        },
        {
          code: 'BOIDUONGCHUYENMONMUPBCRTN',
          name: 'Bồi dưỡng chuyên môn',
          maxScore: 15,
          scoringMethods: ['TIERS'],
        },
        {
          code: '01A2868E-CEF3-745A-8C6B-FF0459C4658B',
          name: 'Thành tích học tập',
          maxScore: 30,
          scoringMethods: ['TIERS'],
        },
      ],
    };
    const reply = formatCriteriaMarkdownReply(k18);
    expect(reply).toContain('**Tổng điểm tối đa:** **62 điểm**');
    expect(reply).toContain('bảng quy đổi');
    expect(reply).toContain('theo bậc');
    expect(reply).not.toMatch(/01A2868E|BOIDUONGCHUYENMONMUPBCRTN|MATRIX|TIERS|Tiered|Matrix/);

    const snapshot = admissionSnapshot(k18, 'compact');
    expect(snapshot.length).toBeLessThan(600);
    expect(snapshot).not.toContain('01A2868E');
    expect(isPureCriteriaListQuery('Các tiêu chí xét tuyển đợt này gồm những cái nào?')).toBe(true);
    expect(isPureCriteriaListQuery('Ví dụ tôi có GPA 3.2 thì có xét tuyển được không?')).toBe(
      false,
    );
    expect(isPureCriteriaListQuery('Giải thích chi tiết điều kiện tiêu chí bài báo')).toBe(false);
  });

  it('retains cycle context and triggers criteria lookup for bare-score eligibility follow-ups', () => {
    const history = [
      { role: 'user' as const, content: 'các tiêu chí xét tuyển đợt này gồm những cái nào' },
      {
        role: 'assistant' as const,
        content:
          'Tiêu chí của Đợt tuyển đầu vào năm 2026 Kỹ sư Tài năng - Kỹ thuật Phần mềm (K18):',
      },
    ];
    const followUp = 'ví dụ tôi 3.2 tôi có nộp hồ sơ được không';
    expect(planAgentExecution(followUp, history)).toMatchObject({
      intent: 'criteria_scoring',
      needsCycleCriteria: true,
    });
    expect(planAgentExecution(followUp)).toMatchObject({
      intent: 'criteria_scoring',
      needsCycleCriteria: true,
    });
    expect(buildContextAwareSearchQuery(followUp, history)).toContain('tiêu chí');
    expect(buildCycleContextQuery(followUp, history)).toContain('K18');
    expect(
      matchGuidesByTopic([...APP_NAVIGATION_GUIDES], followUp).map((g) => g.topic),
    ).not.toContain('calendar');
    expect(formatCriteriaMarkdownReply({ cycle: { name: 'Đợt K18' }, criteria: [] })).toContain(
      'Đợt K18',
    );
  });

  it('handles student cohort K18 criteria and required-achievements prompts directly', () => {
    const q1 =
      'xin chào bạn, tôi hiện tại là sinh viên K18 đang có ý định xét tuyển vào chương trình KSTN thì bạn có thể cho tôi biết tôi cần phải nộp các thành tích gì';
    const q2 = 'cho tôi biết tiêu chí xét tuyển chương trình kstn K18';
    for (const q of [q1, q2]) {
      expect(planAgentExecution(q)).toMatchObject({
        intent: 'criteria_scoring',
        needsCycleCriteria: true,
      });
      expect(isPureCriteriaListQuery(q)).toBe(true);
    }
    const k18 = {
      ...cycle,
      id: 'k18',
      name: 'Đợt tuyển đầu vào năm 2026 Kỹ sư Tài năng - Kỹ thuật Phần mềm (K18)',
    };
    const k19 = {
      ...cycle,
      id: 'k19',
      name: 'Đợt tuyển đầu vào năm 2026 Kỹ sư Tài năng - Kỹ thuật Phần mềm (K19)',
    };
    expect(selectAdmissionCycle([k18, k19], undefined, q2)?.id).toBe('k18');
    expect(selectAdmissionCycle([k18, k19], undefined, q1)?.id).toBe('k18');
    expect(
      formatCriteriaMarkdownReply({
        requiresCycleSelection: false,
        message: 'Không có đợt xét tuyển phù hợp trong phạm vi tài khoản hiện tại.',
      }),
    ).toBe('Không có đợt xét tuyển phù hợp trong phạm vi tài khoản hiện tại.');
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
