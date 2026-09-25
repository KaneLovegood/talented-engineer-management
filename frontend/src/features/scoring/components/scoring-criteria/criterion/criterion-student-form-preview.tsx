'use client';

import React, { useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';

import { CriterionFormRenderer } from './form-builder/criterion-form-renderer';

export function CriterionStudentFormPreview({
  allowMultipleEvidence = false,
  criterionDescription,
  criterionName,
  fields,
  isMandatory,
  layout,
  maxScore,
  weight = 1,
}: {
  allowMultipleEvidence?: boolean;
  criterionDescription?: string;
  criterionName: string;
  fields: AchievementAttributeField[];
  isMandatory?: boolean;
  layout?: CriterionFormLayout | null;
  maxScore?: number;
  weight?: number;
}) {
  const [testFiles, setTestFiles] = useState<File[]>([]);

  return (
    <div className="space-y-4">
      {/* Shared Criterion Form Renderer for Header, Fields/Blocks, and Evidence Upload */}
      <CriterionFormRenderer
        fields={fields}
        layout={layout}
        mode="preview"
        showHeader={true}
        criterionName={criterionName}
        criterionDescription={criterionDescription}
        isMandatory={isMandatory}
        maxScore={maxScore}
        weight={weight}
        allowMultipleEvidence={allowMultipleEvidence}
        evidenceFiles={testFiles}
        onEvidenceFilesChange={setTestFiles}
      />
    </div>
  );
}

