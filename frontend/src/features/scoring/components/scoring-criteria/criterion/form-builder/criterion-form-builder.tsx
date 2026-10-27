'use client';

import React, { useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { EnglishBenchmarkModal } from '@/features/scoring/components/scoring-criteria/dialogs/english-benchmark-modal';
import type {
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewTab } from '@/features/scoring/utils/criterion-preview';

import { useBuilderDragAndDrop } from './builder/hooks/use-builder-dnd';
import { useBuilderActiveBlock, useBuilderQuestions } from './builder/hooks/use-builder-questions';
import { BuilderBlocksList } from './builder/ui/blocks-list';
import { BuilderTitleCard } from './builder/ui/title-card';
import { CriterionFormHeader } from './criterion-form-header';
import { FormBuilderToolbar } from './form-builder-toolbar';
import { normalizeFormLayout } from './form-layout.adapter';

export interface CriterionFormBuilderProps {
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  fields: AchievementAttributeField[];
  setFields: React.Dispatch<React.SetStateAction<AchievementAttributeField[]>>;
  scoringGroups: ScoringGroup[];
  setScoringGroups: React.Dispatch<React.SetStateAction<ScoringGroup[]>>;
  formLayout: CriterionFormLayout;
  setFormLayout: React.Dispatch<React.SetStateAction<CriterionFormLayout>>;
  hasMaxScoreCap: boolean;
  setHasMaxScoreCap: (cap: boolean) => void;
  maxScore: number;
  setMaxScore: (score: number) => void;
  calculatedTheoreticalMax: number | null;
  weight: number;
  setWeight: (w: number) => void;
  isMandatory: boolean;
  setIsMandatory: (m: boolean) => void;
  allowMultipleEvidence: boolean;
  setAllowMultipleEvidence: (a: boolean) => void;
  hasEvidence?: boolean;
  setHasEvidence?: (has: boolean) => void;
  ruleSetName?: string;
  versionNumber?: number;
  isEditing: boolean;
  isDirty?: boolean;
  canCreateTemplate: boolean;
  isSavingTemplate: boolean;
  isSubmitting: boolean;
  onOpenTemplatePicker: () => void;
  onSaveAsTemplate: () => void;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent | React.MouseEvent) => void;
  onDelete?: () => void;
}

