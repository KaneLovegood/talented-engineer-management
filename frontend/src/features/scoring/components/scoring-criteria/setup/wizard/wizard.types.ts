import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';

import type { RuleSetSetupProps } from '../rule-set-setup.types';

/** Active step index in the 3-step RuleSet creation wizard. */
export type WizardStep = 1 | 2 | 3;

/** Persistence status shown in the wizard header badge. */
export type WizardSaveStatus = 'idle' | 'local-saved' | 'saving' | 'saved' | 'error';

/** Step 1 form snapshot persisted in localStorage, keyed by userId and sourceSignature. */
export interface WizardStep1Draft {
  sourceSignature: string;
  name: string;
  managingDepartment: string;
  majorCode: string;
  majorName: string;
  applicableCohort: string;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
  publicationScope: PublicationScope;
  description: string;
  savedAt: string;
}

/** Local backup of the Step 3 form template canvas before server sync completes. */
export interface WizardFormBackupRecord {
  blocks: CanvasDocumentBlock[];
  baseUpdatedAt: string | null;
  savedAt: string;
}

/** Props for the 3-step RuleSet creation wizard wrapper and inner flow. */
export interface RuleSetCreateWizardProps extends Pick<
  RuleSetSetupProps,
  | 'initialSystemTemplateId'
  | 'initialSourceRuleSetId'
  | 'initialLibraryTemplateId'
  | 'initialTemplateKind'
  | 'initialApplicableCohort'
  | 'initialFacultyCode'
  | 'initialMajorCode'
  | 'initialName'
  | 'initialDescription'
  | 'onCancel'
  | 'onCreated'
> {
  initialRuleSetId?: string;
  initialVersionId?: string;
  initialStep?: WizardStep;
  onActivated?: (ruleSetId: string, versionId: string) => void;
  onNonResumableDraft?: (ruleSetId: string, versionId?: string) => void;
}
