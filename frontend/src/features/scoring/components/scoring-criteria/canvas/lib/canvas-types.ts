import type {
  CanvasDocumentBlock,
  CriterionInputFieldLike,
} from '@/features/admission-cycles/types/application-form-template.types';

/** Tiêu chí có thể kéo-thả gán vào mẫu đơn (dạng rút gọn, tránh phụ thuộc vòng tròn). */
export interface AssignableCriterionOption {
  code: string;
  inputSchema: CriterionInputFieldLike[];
  maxScore: number;
  name: string;
}

/** Nguồn lưu trữ mẫu đơn cho canvas thiết kế (hiện tại: bộ tiêu chí). */
export interface ApplicationFormCanvasHost {
  /**
   * Danh sách tiêu chí của bộ tiêu chí. Khi có, tab "Biến tự động" trở thành
   * panel kéo-thả gán tiêu chí vào các trường thành tích (Kết quả học tập,
   * Chứng chỉ ngoại ngữ...).
   */
  criteria?: AssignableCriterionOption[];
  editable: boolean;
  fullscreenTitle?: string;
  importTemplateDisabled?: boolean;
  initialBlocks?: CanvasDocumentBlock[] | null;
  onBlocksChange?: (blocks: CanvasDocumentBlock[]) => void;
  onOpenImportTemplate?: () => void;
  onSave: (blocks: CanvasDocumentBlock[]) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
  readOnlyHint: string;
}

export type CanvasDrawerTab = 'VARIABLES' | 'STYLE';

export type CanvasSidebarTab = 'BLOCKS' | CanvasDrawerTab;

export interface CanvasActionRequest {
  kind: 'OPEN_CRITERIA' | 'FOCUS_ORPHAN';
  seq: number;
}

export type FormVariableCategory = 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
