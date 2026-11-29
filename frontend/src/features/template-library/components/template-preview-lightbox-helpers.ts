import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';

export function extractAdmissionBlocks(content: Record<string, unknown>): CanvasDocumentBlock[] {
  const rawBlocks = Array.isArray(content.blocks) ? (content.blocks as CanvasDocumentBlock[]) : [];
  if (rawBlocks.length === 0) {
    return DEFAULT_CANVAS_BLOCKS;
  }
  const hasLegacyGroupedBlock = rawBlocks.some(
    (block) => block.type === 'STUDENT_INFO' || block.type === 'ACHIEVEMENT_LIST',
  );
  return hasLegacyGroupedBlock ? DEFAULT_CANVAS_BLOCKS : rawBlocks;
}

export function extractStudyPlanConfig(content: Record<string, unknown>): StudyPlanTemplateConfig {
  const rawConfig = content.templateConfig ?? content.studyPlanTemplate;
  if (rawConfig && typeof rawConfig === 'object') {
    return {
      ...DEFAULT_STUDY_PLAN_TEMPLATE,
      ...(rawConfig as Partial<StudyPlanTemplateConfig>),
    };
  }
  return DEFAULT_STUDY_PLAN_TEMPLATE;
}

export function getSampleToggleTooltip(isPreviewWithSample: boolean, isAdmissionForm: boolean) {
  if (isPreviewWithSample) {
    return isAdmissionForm
      ? 'Ẩn dữ liệu sinh viên mẫu để xem biến trường gốc'
      : 'Ẩn dữ liệu mẫu để xem mẫu trống';
  }
  return isAdmissionForm
    ? 'Hiển thị dữ liệu sinh viên mẫu trên tờ đơn'
    : 'Điền dữ liệu mẫu vào bản kế hoạch học tập';
}
