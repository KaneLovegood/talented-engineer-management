'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { useCanvasBlocks } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks';
import { useCanvasShortcuts } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-shortcuts';
import { useCanvasTools } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools';
import { useCriterionAssign } from '@/features/scoring/components/scoring-criteria/canvas/hooks/use-criterion-assign';
import type {
  ApplicationFormCanvasHost,
  AssignableCriterionOption,
  CanvasActionRequest,
  CanvasSidebarTab,
} from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { AssignedChips } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell';
import { CanvasCompactPreviewCard } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-compact-preview-card';
import { CanvasFloatingToolRail } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-floating-tool-rail';
import { CanvasFullscreenPreviewModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-preview-modal';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { buildQuickStyleActions } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-quick-style-bar';
import { CanvasToolTabsBody } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-tool-tabs-body';
import { CriterionDisplayConfigModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/criterion-display-config-modal';
import { notification } from '@/lib/notification';

export type { ApplicationFormCanvasHost, AssignableCriterionOption, CanvasActionRequest };

interface ApplicationFormCanvasProps {
  actionRequest?: CanvasActionRequest | null;
  host: ApplicationFormCanvasHost;
}

/**
 * Trình thiết kế mẫu đơn A4 lấy chế độ toàn màn hình làm không gian chỉnh sửa chính:
 * - Tự mở toàn màn hình khi màn hình gọi truyền `host.defaultOpenFullscreen = true`.
 * - Khi đóng toàn màn hình (hoặc trên màn Tạo mẫu Thư viện / Chỉ xem), hiển thị thẻ xem trước gọn
 *   kèm nút mở lại trình chỉnh sửa toàn màn hình.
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

  const [configuringCriterion, setConfiguringCriterion] = useState<{
    blockId: string;
    code: string;
  } | null>(null);

  const openCriterionConfigIfEditable = (blockId: string, code: string) => {
    if (!isDraft) {
      return;
    }
    const normalized = code.toUpperCase();
    const matched = (host.criteria ?? []).find((item) => item.code.toUpperCase() === normalized);
    const hasDisplayFields = Boolean(
      matched && (matched.inputSchema ?? []).some((field) => field.type !== 'file'),
    );
    if (!hasDisplayFields) {
      return;
    }
    setConfiguringCriterion({ blockId, code: normalized });
  };

  const assign = useCriterionAssign({
    blocks: blocksApi.blocks,
    criteria: host.criteria,
    isDraft,
    onCriterionAssigned: openCriterionConfigIfEditable,
    setBlocks: blocksApi.setBlocks,
    setDragOverIndex: blocksApi.setDragOverIndex,
    setDraggedIndex: blocksApi.setDraggedIndex,
  });
  const tools = useCanvasTools({
    activeBlockId: blocksApi.activeBlockId,
    updateActiveBlockStyle: blocksApi.updateActiveBlockStyle,
  });

  const [isFullscreenOpen, setIsFullscreenOpen] = useState(() =>
    Boolean(host.defaultOpenFullscreen),
  );
  const [isToolPanelOpen, setIsToolPanelOpen] = useState(false);
  const [keepPaperWhite, setKeepPaperWhite] = useState(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        localStorage.getItem('kstn.canvas.keepPaperWhite') === 'true'
      );
    } catch {
      return false;
    }
  });
  const dismissedStyleBlockIdRef = useRef<string | null>(null);

  const previewPaperRef = useRef<HTMLDivElement | null>(null);
  const fullscreenPaperRef = useRef<HTMLDivElement | null>(null);

  const { requestScrollToBlock } = useCanvasShortcuts({
    canRedo: blocksApi.canRedo,
    canUndo: blocksApi.canUndo,
    isDraft,
    isFullscreenOpen,
    isResetModalOpen: blocksApi.isResetModalOpen,
    onRedo: blocksApi.handleRedo,
    onUndo: blocksApi.handleUndo,
  });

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

  // Xử lý tín hiệu mở nhanh trình chỉnh sửa toàn màn hình + menu Tiêu chí từ Banner cảnh báo đồng bộ
  const findFirstOrphanRef = useRef(assign.findFirstOrphanBlockId);
  useEffect(() => {
    findFirstOrphanRef.current = assign.findFirstOrphanBlockId;
  }, [assign.findFirstOrphanBlockId]);

  useEffect(() => {
    if (!actionRequest || !isDraft) {
      return;
    }
    setIsFullscreenOpen(true);
    tools.setIsPreviewWithSample(false);
    tools.setActiveSidebarTab('VARIABLES');
    setIsToolPanelOpen(true);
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

  const handleCloseFullscreen = () => {
    setIsToolPanelOpen(false);
    if (host.onFullscreenClose) {
      host.onFullscreenClose();
      return;
    }
    setIsFullscreenOpen(false);
  };

  const handleSelectBlock = (id: string) => {
    if (!isDraft) {
      return;
    }
    blocksApi.setActiveBlockId(id);
    if (dismissedStyleBlockIdRef.current && dismissedStyleBlockIdRef.current !== id) {
      dismissedStyleBlockIdRef.current = null;
    }
    const isDesktop =
      typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches;
    const isUsingVariablesPanel = isToolPanelOpen && tools.activeSidebarTab === 'VARIABLES';
    if (isDesktop && !isUsingVariablesPanel && dismissedStyleBlockIdRef.current !== id) {
      tools.setActiveSidebarTab('STYLE');
      setIsToolPanelOpen(true);
    }
  };

  const handleClearSelection = () => {
    blocksApi.setActiveBlockId(null);
    dismissedStyleBlockIdRef.current = null;
    if (isToolPanelOpen && tools.activeSidebarTab === 'STYLE') {
      setIsToolPanelOpen(false);
    }
  };

  const handleCloseToolPanel = () => {
    if (tools.activeSidebarTab === 'STYLE' && blocksApi.activeBlockId) {
      dismissedStyleBlockIdRef.current = blocksApi.activeBlockId;
    }
    setIsToolPanelOpen(false);
  };

  const openPanelForBlock = (blockId: string, tab: CanvasSidebarTab) => {
    if (!isDraft) {
      return;
    }
    dismissedStyleBlockIdRef.current = null;
    tools.setIsPreviewWithSample(false);
    blocksApi.setActiveBlockId(blockId);
    tools.setActiveSidebarTab(tab);
    setIsToolPanelOpen(true);
  };

  const handleAutoCreateUnassigned = (unassigned: AssignableCriterionOption[]) => {
    if (!isDraft) {
      return;
    }
    tools.setIsPreviewWithSample(false);
    const firstId = blocksApi.insertAchievementBlocksForCriteria(unassigned);
    if (firstId) {
      requestScrollToBlock(firstId);
      notification.success(`Đã tạo ${unassigned.length} mục cho các tiêu chí chưa gắn.`);
    }
  };

  const handleCreateBlockForCriterion = (criterion: AssignableCriterionOption) => {
    if (!isDraft) {
      return;
    }
    tools.setIsPreviewWithSample(false);
    const firstId = blocksApi.insertAchievementBlocksForCriteria([criterion]);
    if (firstId) {
      requestScrollToBlock(firstId);
      notification.success(`Đã thêm mục "${criterion.name}" lên tờ đơn.`);
      openCriterionConfigIfEditable(firstId, criterion.code);
    }
  };

  const handleAssignToActiveBlock = (code: string) => {
    if (!isDraft || !blocksApi.activeBlock) {
      return;
    }
    assign.assignCriterionToBlock(blocksApi.activeBlock.id, code);
  };

  const handleJumpToCriterion = (code: string) => {
    const targetId = assign.findBlockIdByCriterionCode(code);
    if (!targetId) {
      return;
    }
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
      setIsToolPanelOpen(false);
    }
    if (isDraft) {
      blocksApi.setActiveBlockId(targetId);
    }
    requestScrollToBlock(targetId);
  };

  const handleToggleToolTab = (tab: CanvasSidebarTab) => {
    if (isToolPanelOpen && tools.activeSidebarTab === tab) {
      handleCloseToolPanel();
    } else {
      dismissedStyleBlockIdRef.current = null;
      tools.setIsPreviewWithSample(false);
      tools.setActiveSidebarTab(tab);
      setIsToolPanelOpen(true);
    }
  };

  const handlePreviewChange = (nextValue: boolean) => {
    tools.setIsPreviewWithSample(nextValue);
    if (nextValue) {
      setIsToolPanelOpen(false);
    }
  };

  const handleOpenImportFromFullscreen = host.onOpenImportTemplate
    ? () => {
        setIsToolPanelOpen(false);
        host.onOpenImportTemplate?.();
      }
    : undefined;

  const createBlockRenderCtx = (editableMode: boolean, previewSample: boolean): BlockRenderCtx => ({
    criteriaMode: assign.criteriaMode,
    getAssignedSample: assign.assignedSampleItems,
    getDropProps: editableMode ? assign.criterionDropProps : () => ({}),
    getHighlight: (blockId) =>
      editableMode && assign.criteriaMode && assign.criterionOverBlockId === blockId
        ? 'rounded bg-emerald-50/70 ring-1 ring-emerald-500'
        : '',
    isDraft: editableMode,
    isPreviewWithSample: previewSample,
    renderAssignedChips: (blockId) => (
      <AssignedChips
        blockId={blockId}
        codes={assign.assignedByBlock.get(blockId) ?? []}
        criteriaByCode={assign.criteriaByCode}
        isDraft={editableMode}
        onConfigureCriterion={editableMode ? openCriterionConfigIfEditable : undefined}
        onOpenCriteriaPicker={editableMode ? (id) => openPanelForBlock(id, 'VARIABLES') : undefined}
        onRemove={editableMode ? assign.removeCriterionFromBlock : () => undefined}
      />
    ),
    updateBlockContent: editableMode ? blocksApi.updateBlockContent : () => undefined,
  });

  const tabBodyNode = (
    <CanvasToolTabsBody
      assign={assign}
      blocksApi={blocksApi}
      criteria={host.criteria ?? []}
      isDraft={isDraft}
      onAssignToActiveBlock={handleAssignToActiveBlock}
      onAutoCreateUnassigned={handleAutoCreateUnassigned}
      onBlockAdded={() => {
        if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
          setIsToolPanelOpen(false);
        }
      }}
      onConfigureCriterion={openCriterionConfigIfEditable}
      onCreateBlockForCriterion={handleCreateBlockForCriterion}
      onJumpToCriterion={handleJumpToCriterion}
      requestScrollToBlock={requestScrollToBlock}
      tools={tools}
    />
  );

  const rawTitle = host.fullscreenTitle ?? (isDraft ? 'Mẫu đơn xét tuyển' : 'Xem trước mẫu đơn');
  const modalTitle =
    isDraft && host.fullscreenTitle
      ? host.fullscreenTitle
          .replace(/^Xem trước\s+/i, '')
          .replace(/^(.)/, (firstChar) => firstChar.toUpperCase())
      : rawTitle;

  const configBlock = configuringCriterion
    ? (blocksApi.blocks.find((blk) => blk.id === configuringCriterion.blockId) ?? null)
    : null;
  const configCriterion = configuringCriterion
    ? (assign.criteriaByCode.get(configuringCriterion.code.toUpperCase()) ?? null)
    : null;

  return (
    <div className="w-full min-w-0 print:block">
      <style>{'@page { size: A4; margin: 18mm; }'}</style>

      {/* Thẻ xem trước gọn (không hiện nếu host đóng thẳng khi thoát toàn màn hình) */}
      {!host.onFullscreenClose ? (
        <CanvasCompactPreviewCard
          assignedCriteriaCount={assignedCriteriaCount}
          blockCount={blocksApi.blocks.length}
          criteriaMode={assign.criteriaMode}
          importTemplateDisabled={host.importTemplateDisabled}
          isDraft={isDraft}
          isPreviewWithSample={tools.isPreviewWithSample}
          onOpenFullscreen={() => setIsFullscreenOpen(true)}
          onOpenImportTemplate={host.onOpenImportTemplate}
          onPreviewWithSampleChange={handlePreviewChange}
          readOnlyHint={host.readOnlyHint}
          totalCriteriaCount={totalCriteriaCount}
        >
          <CanvasPaper
            activeBlockId={null}
            blocks={blocksApi.blocks}
            ctx={createBlockRenderCtx(false, tools.isPreviewWithSample)}
            dragOverIndex={null}
            frameless
            hideFullscreenButton
            hideMobileControls
            hideModeToggle
            isPreviewWithSample={tools.isPreviewWithSample}
            onDragOver={() => undefined}
            onDragStart={() => undefined}
            onDrop={() => undefined}
            onPreviewChange={handlePreviewChange}
            onSelectBlock={() => undefined}
            pageGuideOffsets={[]}
            paperRef={previewPaperRef}
          />
        </CanvasCompactPreviewCard>
      ) : null}

      {/* Trình chỉnh sửa / xem toàn màn hình chính */}
      {isFullscreenOpen ? (
        <CanvasFullscreenPreviewModal
          blockCount={blocksApi.blocks.length}
          canRedo={blocksApi.canRedo}
          canUndo={blocksApi.canUndo}
          editable={isDraft}
          importTemplateDisabled={host.importTemplateDisabled}
          initialPreviewWithSample={tools.isPreviewWithSample}
          isPreviewWithSampleOverride={tools.isPreviewWithSample}
          isSaving={blocksApi.saveMutation.isPending}
          keepPaperWhiteOverride={keepPaperWhite}
          onClearSelection={handleClearSelection}
          onClose={handleCloseFullscreen}
          onKeepPaperWhiteChange={setKeepPaperWhite}
          onOpenImportTemplate={handleOpenImportFromFullscreen}
          onPreviewWithSampleChange={handlePreviewChange}
          onRedo={blocksApi.handleRedo}
          onReset={blocksApi.handleResetToDefault}
          onSave={() => blocksApi.saveMutation.mutate(blocksApi.blocks)}
          onUndo={blocksApi.handleUndo}
          primaryAction={host.primaryAction}
          readOnlyHint={host.readOnlyHint}
          shouldSuppressEscapeClose={() => {
            if (isToolPanelOpen) {
              handleCloseToolPanel();
              return true;
            }
            return false;
          }}
          title={modalTitle}
          sidebarSlot={
            isDraft && !tools.isPreviewWithSample
              ? (mobileLayout) => (
                  <CanvasFloatingToolRail
                    activeTab={tools.activeSidebarTab}
                    criteriaMode={assign.criteriaMode}
                    isOpen={isToolPanelOpen}
                    mobileLayout={mobileLayout}
                    onClose={handleCloseToolPanel}
                    onToggleTab={handleToggleToolTab}
                    unassignedCriteriaCount={unassignedCriteriaCount}
                  >
                    {tabBodyNode}
                  </CanvasFloatingToolRail>
                )
              : null
          }
          renderDocument={({
            isPreviewWithSample: previewSample,
            keepPaperWhite: whitePaper,
            layoutMode,
          }) => (
            <CanvasPaper
              activeBlockId={isDraft ? blocksApi.activeBlockId : null}
              blocks={blocksApi.blocks}
              ctx={createBlockRenderCtx(isDraft, previewSample)}
              disableInternalScaling
              dragOverIndex={isDraft ? blocksApi.dragOverIndex : null}
              frameless
              hideFullscreenButton
              hideMobileControls
              hideModeToggle
              isPreviewWithSample={previewSample}
              keepPaperWhite={whitePaper}
              mobileLayoutMode={layoutMode}
              onClearSelection={handleClearSelection}
              onDragOver={blocksApi.handleDragOver}
              onDragStart={blocksApi.handleDragStart}
              onDrop={blocksApi.handleDrop}
              onPreviewChange={handlePreviewChange}
              onSelectBlock={handleSelectBlock}
              pageGuideOffsets={[]}
              paperRef={fullscreenPaperRef}
              quickStyleActions={
                isDraft
                  ? buildQuickStyleActions({
                      blocksApi,
                      onOpenFullPanel: (id) => openPanelForBlock(id, 'STYLE'),
                      requestScrollToBlock,
                      tools,
                    })
                  : undefined
              }
            />
          )}
        />
      ) : null}

      {/* Cửa sổ nhỏ tùy chỉnh ẩn/hiện nhãn phụ & xem trước dữ liệu khi gán tiêu chí */}
      {isDraft && configBlock && configCriterion ? (
        <CriterionDisplayConfigModal
          key={`${configBlock.id}-${configCriterion.code}`}
          block={configBlock}
          criterion={configCriterion}
          keepPaperWhite={keepPaperWhite}
          onApply={(config) => {
            blocksApi.updateCriterionDisplay(configBlock.id, configCriterion.code, config);
            setConfiguringCriterion(null);
          }}
          onClose={() => setConfiguringCriterion(null)}
        />
      ) : null}

      {/* Modal xác nhận Khôi phục mặc định về mẫu chuẩn */}
      <ConfirmationModal
        isOpen={blocksApi.isResetModalOpen}
        onClose={() => blocksApi.setIsResetModalOpen(false)}
        onConfirm={blocksApi.handleConfirmReset}
        variant="warning"
        zIndexClassName="z-[160]"
        title="Khôi phục mặc định"
        description="Bạn có chắc chắn muốn khôi phục mặc định mẫu đơn về bố cục chuẩn Phụ lục 1? Các thay đổi hiện tại sẽ được thay thế (bạn vẫn có thể bấm Hoàn tác ngay sau đó nếu cần)."
        confirmText="Khôi phục mặc định"
        cancelText="Hủy"
      />
    </div>
  );
}
