'use client';

import { useEffect, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type {
  CanvasDocumentBlock,
  CriterionInputFieldLike,
} from '@/features/admission-cycles/types/application-form-template.types';
import { useCanvasBlocks } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks';
import { useCanvasTools } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools';
import { useCriterionAssign } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-criterion-assign';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { AssignedChips } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell';
import { CanvasBlocksTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-blocks-tab';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { CanvasSidebarHead } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-sidebar-head';
import { CanvasStyleTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-style-tab';
import { CanvasVariablesTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-variables-tab';

interface ApplicationFormCanvasProps {
  host: ApplicationFormCanvasHost;
}

/** Nguồn lưu trữ mẫu đơn cho canvas thiết kế (hiện tại: bộ tiêu chí). */
export interface ApplicationFormCanvasHost {
  /**
   * Danh sách tiêu chí của bộ tiêu chí. Khi có, tab "Biến tự động" trở thành
   * panel kéo-thả gán tiêu chí vào các trường thành tích (Kết quả học tập,
   * Chứng chỉ ngoại ngữ...).
   */
  criteria?: AssignableCriterionOption[];
  editable: boolean;
  initialBlocks?: CanvasDocumentBlock[] | null;
  onBlocksChange?: (blocks: CanvasDocumentBlock[]) => void;
  onSave: (blocks: CanvasDocumentBlock[]) => Promise<unknown>;
  onSaved?: (result: unknown) => void;
  readOnlyHint: string;
}

/** Tiêu chí có thể kéo-thả gán vào mẫu đơn (dạng rút gọn, tránh phụ thuộc vòng tròn). */
export interface AssignableCriterionOption {
  code: string;
  inputSchema: CriterionInputFieldLike[];
  maxScore: number;
  name: string;
}

// Canvas thiết kế mẫu đơn (đã tách logic ra hooks/lib/ui trong ./canvas).
// Component này chỉ điều phối + render khung.
export function ApplicationFormCanvas({ host }: ApplicationFormCanvasProps) {
  const isDraft = host.editable;

  const blocksApi = useCanvasBlocks({
    initialBlocks: host.initialBlocks,
    onSave: host.onSave,
    onSaved: host.onSaved,
  });
  const onBlocksChangeRef = useRef(host.onBlocksChange);
  useEffect(() => {
    onBlocksChangeRef.current = host.onBlocksChange;
  }, [host.onBlocksChange]);
  useEffect(() => {
    onBlocksChangeRef.current?.(blocksApi.blocks);
  }, [blocksApi.blocks]);
  const assign = useCriterionAssign({
    blocks: blocksApi.blocks,
    criteria: host.criteria,
    isDraft,
    setBlocks: blocksApi.setBlocks,
    setDragOverIndex: blocksApi.setDragOverIndex,
    setDraggedIndex: blocksApi.setDraggedIndex,
  });
  const tools = useCanvasTools({
    activeBlockId: blocksApi.activeBlockId,
    updateActiveBlockStyle: blocksApi.updateActiveBlockStyle,
  });

  const ctx: BlockRenderCtx = {
    criteriaMode: assign.criteriaMode,
    getAssignedSample: assign.assignedSampleItems,
    getDropProps: assign.criterionDropProps,
    getHighlight: (blockId) =>
      assign.criteriaMode && assign.criterionOverBlockId === blockId
        ? 'rounded bg-emerald-50/70 ring-1 ring-emerald-500'
        : '',
    isDraft,
    isPreviewWithSample: tools.isPreviewWithSample,
    renderAssignedChips: (blockId) => (
      <AssignedChips
        blockId={blockId}
        codes={assign.assignedByBlock.get(blockId) ?? []}
        criteriaByCode={assign.criteriaByCode}
        isDraft={isDraft}
        onRemove={assign.removeCriterionFromBlock}
      />
    ),
    updateBlockContent: blocksApi.updateBlockContent,
  };

  const canvasRootRef = useRef<HTMLDivElement>(null);
  const [pendingScrollTarget, setPendingScrollTarget] = useState<{
    blockId: string;
    seq: number;
  } | null>(null);

  const requestScrollToBlock = (blockId: string | null) => {
    if (!blockId) {
      return;
    }
    setPendingScrollTarget((prev) => ({ blockId, seq: (prev?.seq ?? 0) + 1 }));
  };

  useEffect(() => {
    if (!pendingScrollTarget) {
      return;
    }
    const { blockId } = pendingScrollTarget;
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) {
        return;
      }
      const root = canvasRootRef.current;
      if (!root) {
        return;
      }
      const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(blockId) : blockId;
      const target = root.querySelector<HTMLElement>(`[data-block-id="${escapedId}"]`);
      if (!target) {
        return;
      }
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      const editable = target.querySelector<HTMLElement>('[contenteditable="true"]');
      editable?.focus({ preventScroll: true });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [pendingScrollTarget]);

  return (
    <div
      ref={canvasRootRef}
      className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start print:block"
    >
      <style>{'@page { size: A4; margin: 18mm; }'}</style>
      <CanvasPaper
        activeBlockId={blocksApi.activeBlockId}
        blocks={blocksApi.blocks}
        ctx={ctx}
        dragOverIndex={blocksApi.dragOverIndex}
        isPreviewWithSample={tools.isPreviewWithSample}
        onDragOver={blocksApi.handleDragOver}
        onDragStart={blocksApi.handleDragStart}
        onDrop={blocksApi.handleDrop}
        onPreviewChange={tools.setIsPreviewWithSample}
        onSelectBlock={(id) => {
          blocksApi.setActiveBlockId(id);
          tools.setActiveSidebarTab('STYLE');
        }}
        pageGuideOffsets={tools.pageGuideOffsets}
        paperRef={tools.paperRef}
      />

      {/* THANH CÔNG CỤ CANVAS BÊN PHẢI ĐA DỤNG & HIỆN ĐẠI */}
      <aside className="w-full shrink-0 space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:w-[360px] xl:overflow-y-auto xl:overscroll-contain print:hidden">
        <CanvasSidebarHead
          activeSidebarTab={tools.activeSidebarTab}
          criteriaMode={assign.criteriaMode}
          isDraft={isDraft}
          isSaving={blocksApi.saveMutation.isPending}
          onReset={blocksApi.handleResetToDefault}
          onSave={() => blocksApi.saveMutation.mutate(blocksApi.blocks)}
          onTabChange={tools.setActiveSidebarTab}
          readOnlyHint={host.readOnlyHint}
        />

        {/* TAB 1: THÊM CÁC KHỐI PHẦN TỬ ĐA DẠNG */}
        {tools.activeSidebarTab === 'BLOCKS' && (
          <CanvasBlocksTab
            onAddBlock={(type) => {
              const newId = blocksApi.addNewBlock(type);
              tools.setActiveSidebarTab('STYLE');
              requestScrollToBlock(newId);
            }}
          />
        )}

        {/* TAB 2: GÁN TIÊU CHÍ (bộ tiêu chí) / BIẾN TỰ ĐỘNG (đợt xét duyệt) */}
        {tools.activeSidebarTab === 'VARIABLES' && (
          <CanvasVariablesTab
            activeVariableCategory={tools.activeVariableCategory}
            assignedByBlock={assign.assignedByBlock}
            criteria={host.criteria ?? []}
            criteriaMode={assign.criteriaMode}
            draggedCriterionCode={assign.draggedCriterionCode}
            filteredVariables={tools.filteredVariables}
            isDraft={isDraft}
            onCategoryChange={tools.setActiveVariableCategory}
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
              tools.insertVariableToCanvas(v, blocksApi.setBlocks);
              requestScrollToBlock(blocksApi.activeBlockId);
            }}
          />
        )}

        {/* TAB 3: ĐỊNH DẠNG & THAO TÁC KHỐI ĐANG CHỌN */}
        {tools.activeSidebarTab === 'STYLE' && (
          <CanvasStyleTab
            activeBlock={blocksApi.activeBlock}
            activeBlockIndex={blocksApi.activeBlockIndex}
            assignedByBlock={assign.assignedByBlock}
            blocksLength={blocksApi.blocks.length}
            criteriaByCode={assign.criteriaByCode}
            criteriaMode={assign.criteriaMode}
            isDraft={isDraft}
            onAlign={(align) => blocksApi.updateActiveBlockStyle({ align })}
            onDeleteBlock={() =>
              blocksApi.activeBlock && blocksApi.deleteBlock(blocksApi.activeBlock.id)
            }
            onDuplicateBlock={() => {
              if (!blocksApi.activeBlock) {
                return;
              }
              const newId = blocksApi.duplicateBlock(
                blocksApi.activeBlock,
                blocksApi.activeBlockIndex,
              );
              requestScrollToBlock(newId);
            }}
            onFieldLabelVisible={blocksApi.setFieldLabelVisible}
            onFontSizeChange={tools.handleFontSizeChange}
            onMarginChange={(key, value) => blocksApi.updateActiveBlockStyle({ [key]: value })}
            onMoveBlock={(direction) => blocksApi.moveBlock(blocksApi.activeBlockIndex, direction)}
            onRichCommand={(command) => tools.executeRichCommand(command)}
          />
        )}
      </aside>

      {/* Modal Popup xác nhận khôi phục mẫu chuẩn (thay thế browser alert/confirm) */}
      <ConfirmationModal
        isOpen={blocksApi.isResetModalOpen}
        onClose={() => blocksApi.setIsResetModalOpen(false)}
        onConfirm={blocksApi.handleConfirmReset}
        variant="warning"
        title="Khôi phục mẫu đơn chuẩn"
        description="Bạn có chắc chắn muốn khôi phục lại mẫu đơn chuẩn theo Phụ lục 1? Các khối và nội dung tùy chỉnh hiện tại trên tờ đơn sẽ được thay thế bằng bố cục chuẩn."
        confirmText="Khôi phục ngay"
        cancelText="Hủy"
      />
    </div>
  );
}
