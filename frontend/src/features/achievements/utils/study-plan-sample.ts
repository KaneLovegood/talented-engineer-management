import type { StudyPlanData, StudyPlanItem } from '@/features/achievements/types/achievement.types';
import {
  resolveStudyPlanColumns,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';

export const SAMPLE_STUDY_PLAN_STUDENT = {
  studentName: 'Nguyễn Văn A',
  studentCode: '21000123',
  submittedAt: '2026-09-05T08:00:00.000Z',
} as const;

const BASE_SAMPLE_ITEMS: Array<{
  description: string;
  endDate: string;
  expectedOutcome: string;
  id: string;
  stage: string;
  startDate: string;
  title: string;
}> = [
  {
    id: 'sample-sp-1',
    stage: 'Học kỳ 1',
    startDate: '2026-09-01',
    endDate: '2027-01-15',
    title: 'Học kỳ 1 – Nền tảng chuyên ngành & NCKH',
    description:
      'Hoàn thành các học phần chuyên ngành KSTN (18 tín chỉ), tham gia nhóm nghiên cứu và đăng ký đề tài NCKH sinh viên.',
    expectedOutcome: 'GPA học kỳ ≥ 3.6; hoàn thiện đề cương NCKH; điểm rèn luyện ≥ 85.',
  },
  {
    id: 'sample-sp-2',
    stage: 'Học kỳ 2',
    startDate: '2027-02-01',
    endDate: '2027-06-15',
    title: 'Học kỳ 2 – Triển khai đề tài & thi học thuật',
    description:
      'Thực hiện đề tài NCKH sinh viên cấp Trường, tham dự cuộc thi học thuật chuyên ngành và thi chuẩn ngoại ngữ IELTS.',
    expectedOutcome: 'Nghiệm thu đề tài NCKH đạt loại Tốt; đạt IELTS ≥ 6.5; GPA tích lũy ≥ 3.65.',
  },
  {
    id: 'sample-sp-3',
    stage: 'Học kỳ Hè',
    startDate: '2027-07-01',
    endDate: '2027-08-20',
    title: 'Học kỳ Hè – Dự án thực tế & công bố khoa học',
    description:
      'Thực tập chuyên môn tại doanh nghiệp đối tác và hoàn thiện bài báo tham dự hội nghị khoa học sinh viên.',
    expectedOutcome: 'Hoàn thành dự án thực tế có xác nhận doanh nghiệp; gửi 01 bài báo hội nghị.',
  },
];

const BUILTIN_FIELD_KEYS = new Set(['dateRange', 'title_description', 'expectedOutcome']);

export function buildSampleStudyPlanData(templateConfig: StudyPlanTemplateConfig): StudyPlanData {
  const columns = resolveStudyPlanColumns(templateConfig);
  const customCols = columns.filter((col) => !BUILTIN_FIELD_KEYS.has(col.fieldKey));

  const items: StudyPlanItem[] = BASE_SAMPLE_ITEMS.map((base, idx) => {
    const customValues: Record<string, string> = {};
    for (const col of customCols) {
      if (col.type === 'dateRange') {
        customValues[col.id] =
          `${base.startDate.split('-').reverse().join('/')} – ${base.endDate.split('-').reverse().join('/')}`;
      } else if (col.type === 'text') {
        customValues[col.id] = `Mốc hoàn thành #${idx + 1}`;
      } else {
        customValues[col.id] = `Nội dung minh họa cho "${col.label}" (giai đoạn ${idx + 1}).`;
      }
    }

    return {
      id: base.id,
      stage: base.stage,
      title: base.title,
      description: base.description,
      goals: base.description,
      expectedOutcome: base.expectedOutcome,
      startDate: base.startDate,
      endDate: base.endDate,
      ...(customCols.length > 0 ? { customValues } : {}),
    };
  });

  return {
    programName: 'Chương trình Kỹ sư Tài năng – Kỹ thuật phần mềm',
    academicYear: '2026 – 2027',
    cohortCode: 'K21 (2025 – 2029)',
    studyGoals:
      'Duy trì GPA tích lũy ≥ 3.6/4.0, đạt chuẩn ngoại ngữ IELTS 6.5+ và hoàn thành ít nhất 01 đề tài Nghiên cứu khoa học sinh viên cấp Trường/Bộ trong năm học.',
    templateConfig,
    items,
  };
}

export function getStudyPlanPreviewProps(
  templateConfig: StudyPlanTemplateConfig,
  withSample: boolean,
) {
  if (!withSample) {
    return {
      studyPlan: { items: [], templateConfig },
      studentCode: undefined,
      studentName: undefined,
      submittedAt: undefined,
    };
  }
  return {
    studyPlan: buildSampleStudyPlanData(templateConfig),
    studentCode: SAMPLE_STUDY_PLAN_STUDENT.studentCode,
    studentName: SAMPLE_STUDY_PLAN_STUDENT.studentName,
    submittedAt: SAMPLE_STUDY_PLAN_STUDENT.submittedAt,
  };
}
