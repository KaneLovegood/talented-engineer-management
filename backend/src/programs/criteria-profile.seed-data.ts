import type {
  CriteriaValidationStatus,
  CriterionGroup,
  CriterionRuleStatus,
} from './schemas/criteria-profile.schema';

interface CriteriaItemSeed {
  code: string;
  condition: string;
  evidence: string;
  group: CriterionGroup;
  name: string;
  note?: string;
  pointsDescription: string;
  ruleType: string;
  status: CriterionRuleStatus;
}

export interface CriteriaProfileSeed {
  code: string;
  criterionCount: number;
  isActive: boolean;
  items: CriteriaItemSeed[];
  policies: string[];
  summary: string;
  title: string;
  universityYear: number;
  unresolvedQuestions: string[];
  validationStatus: CriteriaValidationStatus;
  versionCode: string;
}

const UNIVERSITY_RESULT_EVIDENCE =
  'Dữ liệu kết quả học tập do IUH cung cấp; sinh viên không phải tải file.';
const PDF_EVIDENCE =
  'Đúng 1 file PDF cho tiêu chí, dung lượng tối đa 10 MB.';

const COMMON_POLICIES = [
  'Chỉ thành tích hoặc minh chứng đã được duyệt mới được tính điểm.',
  'GPA và điểm rèn luyện do trường cung cấp; các tiêu chí còn lại yêu cầu đúng 1 file PDF, tối đa 10 MB.',
  'Không tự động loại chứng chỉ chỉ vì đã hết hạn, trừ khi phiên bản quy tắc sau này quy định khác.',
  'Không giới hạn điểm GPA, điểm từng tiêu chí hoặc tổng điểm.',
];

