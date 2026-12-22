import { normalizeVietnameseText } from './ai-knowledge.data';

interface CriterionSummaryRow {
  code?: string;
  condition?: string | null;
  creditConfig?: unknown;
  description?: string | null;
  evidence?: string | null;
  gpaConfig?: unknown;
  isMandatory?: boolean;
  maxScore?: number | null;
  name?: string;
  pointsDescription?: string | null;
  professionalTrainingConfig?: unknown;
  scoring?: {
    groups?: Array<{
      disqualifyIfUnmatched?: boolean;
      fieldKey?: string;
      linear?: {
        baseScore?: number;
        cap?: number;
        pointsPerUnit?: number;
        scorePerUnit?: number;
        threshold?: number;
        unitSize?: number;
      } | null;
      matrix?: Array<{ score?: number }>;
      method?: string;
      tiers?: Array<{
        max?: number;
        min?: number;
        optionValue?: string;
        score?: number;
      }>;
    }>;
  } | null;
  scoringMethods?: string[];
  weight?: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERATED_CODE_RE = /^[A-Z0-9_]{20,}$/;

const SCORING_METHOD_VI: Record<string, string> = {
  LINEAR: 'tuyến tính',
  MANUAL: 'chấm thủ công',
  MATRIX: 'bảng quy đổi',
  TIER: 'theo bậc',
  TIERED: 'theo bậc',
  TIERS: 'theo bậc',
};

const PURE_LIST_INCLUDE_RE =
  /\b(tieu chi|bo tieu chi|gom nhung|gom gi|nhung tieu chi nao|liet ke|cac thanh tich|nhung thanh tich|thanh tich gi|can(?: phai)? nop(?: cac| nhung)? (?:thanh tich|minh chung|gi))\b/;
const PURE_LIST_EXCLUDE_RE =
  /\b(gpa|ielts|toeic|uoc tinh|tinh thu|duoc may diem|bao nhieu diem|neu|vi du|so sanh|phan tich|cach nop|huong dan|o dau|lam sao|cong thuc|du dieu kien|dieu kien|giai thich|chi tiet|co xet|dc xet|co duoc khong|quy dinh.*minh chung|dinh dang|dung luong|tai len|con \d)\b|\d[.,]\d/;

export function isInternalCriterionCode(code?: string): boolean {
  const trimmed = code?.trim() ?? '';
  return !trimmed || UUID_RE.test(trimmed) || GENERATED_CODE_RE.test(trimmed);
}

export function formatScoringMethodVi(raw: string): string {
  const key = raw.trim().toUpperCase();
  return SCORING_METHOD_VI[key] ?? raw.trim().toLowerCase();
}

export function formatScoringMethodsVi(criterion: CriterionSummaryRow): string {
  const methods = criterion.scoringMethods?.length
    ? criterion.scoringMethods
    : (criterion.scoring?.groups ?? []).map((g) => g.method ?? '').filter(Boolean);
  const unique = [...new Set(methods.map(formatScoringMethodVi).filter(Boolean))];
  if (unique.length > 0) {
    return unique.join(', ');
  }
  return criterion.gpaConfig || criterion.creditConfig || criterion.professionalTrainingConfig
    ? 'quy tắc chuyên biệt'
    : 'chấm thủ công';
}

function summarizeGroupRules(
  group: NonNullable<NonNullable<CriterionSummaryRow['scoring']>['groups']>[number],
): string {
  const parts: string[] = [];
  if (group.tiers?.length) {
    const tierText = group.tiers.slice(0, 4).map((t) => {
      if (t.optionValue) {
        return `${t.optionValue}→${t.score ?? 0}đ`;
      }
      if (t.min !== undefined && t.max !== undefined) {
        return `${t.min}-${t.max}→${t.score ?? 0}đ`;
      }
      if (t.min !== undefined) {
        return `≥${t.min}→${t.score ?? 0}đ`;
      }
      if (t.max !== undefined) {
        return `≤${t.max}→${t.score ?? 0}đ`;
      }
      return `${t.score ?? 0}đ`;
    });
    parts.push(tierText.join(', '));
  } else if (group.linear) {
    const perUnit = group.linear.scorePerUnit ?? group.linear.pointsPerUnit;
    const cap = group.linear.cap !== undefined ? `, trần ${group.linear.cap}đ` : '';
    const step = perUnit !== undefined ? `, +${perUnit}đ/${group.linear.unitSize ?? 1}` : '';
    parts.push(`ngưỡng ${group.linear.threshold ?? 0}${step}${cap}`);
  } else if (group.matrix?.length) {
    const scores = group.matrix.map((c) => Number(c.score ?? 0)).filter((n) => Number.isFinite(n));
    if (scores.length) {
      parts.push(`bảng quy đổi (${Math.min(...scores)}–${Math.max(...scores)}đ)`);
    }
  }
  if (group.disqualifyIfUnmatched) {
    parts.push('không đạt mức bị loại');
  }
  return parts.join('; ');
}

function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

function effectiveMaxScore(c: CriterionSummaryRow): number | null {
  if (c.maxScore === null || c.maxScore === undefined || Number.isNaN(Number(c.maxScore))) {
    return null;
  }
  const weight = Number(c.weight ?? 1);
  return roundScore(Number(c.maxScore) * (Number.isFinite(weight) && weight > 0 ? weight : 1));
}

function clipText(raw: unknown, maxChars: number): string {
  const clean = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > maxChars ? `${clean.slice(0, maxChars - 1).trimEnd()}…` : clean;
}

export function isPureCriteriaListQuery(userMessage: string): boolean {
  const normalized = normalizeVietnameseText(userMessage);
  return PURE_LIST_INCLUDE_RE.test(normalized) && !PURE_LIST_EXCLUDE_RE.test(normalized);
}

function readCycleName(data: Record<string, unknown>, fallback: string): string {
  const nested = (data.cycle as { name?: unknown } | undefined)?.name;
  return clipText(data.name ?? data.cycleName ?? nested ?? fallback, 120);
}

export function formatCriteriaMarkdownReply(data: Record<string, unknown>): string {
  if (data.requiresCycleSelection) {
    const cycles = (data.availableCycles ?? []) as Array<{ name?: string }>;
    const list = cycles
      .slice(0, 8)
      .map((c) => `- **${clipText(c.name, 90)}**`)
      .join('\n');
    return `Hiện có nhiều đợt xét tuyển phù hợp. Bạn muốn xem tiêu chí của đợt nào?\n\n${list}`;
  }
  const criteria = (data.criteria ?? []) as CriterionSummaryRow[];
  if (criteria.length === 0 && typeof data.message === 'string' && data.message.trim()) {
    return clipText(data.message, 220);
  }
  const cycleName = readCycleName(data, 'đợt xét tuyển hiện tại');
  if (criteria.length === 0) {
    return `Đợt **${cycleName}** hiện chưa có tiêu chí xét tuyển được công bố.`;
  }

  let totalMax = 0;
  let hasMax = false;
  const lines = criteria.map((c) => {
    const name = clipText(c.name || 'Tiêu chí', 90);
    const mandatory = c.isMandatory ? ' *(Bắt buộc)*' : '';
    const max = effectiveMaxScore(c);
    if (max !== null) {
      totalMax += max;
      hasMax = true;
    }
    const maxPart = max !== null ? ` — tối đa **${max} điểm**` : '';
    const methodPart = ` (${formatScoringMethodsVi(c)})`;
    const cond = clipText(c.condition, 110);
    const evidence = clipText(c.evidence, 90);
    const extra = [cond ? `điều kiện: ${cond}` : '', evidence ? `minh chứng: ${evidence}` : '']
      .filter(Boolean)
      .join('; ');
    return `- **${name}**${mandatory}${maxPart}${methodPart}${extra ? `\n  ${extra}` : ''}`;
  });

  const totalLine = hasMax ? `\n\n**Tổng điểm tối đa:** **${roundScore(totalMax)} điểm**` : '';
  return [
    `Tiêu chí của **${cycleName}**:`,
    '',
    lines.join('\n'),
    totalLine,
    '',
    'Bạn muốn xem chi tiết điều kiện/minh chứng tiêu chí nào, hoặc nhập GPA/chứng chỉ để mình đối chiếu thử?',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function formatAdmissionSnapshot(
  data?: Record<string, unknown>,
  detailLevel: 'compact' | 'rich' = 'compact',
): string {
  if (!data) {
    return '';
  }
  const isRich = detailLevel === 'rich';
  if (data.requiresCycleSelection) {
    const cycles = (data.availableCycles ?? []) as Array<{ name?: string }>;
    const names = cycles
      .slice(0, 8)
      .map((c) => clipText(c.name, 70))
      .join('; ');
    return `Chưa xác định duy nhất đợt xét tuyển. Các đợt hiện có: ${names}. Hỏi người dùng chọn tên đợt.`;
  }
  const criteria = (data.criteria ?? []) as CriterionSummaryRow[];
  const cycleName = readCycleName(data, '');
  if (criteria.length === 0) {
    return typeof data.message === 'string' ? clipText(data.message, 200) : '';
  }

  let totalMax = 0;
  let hasMax = false;
  const maxLines = criteria.slice(0, 20).map((c) => {
    const max = effectiveMaxScore(c);
    if (max !== null) {
      totalMax += max;
      hasMax = true;
    }
    const label = isInternalCriterionCode(c.code)
      ? clipText(c.name, 60)
      : `${clipText(c.name, 50)} [${c.code}]`;
    const parts = [
      c.isMandatory ? 'bắt buộc' : '',
      max !== null ? `tối đa ${max}đ` : '',
      formatScoringMethodsVi(c),
    ].filter(Boolean);
    const rules = (c.scoring?.groups ?? [])
      .slice(0, isRich ? 3 : 2)
      .map(summarizeGroupRules)
      .filter(Boolean)
      .join(' | ');
    const cond = clipText(c.condition, isRich ? 100 : 65);
    const ev = clipText(c.evidence, isRich ? 80 : 50);
    const tail = [cond ? `ĐK: ${cond}` : '', rules ? `Mức: ${rules}` : '', ev ? `MC: ${ev}` : '']
      .filter(Boolean)
      .join('; ');
    return `- ${label} (${parts.join(', ')})${tail ? `: ${tail}` : ''}`;
  });

  const totalText = hasMax ? `\nTổng điểm tối đa: ${roundScore(totalMax)}đ` : '';
  const header = `Dữ liệu đợt xét tuyển "${cycleName}" (chỉ đọc; không in mã UUID/tên enum tiếng Anh; trả lời ngắn gọn):`;
  const text = `${header}\n${maxLines.join('\n')}${totalText}`;
  const limit = isRich ? 3200 : 1800;
  return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
}
