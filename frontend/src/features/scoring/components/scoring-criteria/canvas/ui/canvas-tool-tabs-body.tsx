'use client';

import type { CanvasBlocks } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks';
import type { CanvasTools } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools';
import type { CriterionAssign } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-criterion-assign';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CanvasBlocksTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-blocks-tab';
import { CanvasStyleTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-style-tab';
import { CanvasVariablesTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-variables-tab';

interface CanvasToolTabsBodyProps {
  assign: CriterionAssign;
  blocksApi: CanvasBlocks;
  criteria: AssignableCriterionOption[];
  isDraft: boolean;
  onAssignToActiveBlock: (code: string) => void;
  onAutoCreateUnassigned: (unassigned: AssignableCriterionOption[]) => void;
  onBlockAdded?: () => void;
  onConfigureCriterion?: (blockId: string, code: string) => void;
  onCreateBlockForCriterion: (criterion: AssignableCriterionOption) => void;
  onJumpToCriterion: (code: string) => void;
  requestScrollToBlock: (blockId: string | null) => void;
  tools: CanvasTools;
}

/**
 * Nội dung 3 tab (Thêm | Tiêu chí / Biến tự động | Định dạng),
 * dùng chung cho cả cột Bộ công cụ 2 cột lẫn cửa sổ chỉnh sửa nổi toàn màn hình.
 */
export function CanvasToolTabsBody({
  assign,
  blocksApi,
  criteria,
  isDraft,
  onAssignToActiveBlock,
  onAutoCreateUnassigned,
  onBlockAdded,
  onConfigureCriterion,
  onCreateBlockForCriterion,
  onJumpToCriterion,
  requestScrollToBlock,
  tools,
}: CanvasToolTabsBodyProps) {
  if (tools.activeSidebarTab === 'BLOCKS') {
    return (
      <CanvasBlocksTab
        isDraft={isDraft}
        onAddBlock={(type) => {
          if (!isDraft) {
            return;
          }
          tools.setIsPreviewWithSample(false);
          const newId = blocksApi.addNewBlock(type);
          onBlockAdded?.();
          requestScrollToBlock(newId);
        }}
      />
    );
  }

  if (tools.activeSidebarTab === 'VARIABLES') {
    return (
      <CanvasVariablesTab
        activeBlock={blocksApi.activeBlock}
        activeVariableCategory={tools.activeVariableCategory}
        assignedByBlock={assign.assignedByBlock}
        criteria={criteria}
        criteriaMode={assign.criteriaMode}
        draggedCriterionCode={assign.draggedCriterionCode}
        filteredVariables={tools.filteredVariables}
        isDraft={isDraft}
        onAssignToActiveBlock={onAssignToActiveBlock}
        onAutoCreateUnassigned={onAutoCreateUnassigned}
        onCategoryChange={tools.setActiveVariableCategory}
        onCreateBlockForCriterion={onCreateBlockForCriterion}
        onCriterionDragEnd={() => {
          assign.setDraggedCriterionCode(null);
          assign.setCriterionOverBlockId(null);
          blocksApi.setDragOverIndex(null);
          blocksApi.setDraggedIndex(null);
        }}
        onCriterionDragStart={(code, e) => {
          assign.setDraggedCriterionCode(code);
          e.dataTransfer.effectAllowed = 'copy';
          e.dataTransfer.setData('text/plain', code);
        }}
        onInsertVariable={(v) => {
          if (!isDraft) {
            return;
          }
          tools.setIsPreviewWithSample(false);
          tools.insertVariableToCanvas(v, blocksApi.setBlocks);
          requestScrollToBlock(blocksApi.activeBlockId);
        }}
        onJumpToCriterion={onJumpToCriterion}
      />
    );
  }

  return (
    <CanvasStyleTab
      activeBlock={blocksApi.activeBlock}
      activeBlockIndex={blocksApi.activeBlockIndex}
      assignedByBlock={assign.assignedByBlock}
      blocksLength={blocksApi.blocks.length}
      criteriaByCode={assign.criteriaByCode}
      criteriaMode={assign.criteriaMode}
      isDraft={isDraft}
      onAlign={(alignValue) => blocksApi.updateActiveBlockStyle({ align: alignValue })}
      onConfigureCriterion={onConfigureCriterion}
      onDeleteBlock={() => {
        if (blocksApi.activeBlock) {
          blocksApi.deleteBlock(blocksApi.activeBlock.id);
        }
      }}
      onDuplicateBlock={() => {
        if (!blocksApi.activeBlock) {
          return;
        }
        const newId = blocksApi.duplicateBlock(blocksApi.activeBlock, blocksApi.activeBlockIndex);
        requestScrollToBlock(newId);
      }}
      onFieldLabelVisible={blocksApi.setFieldLabelVisible}
      onFontSizeChange={tools.handleFontSizeChange}
      onMarginChange={(key, value) => blocksApi.updateActiveBlockStyle({ [key]: value })}
      onMoveBlock={(direction) => blocksApi.moveBlock(blocksApi.activeBlockIndex, direction)}
      onRichCommand={(command) => tools.executeRichCommand(command)}
    />
  );
}
