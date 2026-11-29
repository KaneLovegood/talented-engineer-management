'use client';

import { ClipboardList, FileText } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { buildCriterionPreviewItems } from '@/features/admission-cycles/lib/application-form-criterion-preview';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
  extractCriterionCodes,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasFullscreenPreviewModal } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-fullscreen-preview-modal';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { ScoringCriteriaTable } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

interface CriteriaTemplateDetailPreviewProps {
  applicableCohort: string | null;
  content: Record<string, unknown>;
  criteria: EvaluationCriterion[];
  isPreviewWithSample: boolean;
  onDetailCriterion: (criterion: EvaluationCriterion) => void;
  onPreviewChange: (val: boolean) => void;
  onPreviewCriterion: (criterion: EvaluationCriterion) => void;
  templateKindLabel: string | null;
  totalMaxScore: number;
}

function extractBundledBlocks(content: Record<string, unknown>): CanvasDocumentBlock[] {
  const form =
    content.applicationFormTemplate && typeof content.applicationFormTemplate === 'object'
      ? (content.applicationFormTemplate as Record<string, unknown>)
      : content;
  const raw = Array.isArray(form.blocks) ? (form.blocks as CanvasDocumentBlock[]) : [];
  if (raw.length === 0) {
    return DEFAULT_CANVAS_BLOCKS;
  }
  const hasLegacy = raw.some((b) => b.type === 'STUDENT_INFO' || b.type === 'ACHIEVEMENT_LIST');
  return hasLegacy ? DEFAULT_CANVAS_BLOCKS : raw;
}

/**
 * Hiển thị xem trước trọn bộ của một "Mẫu bộ tiêu chí đánh giá":
 * Danh sách tiêu chí kèm nút mở thẳng mẫu đơn đi kèm ở chế độ toàn màn hình.
 */
export function CriteriaTemplateDetailPreview({
  applicableCohort,
  content,
  criteria,
  isPreviewWithSample,
  onDetailCriterion,
  onPreviewChange,
  onPreviewCriterion,
  templateKindLabel,
  totalMaxScore,
}: CriteriaTemplateDetailPreviewProps) {
  const [isFormPreviewOpen, setIsFormPreviewOpen] = useState(false);
  const paperRef = useRef<HTMLDivElement | null>(null);

  const formBlocks = useMemo(() => extractBundledBlocks(content), [content]);
  const hasCustomBundledForm = Boolean(
    content.applicationFormTemplate &&
    typeof content.applicationFormTemplate === 'object' &&
    Array.isArray((content.applicationFormTemplate as { blocks?: unknown }).blocks),
  );

  const criteriaByCode = useMemo(() => {
    const map = new Map<string, EvaluationCriterion>();
    for (const item of criteria) {
      map.set(item.code.toUpperCase(), item);
    }
    return map;
  }, [criteria]);

  const createReadOnlyCtx = (previewSample: boolean): BlockRenderCtx => ({
    criteriaMode: false,
    getAssignedSample: (blockId) => {
      const block = formBlocks.find((b) => b.id === blockId);
      const codes = extractCriterionCodes(block?.content ?? '');
      return buildCriterionPreviewItems(codes, criteriaByCode);
    },
    getDropProps: () => ({}),
    getHighlight: () => '',
    isDraft: false,
    isPreviewWithSample: previewSample,
    renderAssignedChips: () => null,
    updateBlockContent: () => undefined,
  });

  return (
    <section className="border-line/80 bg-drive-surface overflow-hidden rounded-2xl border shadow-2xs">
      <div className="border-line/80 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
        <div>
          <h3 className="text-fg text-sm font-bold sm:text-base">Nội dung bộ mẫu trọn bộ</h3>
          <div className="text-fg-muted mt-1 flex flex-wrap items-center gap-2 text-xs">
            {templateKindLabel && (
              <span className="bg-surface-2 text-fg rounded-full px-2.5 py-0.5 font-medium">
                Loại đợt: {templateKindLabel}
              </span>
            )}
            {applicableCohort && (
              <span className="bg-surface-2 text-fg rounded-full px-2.5 py-0.5 font-medium">
                Khóa áp dụng: K{applicableCohort.replace(/^K/i, '')}
              </span>
            )}
            {criteria.length > 0 && (
              <span className="bg-drive-blue-container text-drive-blue-on-container rounded-full px-2.5 py-0.5 font-semibold">
                Tổng điểm tối đa: {totalMaxScore}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsFormPreviewOpen(true)}
          className="border-line bg-surface-1 text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <FileText className="text-drive-blue size-3.5 shrink-0" aria-hidden="true" />
          <span>Xem mẫu đơn đi kèm</span>
        </button>
      </div>

      {criteria.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="bg-drive-blue-container text-drive-blue-on-container flex size-12 items-center justify-center rounded-xl">
            <ClipboardList className="size-6" aria-hidden="true" />
          </div>
          <p className="text-fg mt-3 text-sm font-semibold">Chưa có tiêu chí nào trong mẫu này</p>
          <p className="text-fg-muted mt-1 text-xs">
            Bạn có thể bấm &ldquo;Sao chép trọn bộ&rdquo; để tạo bộ tiêu chí riêng và bổ sung tiêu
            chí đánh giá.
          </p>
        </div>
      ) : (
        <ScoringCriteriaTable
          className="p-4 sm:p-5"
          criteria={criteria}
          isEditable={false}
          onEdit={() => undefined}
          onDetail={onDetailCriterion}
          onPreview={onPreviewCriterion}
        />
      )}

      {isFormPreviewOpen ? (
        <CanvasFullscreenPreviewModal
          blockCount={formBlocks.length}
          editable={false}
          initialPreviewWithSample={isPreviewWithSample}
          isPreviewWithSampleOverride={isPreviewWithSample}
          onClose={() => setIsFormPreviewOpen(false)}
          onPreviewWithSampleChange={onPreviewChange}
          readOnlyHint={
            hasCustomBundledForm
              ? 'Mẫu đơn đi kèm riêng của bộ mẫu trong Thư viện (chỉ xem).'
              : 'Đang dùng mẫu đơn chuẩn mặc định (chỉ xem).'
          }
          title={hasCustomBundledForm ? 'Mẫu đơn đi kèm riêng' : 'Mẫu đơn đi kèm (Phụ lục 1)'}
          renderDocument={({ isPreviewWithSample: previewSample, keepPaperWhite, layoutMode }) => (
            <CanvasPaper
              activeBlockId={null}
              blocks={formBlocks}
              ctx={createReadOnlyCtx(previewSample)}
              disableInternalScaling
              dragOverIndex={null}
              frameless
              hideFullscreenButton
              hideMobileControls
              hideModeToggle
              isPreviewWithSample={previewSample}
              keepPaperWhite={keepPaperWhite}
              mobileLayoutMode={layoutMode}
              onDragOver={() => undefined}
              onDragStart={() => undefined}
              onDrop={() => undefined}
              onPreviewChange={onPreviewChange}
              onSelectBlock={() => undefined}
              pageGuideOffsets={[]}
              paperRef={paperRef}
            />
          )}
        />
      ) : null}
    </section>
  );
}
