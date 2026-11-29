export type {
  CanvasBlockStyle,
  CanvasBlockType,
  CanvasDocumentBlock,
  CriterionFieldSeparator,
} from './application-form-template/canvas-block.types';
export type { FormVariableItem } from './application-form-template/form-variables.types';
export {
  AVAILABLE_FORM_VARIABLES,
  SAMPLE_STUDENT_DATA,
  VARIABLE_FRIENDLY_NAMES,
} from './application-form-template/form-variables.types';
export type { CriterionInputFieldLike } from './application-form-template/placeholder-utils';
export {
  escapeHtml,
  extractCriterionCodes,
  fillCriterionPlaceholders,
  fillFormPlaceholders,
  formatHtmlWithBadges,
  formatHtmlWithSample,
  sanitizeHtml,
} from './application-form-template/placeholder-utils';
export type { ApplicationFormTemplateConfig } from './application-form-template/template-config.types';
export {
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from './application-form-template/template-config.types';
export { illustrateCriterionInput } from '@/features/admission-cycles/lib/application-form-criterion-preview';
