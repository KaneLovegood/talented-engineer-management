'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';
import { useCanvasBlocks } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks';
import { useCanvasTools } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools';
import { useCriterionAssign } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-criterion-assign';
import type {
  ApplicationFormCanvasHost,
  AssignableCriterionOption,
  CanvasActionRequest,
  CanvasDrawerTab,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasBlockContextBar } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-context-bar';
import { AssignedChips } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell';
import {
  CanvasFloatingIsland,
  CanvasMobileFabBar,
} from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-floating-island';
import { CanvasInspectorDrawer } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-inspector-drawer';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { CanvasStyleTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-style-tab';
import { CanvasVariablesTab } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-variables-tab';
import { notification } from '@/lib/notification';

export type { ApplicationFormCanvasHost, AssignableCriterionOption, CanvasActionRequest };

interface ApplicationFormCanvasProps {
  actionRequest?: CanvasActionRequest | null;
  host: ApplicationFormCanvasHost;
}

/**
 * Trình thiết kế mẫu đơn trực quan (Inline Notion-Style):
 * - Thanh công cụ 1 hàng gọn trên cùng (không rớt nút Lưu).
 * - Chèn mục trực tiếp tại vị trí mong muốn ngay trên tờ giấy A4.
 * - Bảng công cụ 2 tab (Tiêu chí / Biến tự động & Tùy chỉnh) mở theo nhu cầu.
 */