export const YEAR_1_CRITERIA_PROFILE: CriteriaProfileSeed = {
  code: 'KSTN-Y1',
  criterionCount: 10,
  isActive: false,
  items: [
    {
      code: 'Y1_CREDITS_PASSED',
      condition: 'Số tín chỉ đạt ≥ 38',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Tín chỉ đã đạt',
      pointsDescription: '10 điểm khi đạt điều kiện',
      ruleType: 'NUMERIC_RANGE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_CREDITS_FAILED',
      condition: 'Số tín chỉ không đạt = 0',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Không có tín chỉ không đạt',
      pointsDescription: '10 điểm khi bằng 0; có từ 1 tín chỉ không đạt nhận 0 điểm',
      ruleType: 'EXACT_VALUE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_GPA',
      condition: 'GPA năm 1 ≥ 3.20',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'GPA năm 1',
      note: 'Dùng số thập phân chính xác để tránh sai biên.',
      pointsDescription: '50 điểm tại GPA 3.20; mỗi +0.01 GPA cộng 1 điểm; không giới hạn',
      ruleType: 'FORMULA',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_CONDUCT_SCORE',
      condition: 'Điểm rèn luyện trung bình năm 1 ≥ 80',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Điểm rèn luyện năm 1',
      pointsDescription: '30 điểm khi đạt điều kiện',
      ruleType: 'NUMERIC_RANGE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_ENGLISH',
      condition: 'TOEIC tổng ≥ 450 hoặc tương đương CEFR B1 / Khung Việt Nam bậc 3 trở lên',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Năng lực tiếng Anh',
      note: 'Không yêu cầu từng kỹ năng TOEIC độc lập đạt ngưỡng.',
      pointsDescription: '20 điểm',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_SPECIALTY_COMPETITION',
      condition: 'Có giấy chứng nhận giải thưởng hoặc huy chương từ cuộc thi chuyên môn',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Thành tích thi chuyên môn',
      note: 'Xét theo hạng giải hoặc huy chương được ghi trên giấy chứng nhận.',
      pointsDescription:
        'Giải nhất/HCV: 20; giải nhì/HCB: 15; giải ba/HCĐ: 10; giải khuyến khích: 5 điểm',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_RESEARCH',
      condition: 'Có công bố hội nghị khoa học',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Nghiên cứu khoa học',
      pointsDescription: '20 điểm cho thành tích đủ điều kiện',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_PROFESSIONAL_TRAINING',
      condition: 'Có chứng nhận khóa học trực tuyến hoặc trực tiếp đúng chuyên môn',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Bồi dưỡng chuyên môn',
      note:
        'Cán bộ duyệt đối chiếu nội dung đúng chuyên môn và thời lượng trên chứng nhận/minh chứng PDF; chỉ minh chứng được duyệt mới tính điểm.',
      pointsDescription: 'Khóa học đúng chuyên môn >= 3 giờ: 20; < 3 giờ: 10 điểm',
      ruleType: 'NUMERIC_RANGE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_OTHER_LANGUAGE',
      condition: 'Chứng chỉ ngoại ngữ khác đạt bậc B1 hoặc tương đương trở lên theo thang của ngoại ngữ đó',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Ngoại ngữ khác',
      note:
        'Cán bộ duyệt xác định bậc B1 hoặc mức tương đương theo thang được công nhận của ngoại ngữ ghi trên chứng chỉ.',
      pointsDescription: '20 điểm khi đạt bậc B1 hoặc tương đương trở lên',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y1_COMMUNITY_SERVICE',
      condition: 'Có minh chứng hoạt động phục vụ cộng đồng',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Phục vụ cộng đồng',
      pointsDescription: '10 điểm cho thành tích đủ điều kiện',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
  ],
  policies: COMMON_POLICIES,
  summary: '4 tiêu chí bắt buộc và 6 tiêu chí ưu tiên cho sinh viên năm đại học thứ nhất.',
  title: 'Bộ tiêu chí KSTN năm 1',
  universityYear: 1,
  unresolvedQuestions: [],
  validationStatus: 'VALID',
  versionCode: '1.3',
};

export const YEAR_2_CRITERIA_PROFILE: CriteriaProfileSeed = {
  code: 'KSTN-Y2',
  criterionCount: 12,
  isActive: false,
  items: [
    {
      code: 'Y2_CREDITS_PASSED',
      condition: 'Số tín chỉ đạt ≥ 38',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Tín chỉ đã đạt',
      pointsDescription: '5 điểm khi đạt điều kiện',
      ruleType: 'NUMERIC_RANGE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_CREDITS_FAILED',
      condition: 'Số tín chỉ không đạt = 0',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Không có tín chỉ không đạt',
      pointsDescription: '5 điểm khi bằng 0; có từ 1 tín chỉ không đạt nhận 0 điểm',
      ruleType: 'EXACT_VALUE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_GPA',
      condition: 'GPA năm 2 ≥ 3.20',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'GPA năm 2',
      note: 'Dùng số thập phân chính xác để tránh sai biên.',
      pointsDescription: '30 điểm tại GPA 3.20; mỗi +0.01 GPA cộng 1 điểm; không giới hạn',
      ruleType: 'FORMULA',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_CONDUCT_SCORE',
      condition: 'Điểm rèn luyện trung bình năm 2 > 80',
      evidence: UNIVERSITY_RESULT_EVIDENCE,
      group: 'MANDATORY',
      name: 'Điểm rèn luyện năm 2',
      pointsDescription: '20 điểm khi đạt điều kiện',
      ruleType: 'NUMERIC_RANGE',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_ENGLISH',
      condition: 'TOEIC tổng ≥ 450 hoặc tương đương CEFR B1 / Khung Việt Nam bậc 3 trở lên',
      evidence: PDF_EVIDENCE,
      group: 'MANDATORY',
      name: 'Năng lực tiếng Anh bắt buộc',
      pointsDescription: '20 điểm',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_RESEARCH',
      condition: 'Có ít nhất 1 thành tích nghiên cứu khoa học',
      evidence: PDF_EVIDENCE,
      group: 'MANDATORY',
      name: 'Nghiên cứu khoa học bắt buộc',
      note: 'Chưa xác nhận cách tính khi có nhiều thành tích nghiên cứu.',
      pointsDescription: '20 điểm theo nguồn; cách cộng nhiều thành tích còn chờ xác nhận',
      ruleType: 'COUNT_BASED',
      status: 'OPEN',
    },
    {
      code: 'Y2_ENGLISH_PRIORITY',
      condition: 'Điểm tiếng Anh ≥ 550',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Năng lực tiếng Anh ưu tiên',
      note: 'Chưa có bảng quy đổi tương đương cho ngưỡng 550.',
      pointsDescription: '20 điểm theo nguồn',
      ruleType: 'NUMERIC_RANGE',
      status: 'OPEN',
    },
    {
      code: 'Y2_SPECIALTY_COMPETITION',
      condition: 'Có giấy chứng nhận giải thưởng hoặc huy chương từ cuộc thi chuyên môn',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Thành tích thi chuyên môn',
      note: 'Xét theo hạng giải hoặc huy chương được ghi trên giấy chứng nhận.',
      pointsDescription:
        'Giải nhất/HCV: 20; giải nhì/HCB: 15; giải ba/HCĐ: 10; giải khuyến khích: 5 điểm',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_RESEARCH_PRIORITY',
      condition: 'Có công bố hội nghị khoa học',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Nghiên cứu khoa học ưu tiên',
      pointsDescription: '20 điểm cho thành tích đủ điều kiện',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_PROFESSIONAL_TRAINING',
      condition: 'Có chứng nhận khóa học chuyên môn trực tuyến hoặc trực tiếp',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Bồi dưỡng chuyên môn',
      pointsDescription: '20 điểm cho thành tích đủ điều kiện',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_OTHER_LANGUAGE',
      condition: 'Chứng chỉ ngoại ngữ khác đạt bậc B1 hoặc tương đương trở lên theo thang của ngoại ngữ đó',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Ngoại ngữ khác',
      note:
        'Cán bộ duyệt xác định bậc B1 hoặc mức tương đương theo thang được công nhận của ngoại ngữ ghi trên chứng chỉ.',
      pointsDescription: '20 điểm khi đạt bậc B1 hoặc tương đương trở lên',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
    {
      code: 'Y2_COMMUNITY_SERVICE',
      condition: 'Có minh chứng hoạt động phục vụ cộng đồng',
      evidence: PDF_EVIDENCE,
      group: 'PRIORITY',
      name: 'Phục vụ cộng đồng',
      pointsDescription: '10 điểm cho thành tích đủ điều kiện',
      ruleType: 'CATEGORY_MATCH',
      status: 'CONFIRMED',
    },
  ],
  policies: COMMON_POLICIES,
  summary: '6 tiêu chí bắt buộc và 6 tiêu chí ưu tiên cho sinh viên năm đại học thứ hai.',
  title: 'Bộ tiêu chí KSTN năm 2',
  universityYear: 2,
  unresolvedQuestions: [
    'Cách tính nhiều thành tích nghiên cứu khoa học.',
    'Quy đổi tương đương tiêu chí tiếng Anh ưu tiên từ 550 điểm.',
    'Bộ tiêu chí năm 2 có áp dụng cho các loại đợt xét khác hay không.',
  ],
  validationStatus: 'BLOCKED',
  versionCode: '1.2',
};

/**
 * Reference data for the K18 admission cohort. Keep this separate from the
 * generic Year-1 profile because profiles may already be pinned to programs
 * and evaluation cycles.
 */
export const K18_ADMISSION_CRITERIA_PROFILE: CriteriaProfileSeed = {
  ...YEAR_1_CRITERIA_PROFILE,
  code: 'KSTN-K18',
  isActive: true,
  summary:
    'Bộ tiêu chí mẫu cho đợt xét tuyển đầu vào KSTN K18, áp dụng sau khi sinh viên hoàn thành năm đại học thứ nhất.',
  title: 'Bộ tiêu chí cho KSTN K18',
  versionCode: '1.0',
};
