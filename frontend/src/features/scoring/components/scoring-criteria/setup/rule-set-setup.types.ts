import type { CreateRuleSetInput, ScoringRuleSet } from '@/features/scoring/types/scoring.types';

export const ROLE_TITLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export interface RuleSetSetupProps {
  mode?: 'create' | 'detail';
  layout?: 'sheet' | 'embedded' | 'plain';
  ruleSet?: ScoringRuleSet | null;
  isEditable?: boolean;
  isEditing?: boolean;
  formId?: string;
  onSavingChange?: (saving: boolean) => void;
  onUpdated?: (updated: ScoringRuleSet) => void | Promise<void>;
  initialSystemTemplateId?: string;
  initialSourceRuleSetId?: string;
  initialLibraryTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialFacultyCode?: string;
  initialMajorCode?: string;
  initialName?: string;
  initialDescription?: string;
  onCreated?: (ruleSet: ScoringRuleSet) => Promise<void>;
  onCancel?: () => void;
}
