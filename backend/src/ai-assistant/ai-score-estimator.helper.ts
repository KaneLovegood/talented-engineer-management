import type { AuthUser } from '../auth/auth.types';
import { scoreCriterion } from '../scoring/criterion-scoring';
import { selectAdmissionCycle, unresolvedAdmissionCycle } from './ai-admission-advice.helper';
import type { AiToolExecutionResult } from './ai-assistant.types';
import type { DomainToolDeps } from './ai-domain-tools.helper';
import { sanitizeUntrustedPayload } from './ai-security-guard';

function parseEstimatorEntries(rawEntries: unknown): Record<string, Record<string, unknown>> {
  let obj: unknown = rawEntries;
  if (typeof rawEntries === 'string') {
    try {
      obj = JSON.parse(rawEntries);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {};
  }
  const normalized: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      normalized[k.toUpperCase()] = v as Record<string, unknown>;
    } else if (v !== undefined && v !== null) {
      normalized.__FLAT__ = { ...(normalized.__FLAT__ ?? {}), [k]: v };
    }
  }
  return normalized;
}

export async function runEstimateStudentScoreTool(
  deps: DomainToolDeps,
  user: AuthUser,
  args: { cycleQuery?: string; entries?: unknown },
): Promise<AiToolExecutionResult> {
  if (!user.roleCodes.includes('STUDENT')) {
    return {
      data: { error: 'Công cụ ước tính điểm chỉ dành cho tài khoản sinh viên.' },
      name: 'estimate_student_score',
    };
  }

  const cycles = await deps.safeCall(() => deps.studentApplications.getAdmissionCycles(user), []);
  const target = selectAdmissionCycle(cycles, args.cycleQuery);
  if (!target) {
    return {
      data: sanitizeUntrustedPayload(unresolvedAdmissionCycle(cycles)),
      name: 'estimate_student_score',
      suggestedActions: [{ href: '/dashboard/cycles', label: 'Xem đợt xét tuyển' }],
    };
  }

  const parsedEntries = parseEstimatorEntries(args.entries);
  const flatValues = parsedEntries.__FLAT__ ?? {};
  const breakdown: Array<Record<string, unknown>> = [];
  let totalEstimated = 0;
  let totalMaxWeighted = 0;
  let hasDisqualified = false;

  for (const criterion of target.criteria) {
    const codeKey = criterion.code.toUpperCase();
    const supplied = { ...flatValues, ...(parsedEntries[codeKey] ?? {}) };
    const attrs = Object.fromEntries(
      (criterion.inputSchema ?? [])
        .filter(
          (field) =>
            supplied[field.key] !== undefined &&
            supplied[field.key] !== null &&
            supplied[field.key] !== '',
        )
        .map((field) => [field.key, supplied[field.key]]),
    );
    const neededKeys = new Set([
      ...(criterion.inputSchema ?? []).filter((f) => f.required).map((f) => f.key),
      ...(criterion.scoring?.groups ?? []).flatMap((g) =>
        [g.fieldKey, g.secondaryFieldKey].filter((k): k is string => Boolean(k)),
      ),
    ]);
    const missingFields = [...neededKeys].filter((key) => attrs[key] === undefined);
    const maxScore = Number(criterion.maxScore ?? 0);
    const weight = Number(criterion.weight ?? 1);
    totalMaxWeighted += maxScore * weight;

    if (
      !criterion.scoring?.groups?.length ||
      Object.keys(attrs).length === 0 ||
      missingFields.length ||
      criterion.gpaConfig ||
      criterion.creditConfig ||
      criterion.professionalTrainingConfig
    ) {
      breakdown.push({
        criterionCode: criterion.code,
        criterionName: criterion.name,
        estimatedScore: null,
        missingFields,
        isMandatory: criterion.isMandatory,
        maxWeightedScore: maxScore * weight,
        status: 'chua_cung_cap_hoac_cham_thu_cong',
      });
      continue;
    }

    const row = scoreCriterion(
      {
        _id: criterion.code,
        code: criterion.code,
        inputSchema: criterion.inputSchema ?? [],
        maxScore,
        name: criterion.name,
        scoring: criterion.scoring,
        weight,
      },
      [{ achievementSnapshot: { attributes: attrs } }],
    );

    totalEstimated += row.score;
    if (row.disqualified) {
      hasDisqualified = true;
    }

    breakdown.push({
      criterionCode: criterion.code,
      criterionName: criterion.name,
      disqualified: row.disqualified,
      estimatedScore: row.score,
      fellBack: row.fellBack,
      maxWeightedScore: row.maxWeightedScore,
    });
  }

  return {
    citations: [{ label: `Ước tính điểm (${target.name})`, source: 'score_estimator' }],
    data: sanitizeUntrustedPayload({
      breakdown,
      cycleName: target.name,
      disclaimer:
        'Đây là điểm ước tính tham khảo dựa trên công thức tự động của đợt; điểm chính thức phụ thuộc vào kết quả thẩm định minh chứng của Hội đồng KSTN.',
      hasDisqualified,
      eligibilityConclusion:
        'Chưa kết luận đủ điều kiện toàn bộ hoặc trúng tuyển; cần kiểm tra các tiêu chí còn thiếu và thẩm định minh chứng.',
      isPartial: breakdown.some((row) => row.estimatedScore === null),
      totalEstimatedScore: Math.round(totalEstimated * 100) / 100,
      totalMaxWeightedScore: Math.round(totalMaxWeighted * 100) / 100,
    }),
    name: 'estimate_student_score',
    suggestedActions: [{ href: '/dashboard/cycles', label: 'Mở Đợt xét tuyển' }],
  };
}
