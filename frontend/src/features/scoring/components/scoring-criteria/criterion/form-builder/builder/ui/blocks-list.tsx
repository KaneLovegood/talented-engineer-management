'use client';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionSectionBlock,
  CriterionTextBlock,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';

import { FormSectionCard } from '../../form-section-card';
import { FormTextBlock } from '../../form-text-block';
import { QuestionCard } from '../../question-card';
import { DropIndicator } from './drop-indicator';

interface BuilderBlocksListProps {
  resolvedLayout: CriterionFormLayout;
  fields: AchievementAttributeField[];
  fieldsMap: Map<string, AchievementAttributeField>;
  scoringGroupsByFieldKey: Map<string, ScoringGroup>;
  activeBlockId: string | null;
  setActiveBlockId: (id: string | null) => void;
  draggedBlockIndex: number | null;
  showIndicator: boolean;
  dropIndex: number | null;
  onUpdateField: (f: AchievementAttributeField) => void;
  onUpdateBlock: (b: CriterionFormBlock) => void;
  onUpdateScoringGroup: (g: ScoringGroup) => void;
  onRemoveScoringGroup: (fieldKey: string) => void;
  onDuplicate: (b: CriterionQuestionBlock) => void;
  onDeleteQuestion: (b: CriterionQuestionBlock) => void;
  onDeleteBlock: (id: string) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  onCardDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent) => void;
  onAddQuestion: () => void;
}

export function BuilderBlocksList({
  activeBlockId,
  draggedBlockIndex,
  dropIndex,
  fields,
  fieldsMap,
  onAddQuestion,
  onCardDragOver,
  onDeleteBlock,
  onDeleteQuestion,
  onDragEnd,
  onDragStart,
  onDrop,
  onDuplicate,
  onRemoveScoringGroup,
  onUpdateBlock,
  onUpdateField,
  onUpdateScoringGroup,
  resolvedLayout,
  scoringGroupsByFieldKey,
  setActiveBlockId,
  showIndicator,
}: BuilderBlocksListProps) {
  if (resolvedLayout.blocks.length === 0) {
    return (
      <div className="border-line/70 bg-surface rounded-lg border border-dashed p-10 text-center shadow-[0_1px_2px_rgba(60,64,67,0.06)]">
        <p className="text-fg-muted text-sm">Tiêu chí chưa có quy tắc chấm điểm nào.</p>
        <button
          type="button"
          onClick={onAddQuestion}
          className="bg-accent hover:bg-accent-strong text-accent-on mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2 text-xs font-medium shadow-xs transition active:scale-98"
        >
          + Thêm quy tắc chấm điểm
        </button>
      </div>
    );
  }

  return (
    <>
      {resolvedLayout.blocks.map((block, idx) => {
        const fileIndex = resolvedLayout.blocks.findIndex(
          (b) =>
            b.type === 'QUESTION' &&
            fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
        );
        const showTopIndicator = showIndicator && dropIndex === idx;
        const showBottomIndicator =
          showIndicator &&
          fileIndex < 0 &&
          idx === resolvedLayout.blocks.length - 1 &&
          dropIndex === resolvedLayout.blocks.length;

        const renderCard = () => {
          if (block.type === 'SECTION') {
            const sectionBlock = block as CriterionSectionBlock;
            return (
              <FormSectionCard
                block={sectionBlock}
                isActive={activeBlockId === sectionBlock.id}
                isDragging={draggedBlockIndex === idx}
                onSelect={() => setActiveBlockId(sectionBlock.id)}
                onUpdate={(up) => onUpdateBlock(up)}
                onDelete={() => onDeleteBlock(sectionBlock.id)}
                onDragStart={(e) => onDragStart(e, idx)}
                onDragEnd={onDragEnd}
                onDragOver={(e) => onCardDragOver(e, idx)}
                onDrop={onDrop}
              />
            );
          }
          if (block.type === 'TEXT') {
            const textBlock = block as CriterionTextBlock;
            return (
              <FormTextBlock
                block={textBlock}
                isActive={activeBlockId === textBlock.id}
                isDragging={draggedBlockIndex === idx}
                onSelect={() => setActiveBlockId(textBlock.id)}
                onUpdate={(up) => onUpdateBlock(up)}
                onDelete={() => onDeleteBlock(textBlock.id)}
                onDragStart={(e) => onDragStart(e, idx)}
                onDragEnd={onDragEnd}
                onDragOver={(e) => onCardDragOver(e, idx)}
                onDrop={onDrop}
              />
            );
          }
          const questionBlock = block as CriterionQuestionBlock;
          const field = fieldsMap.get(questionBlock.fieldKey);
          if (!field) {
            return null;
          }
          const group = scoringGroupsByFieldKey.get(field.key);
          return (
            <QuestionCard
              block={questionBlock}
              field={field}
              allFields={fields}
              scoringGroup={group}
              isActive={activeBlockId === questionBlock.id}
              isDragging={draggedBlockIndex === idx}
              onSelect={() => setActiveBlockId(questionBlock.id)}
              onUpdateField={onUpdateField}
              onUpdateBlock={(up) => onUpdateBlock(up)}
              onUpdateScoringGroup={onUpdateScoringGroup}
              onRemoveScoringGroup={() => onRemoveScoringGroup(field.key)}
              onDuplicate={() => onDuplicate(questionBlock)}
              onDelete={() => onDeleteQuestion(questionBlock)}
              onDragStart={(e) => onDragStart(e, idx)}
              onDragEnd={onDragEnd}
              onDragOver={(e) => onCardDragOver(e, idx)}
              onDrop={onDrop}
            />
          );
        };

        const cardContent = renderCard();
        if (!cardContent) {
          return null;
        }
        return (
          <div
            key={block.id}
            data-block-index={idx}
            className="relative"
            onDragOver={(e) => onCardDragOver(e, idx)}
            onDrop={onDrop}
          >
            {showTopIndicator && <DropIndicator position="top" />}
            {cardContent}
            {showBottomIndicator && <DropIndicator position="bottom" />}
          </div>
        );
      })}
    </>
  );
}
