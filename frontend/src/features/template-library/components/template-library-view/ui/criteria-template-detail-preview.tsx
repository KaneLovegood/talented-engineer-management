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
 * Tab 1: Danh sách tiêu chí + Tab 2: Mẫu đơn giấy đi kèm (được tự động điền dữ liệu mẫu từ chính bộ tiêu chí đó).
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
  const [activeTab, setActiveTab] = useState<'CRITERIA' | 'FORM'>('CRITERIA');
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

  const canvasCtx: BlockRenderCtx = useMemo(
    () => ({
      criteriaMode: false,
      getAssignedSample: (blockId) => {
        const block = formBlocks.find((b) => b.id === blockId);
        const codes = extractCriterionCodes(block?.content ?? '');
        return buildCriterionPreviewItems(codes, criteriaByCode);
      },
      getDropProps: () => ({}),
      getHighlight: () => '',
      isDraft: false,
      isPreviewWithSample,
      renderAssignedChips: () => null,
      updateBlockContent: () => undefined,
    }),
    [criteriaByCode, formBlocks, isPreviewWithSample],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5 dark:border-neutral-800">
        <div>
          <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
            Nội dung bộ mẫu trọn bộ
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
            {templateKindLabel && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-neutral-800 dark:text-neutral-300">
                Loại đợt: {templateKindLabel}
              </span>
            )}
            {applicableCohort && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-neutral-800 dark:text-neutral-300">
                Khóa áp dụng: K{applicableCohort.replace(/^K/i, '')}
              </span>
            )}
            {criteria.length > 0 && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400">
                Tổng điểm tối đa: {totalMaxScore}
              </span>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Chuyển đổi xem tiêu chí và mẫu đơn đi kèm"
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'CRITERIA'}
            onClick={() => setActiveTab('CRITERIA')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === 'CRITERIA'
                ? 'bg-white text-[#0B57D0] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="size-3.5" aria-hidden="true" />
            <span>Tiêu chí ({criteria.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'FORM'}
            onClick={() => setActiveTab('FORM')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === 'FORM'
                ? 'bg-white text-[#0B57D0] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="size-3.5" aria-hidden="true" />
            <span>Mẫu đơn đi kèm</span>
          </button>
        </div>
      </div>

      {activeTab === 'CRITERIA' ? (
        criteria.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-[#0B57D0]">
              <ClipboardList className="size-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-neutral-100">
              Chưa có tiêu chí nào trong mẫu này
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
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
        )
      ) : (
        <div className="space-y-3 bg-slate-100/60 p-4 sm:p-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {hasCustomBundledForm
                ? `Mẫu đơn đi kèm riêng (${formBlocks.length} khối nội dung)`
                : `Đang dùng mẫu đơn chuẩn mặc định (${formBlocks.length} khối nội dung)`}
            </span>
          </div>
          <CanvasPaper
            activeBlockId={null}
            blocks={formBlocks}
            ctx={canvasCtx}
            dragOverIndex={null}
            isPreviewWithSample={isPreviewWithSample}
            onDragOver={() => undefined}
            onDragStart={() => undefined}
            onDrop={() => undefined}
            onPreviewChange={onPreviewChange}
            onSelectBlock={() => undefined}
            pageGuideOffsets={[]}
            paperRef={paperRef}
          />
        </div>
      )}
    </section>
  );
}
