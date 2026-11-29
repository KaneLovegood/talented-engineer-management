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

/** Nút hành động chính tùy chọn trên thanh đầu trình chỉnh sửa toàn màn hình (vd. Hoàn tất & Kích hoạt). */
export interface CanvasHeaderPrimaryAction {
  disabled?: boolean;
  disabledReason?: string | null;
  isLoading?: boolean;
  label: string;
  loadingLabel?: string;
  mobileLabel?: string;
  onClick: () => void;
}

/** Nguồn lưu trữ mẫu đơn cho canvas thiết kế (hiện tại: bộ tiêu chí). */
export interface ApplicationFormCanvasHost {
  /**
   * Danh sách tiêu chí của bộ tiêu chí. Khi có, tab "Biến tự động" trở thành
   * panel kéo-thả gán tiêu chí vào các trường thành tích (Kết quả học tập,
   * Chứng chỉ ngoại ngữ...).
   */
  criteria?: AssignableCriterionOption[];
  /** Tự mở ngay trình chỉnh sửa toàn màn hình khi mount (mặc định: false). */
  defaultOpenFullscreen?: boolean;
  editable: boolean;
  fullscreenTitle?: string;
  importTemplateDisabled?: boolean;
  initialBlocks?: CanvasDocumentBlock[] | null;
  onBlocksChange?: (blocks: CanvasDocumentBlock[]) => void;
  /** Callback tùy chọn khi người dùng đóng chế độ toàn màn hình (vd. quay lại trang/tab trước đó). */
  onFullscreenClose?: () => void;
  onOpenImportTemplate?: () => void;
  onSave: (blocks: CanvasDocumentBlock[]) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
  /** Nút hành động chính đặt cạnh nút Lưu trên thanh đầu toàn màn hình (vd. Hoàn tất & Kích hoạt). */
  primaryAction?: CanvasHeaderPrimaryAction;
  readOnlyHint: string;
}

export type CanvasSidebarTab = 'BLOCKS' | 'VARIABLES' | 'STYLE';

export interface CanvasActionRequest {
  kind: 'OPEN_CRITERIA' | 'FOCUS_ORPHAN';
  seq: number;
}

export type FormVariableCategory = 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
