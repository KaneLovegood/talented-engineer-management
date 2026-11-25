'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';

interface UseTemplateBuilderSourceParams {
  enabled: boolean;
  onHydrate: (payload: {
    admissionBlocks?: CanvasDocumentBlock[];
    applicableCohort?: string;
    criteria?: EvaluationCriterion[];
    description?: string;
    name: string;
    studyPlanConfig?: StudyPlanTemplateConfig;
    templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  }) => void;
  restoredFromDraft: boolean;
  sourceId: string | null;
  type: TemplateLibraryType;
}

/** Hydrates TemplateBuilderView from an existing template when opened with `?sourceId=...`. */
export function useTemplateBuilderSource({
  enabled,
  onHydrate,
  restoredFromDraft,
  sourceId,
  type,
}: UseTemplateBuilderSourceParams) {
  const hydratedSourceIdRef = useRef<string | null>(null);
  const onHydrateRef = useRef(onHydrate);

  useEffect(() => {
    onHydrateRef.current = onHydrate;
  }, [onHydrate]);

  const sourceTemplatesQuery = useQuery({
    enabled: enabled && Boolean(sourceId),
    queryFn: () => listTemplates(),
    queryKey: ['template-library', 'cycle-create-all'],
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!sourceId || restoredFromDraft || hydratedSourceIdRef.current === sourceId) {
      return;
    }
    const source = sourceTemplatesQuery.data?.find((item) => item.id === sourceId);
    if (!source || source.templateType !== type) {
      return;
    }
    hydratedSourceIdRef.current = sourceId;
    const content = source.content ?? {};
    const formObj =
      content.applicationFormTemplate && typeof content.applicationFormTemplate === 'object'
        ? (content.applicationFormTemplate as Record<string, unknown>)
        : content;
    const rawBlocks = Array.isArray(formObj.blocks)
      ? (formObj.blocks as CanvasDocumentBlock[])
      : [];
    const admissionBlocks =
      (type === 'ADMISSION_FORM' || type === 'CRITERIA') && rawBlocks.length > 0
        ? rawBlocks
        : undefined;
    const criteria =
      type === 'CRITERIA' && Array.isArray(content.criteria)
        ? (content.criteria as EvaluationCriterion[])
        : undefined;
    const applicableCohort =
      type === 'CRITERIA' && typeof content.applicableCohort === 'string'
        ? content.applicableCohort.replace(/^K/i, '')
        : undefined;
    const templateKind =
      type === 'CRITERIA' &&
      (content.templateKind === 'ADMISSION' ||
        content.templateKind === 'PROMOTION' ||
        content.templateKind === 'COMPLETION')
        ? content.templateKind
        : undefined;
    const rawStudyPlan =
      type === 'STUDENT_DECLARATION'
        ? (content.templateConfig ?? content.studyPlanTemplate)
        : undefined;
    const studyPlanConfig =
      rawStudyPlan && typeof rawStudyPlan === 'object'
        ? {
            ...DEFAULT_STUDY_PLAN_TEMPLATE,
            ...(rawStudyPlan as Partial<StudyPlanTemplateConfig>),
          }
        : undefined;

    onHydrateRef.current({
      admissionBlocks,
      applicableCohort,
      criteria,
      description: source.description || undefined,
      name: `${source.name} (Bản chỉnh sửa)`,
      studyPlanConfig,
      templateKind,
    });
  }, [restoredFromDraft, sourceId, sourceTemplatesQuery.data, type]);
}
