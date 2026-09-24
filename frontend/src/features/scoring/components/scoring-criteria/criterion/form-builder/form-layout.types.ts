import type {
  CriterionBlockType,
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionSectionBlock,
  CriterionTextBlock,
  QuestionControl,
} from '@/features/scoring/types/scoring.types';

export type {
  CriterionBlockType,
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionSectionBlock,
  CriterionTextBlock,
  QuestionControl,
};

export type FormBuilderTab = 'form' | 'settings';

export interface FormBuilderState {
  activeBlockId: string | null;
  activeTab: FormBuilderTab;
}
