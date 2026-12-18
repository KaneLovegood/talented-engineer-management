import type {
  ActiveCycleCriterionResponse,
  ActiveCycleResponse,
} from '../achievements/achievement.types';
import { formatAdmissionSnapshot } from './ai-admission-format.helper';
import { normalizeVietnameseText } from './ai-knowledge.data';

export const ADMISSION_ADVICE_RULE =
  'Tư vấn xét tuyển: trả lời NGẮN GỌN, đúng trọng tâm bằng tiếng Việt; KHÔNG in mã UUID/mã nội bộ/enum tiếng Anh; KHÔNG bịa công thức cho dòng Tổng điểm tối đa. Nêu rõ tên đợt. Với GPA/điểm giả định, đối chiếu đúng điều kiện và hỏi thông tin/minh chứng còn thiếu; không khẳng định trúng tuyển chỉ từ GPA.';

export function matchCycleByTokens<T extends { name?: string; programName?: string }>(
  cycles: T[],
  rawContext: string,
): T | undefined {
  const text = ` ${normalizeVietnameseText(rawContext).replaceAll(/[^a-z0-9]+/g, ' ')} `;
  const fullMatches = cycles.filter((c) => {
    const name = normalizeVietnameseText(c.name ?? '')
      .replaceAll(/[^a-z0-9]+/g, ' ')
      .trim();
    return name.length >= 4 && text.includes(` ${name} `);
  });
  if (fullMatches.length) {
    return fullMatches.length === 1 ? fullMatches[0] : undefined;
  }
  // Match explicit cohort tokens such as "K18", "K19", "K20" when full cycle name is omitted.
  const cohortTokens = [...new Set(text.match(/\bk\d{2}\b/g) ?? [])];
  if (cohortTokens.length === 1) {
    const cohortMatches = cycles.filter((c) => {
      const hay = ` ${normalizeVietnameseText(`${c.name ?? ''} ${c.programName ?? ''}`).replaceAll(/[^a-z0-9]+/g, ' ')} `;
      return hay.includes(` ${cohortTokens[0]} `);
    });
    if (cohortMatches.length === 1) {
      return cohortMatches[0];
    }
  }
  return undefined;
}

export function selectAdmissionCycle(
  cycles: ActiveCycleResponse[],
  query?: string,
  context?: string,
) {
  const needle = normalizeVietnameseText(query ?? '').trim();
  if (needle) {
    const exact = cycles.filter(
      (c) => c.id === query || normalizeVietnameseText(c.name) === needle,
    );
    const matches = exact.length
      ? exact
      : cycles.filter((c) =>
          normalizeVietnameseText(`${c.name} ${c.programName ?? ''}`).includes(needle),
        );
    return matches.length === 1 ? matches[0] : undefined;
  }
  if (context) {
    const matched = matchCycleByTokens(cycles, context);
    if (matched) {
      return matched;
    }
  }
  return cycles.length === 1 ? cycles[0] : undefined;
}

export function unresolvedAdmissionCycle(cycles: ActiveCycleResponse[]) {
  return {
    requiresCycleSelection: cycles.length > 0,
    availableCycles: cycles.map((c) => ({ id: c.id, name: c.name, programName: c.programName })),
    message: cycles.length
      ? 'Chưa xác định duy nhất đợt cần tư vấn. Hỏi sinh viên chọn đúng tên đợt trong danh sách trước khi đối chiếu tiêu chí.'
      : 'Không có đợt xét tuyển phù hợp trong phạm vi tài khoản hiện tại.',
  };
}

export function summarizeAdmissionCriterion(c: ActiveCycleCriterionResponse) {
  return {
    code: c.code,
    name: c.name,
    condition: c.condition,
    description: c.description,
    evidence: c.evidence,
    fields: c.inputSchema,
    isMandatory: c.isMandatory,
    requiresStudentSelection: c.requiresStudentSelection,
    maxScore: c.maxScore ?? null,
    pointsDescription: c.pointsDescription,
    weight: c.weight ?? 1,
    scoringMethods: [...new Set((c.scoring?.groups ?? []).map((g) => g.method))],
    scoring: c.scoring,
    gpaConfig: c.gpaConfig,
    creditConfig: c.creditConfig,
    professionalTrainingConfig: c.professionalTrainingConfig,
  };
}

export function admissionSnapshot(
  data?: Record<string, unknown>,
  detailLevel: 'compact' | 'rich' = 'compact',
): string {
  return formatAdmissionSnapshot(data, detailLevel);
}
