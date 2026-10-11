export type {
  CanvasBlockStyle,
  CanvasBlockType,
  CanvasDocumentBlock,
} from './application-form-template/canvas-block.types';
export {
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from './application-form-template/template-config.types';
export type { ApplicationFormTemplateConfig } from './application-form-template/template-config.types';
export {
  AVAILABLE_FORM_VARIABLES,
  SAMPLE_STUDENT_DATA,
  VARIABLE_FRIENDLY_NAMES,
} from './application-form-template/form-variables.types';
export type { FormVariableItem } from './application-form-template/form-variables.types';
export {
  extractCriterionCodes,
  fillCriterionPlaceholders,
  fillFormPlaceholders,
  formatHtmlWithBadges,
  formatHtmlWithSample,
} from './application-form-template/placeholder-utils';
export type { CriterionInputFieldLike } from './application-form-template/placeholder-utils';

export { illustrateCriterionInput } from '@/features/admission-cycles/lib/application-form-criterion-preview';