export function ApplicationFormCanvas({ actionRequest, host }: ApplicationFormCanvasProps) {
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

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);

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

  const assignedCriteriaCount = useMemo(() => {
    const validCodes = new Set((host.criteria ?? []).map((item) => item.code.toUpperCase()));
    const assigned = new Set<string>();
    for (const codes of assign.assignedByBlock.values()) {
      for (const code of codes) {
        const upper = code.toUpperCase();
        if (validCodes.has(upper)) {
          assigned.add(upper);
        }
      }
    }
    return assigned.size;
  }, [assign.assignedByBlock, host.criteria]);

  const totalCriteriaCount = host.criteria?.length ?? 0;
  const unassignedCriteriaCount = Math.max(0, totalCriteriaCount - assignedCriteriaCount);

  const showDrawer = isDraft && !tools.isPreviewWithSample && isDrawerOpen;

  const handleToggleDrawerTab = (tab: CanvasDrawerTab) => {
    if (showDrawer && tools.activeSidebarTab === tab) {
      setIsDrawerOpen(false);
    } else {
      tools.setIsPreviewWithSample(false);
      tools.setActiveSidebarTab(tab);
      setIsDrawerOpen(true);
    }
  };

  // Xử lý tín hiệu mở nhanh bảng Tiêu chí / cuộn tới vị trí lỗi từ Banner cảnh báo đồng bộ
  const findFirstOrphanRef = useRef(assign.findFirstOrphanBlockId);
  useEffect(() => {
    findFirstOrphanRef.current = assign.findFirstOrphanBlockId;
  }, [assign.findFirstOrphanBlockId]);

  useEffect(() => {
    if (!actionRequest || !isDraft) {
      return;
    }
    tools.setIsPreviewWithSample(false);
    tools.setActiveSidebarTab('VARIABLES');
    setIsDrawerOpen(true);
    if (actionRequest.kind === 'FOCUS_ORPHAN') {
      const orphanBlockId = findFirstOrphanRef.current();
      if (orphanBlockId) {
        blocksApi.setActiveBlockId(orphanBlockId);
        requestScrollToBlock(orphanBlockId);
      }
    }
    // Chỉ kích hoạt theo seq mới của actionRequest
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionRequest?.seq]);

  // Bấm Esc khi không có menu/modal/drawer đang mở để bỏ chọn mục hiện tại cho màn hình thoáng
  useEffect(() => {
    if (
      !isDraft ||
      !blocksApi.activeBlockId ||
      showDrawer ||
      isFullscreenOpen ||
      blocksApi.isResetModalOpen
    ) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (document.querySelector('[role="menu"], [role="dialog"][aria-modal="true"]')) {
        return;
      }
      blocksApi.setActiveBlockId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [blocksApi, isDraft, isFullscreenOpen, showDrawer]);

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

  const handleInsertBlockAt = (type: CanvasBlockType, insertIndex: number) => {
    const newId = blocksApi.insertBlockAt(type, insertIndex);
    requestScrollToBlock(newId);
  };

  const handleOpenCriteriaFromChip = (blockId: string) => {
    if (!isDraft) {
      return;
    }
    tools.setIsPreviewWithSample(false);
    blocksApi.setActiveBlockId(blockId);
    tools.setActiveSidebarTab('VARIABLES');
    setIsDrawerOpen(true);
  };

  const handleAutoCreateUnassigned = (unassigned: AssignableCriterionOption[]) => {
    const firstId = blocksApi.insertAchievementBlocksForCriteria(unassigned);
    if (firstId) {
      requestScrollToBlock(firstId);
      notification.success(`Đã tạo ${unassigned.length} mục cho các tiêu chí chưa gắn.`);
    }
  };

  const handleCreateBlockForCriterion = (criterion: AssignableCriterionOption) => {
    const firstId = blocksApi.insertAchievementBlocksForCriteria([criterion]);
    if (firstId) {
      requestScrollToBlock(firstId);
      notification.success(`Đã thêm mục "${criterion.name}" lên tờ đơn.`);
    }
  };

  const handleAssignToActiveBlock = (code: string) => {
    if (!blocksApi.activeBlock) {
      return;
    }
    assign.assignCriterionToBlock(blocksApi.activeBlock.id, code);
  };

  const handleJumpToCriterion = (code: string) => {
    const targetId = assign.findBlockIdByCriterionCode(code);
    if (!targetId) {
      return;
    }
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setIsDrawerOpen(false);
    }
    blocksApi.setActiveBlockId(targetId);
    requestScrollToBlock(targetId);
  };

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
        onOpenCriteriaPicker={handleOpenCriteriaFromChip}
        onRemove={assign.removeCriterionFromBlock}
      />
    ),
    updateBlockContent: blocksApi.updateBlockContent,
  };

  const mobileInsertIndex =
    blocksApi.activeBlockIndex >= 0 ? blocksApi.activeBlockIndex + 1 : blocksApi.blocks.length;

  return (
    <div ref={canvasRootRef} className="w-full min-w-0 print:block">
      <style>{'@page { size: A4; margin: 18mm; }'}</style>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        {/* Khung chính chứa thanh công cụ 1 hàng + tờ A4 rộng tối đa */}
        <div className="min-w-0 flex-1 space-y-2.5 sm:space-y-3">
          <div className="pointer-events-none sticky top-2 z-30 flex flex-col items-center gap-2 print:hidden">
            <div className="pointer-events-auto max-w-full">
              <CanvasFloatingIsland
                activeDrawerTab={tools.activeSidebarTab}
                assignedCriteriaCount={assignedCriteriaCount}
                criteriaMode={assign.criteriaMode}
                importTemplateDisabled={host.importTemplateDisabled}
                isDraft={isDraft}
                isDrawerOpen={showDrawer}
                isPreviewWithSample={tools.isPreviewWithSample}
                isSaving={blocksApi.saveMutation.isPending}
                onOpenFullscreen={() => setIsFullscreenOpen(true)}
                onOpenImportTemplate={host.onOpenImportTemplate}
                onPreviewChange={tools.setIsPreviewWithSample}
                onReset={blocksApi.handleResetToDefault}
                onSave={() => blocksApi.saveMutation.mutate(blocksApi.blocks)}
                onToggleDrawerTab={handleToggleDrawerTab}
                readOnlyHint={host.readOnlyHint}
                totalCriteriaCount={totalCriteriaCount}
              />
            </div>

            {isDraft && blocksApi.activeBlock && !tools.isPreviewWithSample ? (
              <div className="pointer-events-auto max-w-full">
                <CanvasBlockContextBar
                  activeBlock={blocksApi.activeBlock}
                  activeBlockIndex={blocksApi.activeBlockIndex}
                  blocksLength={blocksApi.blocks.length}
                  onAlign={(alignValue) => blocksApi.updateActiveBlockStyle({ align: alignValue })}
                  onDeleteBlock={() => {
                    if (blocksApi.activeBlock) {
                      blocksApi.deleteBlock(blocksApi.activeBlock.id);
                    }
                  }}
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
                  onFontSizeChange={tools.handleFontSizeChange}
                  onInsertBelow={(type) =>
                    handleInsertBlockAt(type, blocksApi.activeBlockIndex + 1)
                  }
                  onMoveBlock={(direction) =>
                    blocksApi.moveBlock(blocksApi.activeBlockIndex, direction)
                  }
                  onOpenAdvancedStyle={() => {
                    tools.setActiveSidebarTab('STYLE');
                    setIsDrawerOpen(true);
                  }}
                  onRichCommand={(command) => tools.executeRichCommand(command)}
                />
              </div>
            ) : null}
          </div>

          <CanvasPaper
            activeBlockId={isDraft ? blocksApi.activeBlockId : null}
            blocks={blocksApi.blocks}
            ctx={ctx}
            dragOverIndex={isDraft ? blocksApi.dragOverIndex : null}
            fullscreenOpen={isFullscreenOpen}
            fullscreenTitle={host.fullscreenTitle}
            hideModeToggle
            isPreviewWithSample={tools.isPreviewWithSample}
            onClearSelection={() => blocksApi.setActiveBlockId(null)}
            onDragOver={blocksApi.handleDragOver}
            onDragStart={blocksApi.handleDragStart}
            onDrop={blocksApi.handleDrop}
            onFullscreenOpenChange={setIsFullscreenOpen}
            onInsertBlockAt={isDraft ? handleInsertBlockAt : undefined}
            onPreviewChange={tools.setIsPreviewWithSample}
            onSelectBlock={(id) => {
              if (!isDraft) {
                return;
              }
              blocksApi.setActiveBlockId(id);
            }}
            pageGuideOffsets={tools.pageGuideOffsets}
            paperRef={tools.paperRef}
          />
        </div>

        {/* Bảng công cụ mở theo nhu cầu (2 tab: Tiêu chí/Biến tự động & Tùy chỉnh) */}
        {isDraft ? (
          <CanvasInspectorDrawer
            activeTab={tools.activeSidebarTab}
            criteriaMode={assign.criteriaMode}
            isOpen={showDrawer}
            onClose={() => setIsDrawerOpen(false)}
            onTabChange={tools.setActiveSidebarTab}
            unassignedCriteriaCount={unassignedCriteriaCount}
          >
            {tools.activeSidebarTab === 'VARIABLES' ? (
              <CanvasVariablesTab
                activeBlock={blocksApi.activeBlock}
                activeVariableCategory={tools.activeVariableCategory}
                assignedByBlock={assign.assignedByBlock}
                criteria={host.criteria ?? []}
                criteriaMode={assign.criteriaMode}
                draggedCriterionCode={assign.draggedCriterionCode}
                filteredVariables={tools.filteredVariables}
                isDraft={isDraft}
                onAssignToActiveBlock={handleAssignToActiveBlock}
                onAutoCreateUnassigned={handleAutoCreateUnassigned}
                onCategoryChange={tools.setActiveVariableCategory}
                onCreateBlockForCriterion={handleCreateBlockForCriterion}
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
                onJumpToCriterion={handleJumpToCriterion}
              />
            ) : null}

            {tools.activeSidebarTab === 'STYLE' ? (
              <CanvasStyleTab
                activeBlock={blocksApi.activeBlock}
                activeBlockIndex={blocksApi.activeBlockIndex}
                assignedByBlock={assign.assignedByBlock}
                blocksLength={blocksApi.blocks.length}
                criteriaByCode={assign.criteriaByCode}
                criteriaMode={assign.criteriaMode}
                isDraft={isDraft}
                onAlign={(alignValue) => blocksApi.updateActiveBlockStyle({ align: alignValue })}
                onDeleteBlock={() => {
                  if (blocksApi.activeBlock) {
                    blocksApi.deleteBlock(blocksApi.activeBlock.id);
                  }
                }}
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
                onMoveBlock={(direction) =>
                  blocksApi.moveBlock(blocksApi.activeBlockIndex, direction)
                }
                onRichCommand={(command) => tools.executeRichCommand(command)}
              />
            ) : null}
          </CanvasInspectorDrawer>
        ) : null}
      </div>

      {/* Cụm nút nổi trên di động */}
      {isDraft && !showDrawer && !tools.isPreviewWithSample ? (
        <CanvasMobileFabBar
          assignedCriteriaCount={assignedCriteriaCount}
          criteriaMode={assign.criteriaMode}
          insertIndex={mobileInsertIndex}
          onInsertBlockAt={handleInsertBlockAt}
          onOpenVariables={() => {
            tools.setActiveSidebarTab('VARIABLES');
            setIsDrawerOpen(true);
          }}
          totalCriteriaCount={totalCriteriaCount}
        />
      ) : null}

      {/* Modal xác nhận đặt lại mẫu chuẩn */}
      <ConfirmationModal
        isOpen={blocksApi.isResetModalOpen}
        onClose={() => blocksApi.setIsResetModalOpen(false)}
        onConfirm={blocksApi.handleConfirmReset}
        variant="warning"
        title="Đặt lại mẫu đơn chuẩn Phụ lục 1"
        description="Bạn có chắc chắn muốn đặt lại mẫu đơn chuẩn theo Phụ lục 1? Các mục và nội dung tùy chỉnh hiện tại trên tờ đơn sẽ được thay thế bằng bố cục mặc định."
        confirmText="Đặt lại ngay"
        cancelText="Hủy"
      />
    </div>
  );
}
