import type {
  ActiveCycleCriterionResponse,
  ActiveCycleResponse,
} from '../achievements/achievement.types';
import { normalizeVietnameseText } from './ai-knowledge.data';

export const ADMISSION_ADVICE_RULE =
  'Tư vấn xét tuyển: tra cứu tiêu chí của đúng đợt bằng get_cycle_details_and_criteria; nếu nhiều đợt chưa xác định, hỏi tên đợt, không tự chọn. Nêu tên đợt làm căn cứ. Phân biệt điều kiện nộp hồ sơ, điểm ước tính và kết quả trúng tuyển. GPA 3.2 chỉ là giả định người hỏi cung cấp: xác định thang điểm và kỳ tính GPA, đối chiếu điều kiện/công thức thực tế, không tự quy đổi thang điểm hoặc bịa ngưỡng. Chỉ kết luận về tiêu chí có đủ dữ liệu; thiếu dữ liệu không có nghĩa là không đạt. Hỏi các thông tin còn thiếu, yêu cầu minh chứng; không khẳng định đủ điều kiện toàn bộ hay trúng tuyển chỉ từ GPA. Dùng estimate_student_score với đúng mã tiêu chí và khóa trường vừa tra cứu khi cần tính điểm; cấu hình chuyên biệt/manual chưa được công cụ hỗ trợ thì nói rõ giới hạn. Khi dữ liệu tiêu chí bị cắt ngắn, gọi công cụ để lấy đầy đủ trước khi kết luận.';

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
    const text = ` ${normalizeVietnameseText(context).replaceAll(/[^a-z0-9]+/g, ' ')} `;
    const mentioned = cycles.filter((c) => {
      const name = normalizeVietnameseText(c.name)
        .replaceAll(/[^a-z0-9]+/g, ' ')
        .trim();
      return name.length >= 4 && text.includes(` ${name} `);
    });
    if (mentioned.length) {
      return mentioned.length === 1 ? mentioned[0] : undefined;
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

export function admissionSnapshot(data?: Record<string, unknown>): string {
  if (!data) {
    return '';
  }
  const criteria = (data.criteria ?? []) as Array<{ code: string; name: string }>;
  const names = criteria.map((c) => `${c.code}: ${c.name}`).join('; ');
  const detail = JSON.stringify(data);
  const limit = 16000;
  return `Dữ liệu xét tuyển hiện tại (chỉ đọc):\nDanh mục tiêu chí: ${names}\n${
    detail.length > limit
      ? `${detail.slice(0, limit)}\n[Dữ liệu bị rút gọn: gọi get_cycle_details_and_criteria để đọc đầy đủ.]`
      : detail
  }`;
}