export function CriterionFormBuilder({
  allowMultipleEvidence,
  calculatedTheoreticalMax,
  canCreateTemplate,
  description,
  fields,
  formLayout,
  hasMaxScoreCap,
  isDirty = true,
  isEditing,
  isMandatory,
  isSavingTemplate,
  isSubmitting,
  maxScore,
  name,
  onClose,
  onDelete,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  setDescription,
  setFields,
  setFormLayout,
  setIsMandatory,
  setName,
  setScoringGroups,
  setWeight,
  scoringGroups,
  versionNumber,
  weight,
}: CriterionFormBuilderProps) {
  const [showEnglishBenchmark, setShowEnglishBenchmark] = useState(false);
  const { activeBlockId, pendingDeleteBlock, setActiveBlockId, setPendingDeleteBlock } =
    useBuilderActiveBlock();

  const questions = useBuilderQuestions(
    fields,
    setFields,
    scoringGroups,
    setScoringGroups,
    setFormLayout,
    setActiveBlockId,
    activeBlockId,
    setPendingDeleteBlock,
  );

  const resolvedLayout = useMemo(
    () => normalizeFormLayout(formLayout, fields),
    [formLayout, fields],
  );

  const dnd = useBuilderDragAndDrop(resolvedLayout, fields, questions.fieldsMap, setFormLayout);

  const handleOpenPreviewTab = () => {
    openCriterionPreviewTab({
      fields,
      layout: resolvedLayout,
      criterionName: name || 'Tên tiêu chí',
      criterionDescription: description,
      isMandatory,
      maxScore: hasMaxScoreCap ? maxScore : (calculatedTheoreticalMax ?? 0),
      weight,
      scoring: { groups: scoringGroups },
      allowMultipleEvidence: fields.some((f) => f.type === 'file')
        ? allowMultipleEvidence
        : undefined,
      hasEvidence: fields.some((f) => f.type === 'file'),
    });
  };

  const handleUpdateBlock = (updatedBlock: CriterionFormBlock) => {
    questions.handleUpdateBlock(updatedBlock);
  };

  return (
    <div className="bg-bg flex flex-1 flex-col">
      <CriterionFormHeader
        ruleSetName={ruleSetName}
        versionNumber={versionNumber}
        isEditing={isEditing}
        isDirty={isDirty}
        canCreateTemplate={canCreateTemplate}
        isSavingTemplate={isSavingTemplate}
        isSubmitting={isSubmitting}
        onOpenTemplatePicker={onOpenTemplatePicker}
        onSaveAsTemplate={onSaveAsTemplate}
        onOpenPreview={handleOpenPreviewTab}
        onOpenEnglishBenchmark={() => setShowEnglishBenchmark(true)}
        onClose={onClose}
        onSubmit={onSubmit}
        onDelete={onDelete}
        hasMaxScoreCap={hasMaxScoreCap}
        maxScore={maxScore}
        calculatedTheoreticalMax={calculatedTheoreticalMax}
        weight={weight}
        setWeight={setWeight}
      />
      <div className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:flex-row lg:items-start">
          <div
            className="flex-1 space-y-4"
            onDragOver={(e) => {
              if (dnd.draggedBlockIndex !== null) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              }
            }}
            onDrop={dnd.handleDrop}
          >
            <div
              onDragOver={(e) => {
                if (dnd.draggedBlockIndex !== null) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dnd.dropIndex !== 0) {
                    dnd.setDropIndex(0);
                  }
                }
              }}
              onDrop={dnd.handleDrop}
            >
              <BuilderTitleCard
                name={name}
                setName={setName}
                description={description}
                setDescription={setDescription}
                isMandatory={isMandatory}
                setIsMandatory={setIsMandatory}
              />
            </div>
            <BuilderBlocksList
              resolvedLayout={resolvedLayout}
              fields={fields}
              fieldsMap={questions.fieldsMap}
              scoringGroupsByFieldKey={questions.scoringGroupsByFieldKey}
              activeBlockId={activeBlockId}
              setActiveBlockId={setActiveBlockId}
              draggedBlockIndex={dnd.draggedBlockIndex}
              showIndicator={dnd.showIndicator}
              dropIndex={dnd.dropIndex}
              onUpdateField={questions.handleUpdateField}
              onUpdateBlock={handleUpdateBlock}
              onUpdateScoringGroup={questions.handleUpdateScoringGroup}
              onRemoveScoringGroup={questions.handleRemoveScoringGroup}
              onDuplicate={questions.handleDuplicateQuestion}
              onDeleteQuestion={questions.handleDeleteQuestion}
              onDeleteBlock={questions.handleDeleteBlock}
              onDragStart={dnd.handleDragStart}
              onDragEnd={dnd.handleDragEnd}
              onCardDragOver={dnd.handleCardDragOver}
              onDrop={dnd.handleDrop}
              onAddQuestion={questions.handleAddQuestion}
            />
          </div>
          <div className="sticky top-1/2 z-30 flex -translate-y-1/2 justify-center lg:block">
            <FormBuilderToolbar onAddQuestion={questions.handleAddQuestion} />
          </div>
        </div>
      </div>
      <ConfirmationModal
        isOpen={Boolean(pendingDeleteBlock)}
        onClose={() => setPendingDeleteBlock(null)}
        onConfirm={() => {
          if (pendingDeleteBlock) {
            questions.executeDeleteQuestion(pendingDeleteBlock.block, true);
            setPendingDeleteBlock(null);
          }
        }}
        variant="danger"
        title="Xóa quy tắc có ràng buộc điểm"
        description={pendingDeleteBlock?.warningMessage ?? ''}
        confirmText="Xác nhận xóa"
        cancelText="Hủy bỏ"
      />
      <EnglishBenchmarkModal
        isOpen={showEnglishBenchmark}
        onClose={() => setShowEnglishBenchmark(false)}
      />
    </div>
  );
}

export type { CriterionQuestionBlock };
