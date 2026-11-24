'use client';

import {
  Archive,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Copy,
  Globe,
  Layers,
  RotateCcw,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { CanvasPaper } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper';
import { ScoringCriteriaTable } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table';
import { ScoringCriterionDetailDrawer } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-detail-drawer';
import { ScoringCriterionScoreExampleDialog } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-score-example';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import type { TemplateLibraryItem } from '../../../types/template-library.types';
import {
  formatTemplateScopeLabel,
  getTemplateStatusMeta,
  TYPE_DESCRIPTIONS,
  TYPE_ICONS,
  TYPE_LABELS,
} from '../lib/template-library-constants';

interface TemplateLibraryDetailModalProps {
  canCopy?: boolean;
  canManage?: boolean;
  onArchive?: (template: TemplateLibraryItem) => void;
  onClose: () => void;
  onCopy?: (template: TemplateLibraryItem) => void;
  onRestore?: (template: TemplateLibraryItem) => void;
  template: TemplateLibraryItem;
}

const TEMPLATE_KIND_LABELS: Record<string, string> = {
  ADMISSION: 'Xét tuyển đầu vào',
  PROMOTION: 'Xét lên lớp',
  COMPLETION: 'Xét hoàn thành',
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
};

function extractCriteria(content: Record<string, unknown>): EvaluationCriterion[] {
  if (!Array.isArray(content.criteria)) {
    return [];
  }
  return content.criteria as EvaluationCriterion[];
}

function extractAdmissionBlocks(content: Record<string, unknown>): CanvasDocumentBlock[] {
  const rawBlocks = Array.isArray(content.blocks) ? (content.blocks as CanvasDocumentBlock[]) : [];
  if (rawBlocks.length === 0) {
    return DEFAULT_CANVAS_BLOCKS;
  }
  const hasLegacyGroupedBlock = rawBlocks.some(
    (block) => block.type === 'STUDENT_INFO' || block.type === 'ACHIEVEMENT_LIST',
  );
  return hasLegacyGroupedBlock ? DEFAULT_CANVAS_BLOCKS : rawBlocks;
}

function extractStudyPlanConfig(content: Record<string, unknown>): StudyPlanTemplateConfig {
  const rawConfig = content.templateConfig ?? content.studyPlanTemplate;
  if (rawConfig && typeof rawConfig === 'object') {
    return {
      ...DEFAULT_STUDY_PLAN_TEMPLATE,
      ...(rawConfig as Partial<StudyPlanTemplateConfig>),
    };
  }
  return DEFAULT_STUDY_PLAN_TEMPLATE;
}

export function TemplateLibraryDetailModal({
  canCopy = false,
  canManage = false,
  onArchive,
  onClose,
  onCopy,
  onRestore,
  template,
}: TemplateLibraryDetailModalProps) {
  const [detailingCriterion, setDetailingCriterion] = useState<EvaluationCriterion | null>(null);
  const [previewingCriterion, setPreviewingCriterion] = useState<EvaluationCriterion | null>(null);
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(true);
  const paperRef = useRef<HTMLDivElement | null>(null);

  const hasNestedOverlay = Boolean(detailingCriterion || previewingCriterion);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !hasNestedOverlay) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hasNestedOverlay, onClose]);

  const TypeIcon = TYPE_ICONS[template.templateType];
  const statusMeta = getTemplateStatusMeta(template.isActive);
  const scopeLabel = formatTemplateScopeLabel(template);
  const hasDates = Boolean(template.createdAt && template.updatedAt);
  const createdDate = hasDates ? new Date(template.createdAt).toLocaleDateString('vi-VN') : null;
  const updatedDate = hasDates ? new Date(template.updatedAt).toLocaleDateString('vi-VN') : null;

  const content = useMemo(() => template.content ?? {}, [template.content]);
  const criteria = useMemo(
    () => (template.templateType === 'CRITERIA' ? extractCriteria(content) : []),
    [content, template.templateType],
  );
  const admissionBlocks = useMemo(
    () => (template.templateType === 'ADMISSION_FORM' ? extractAdmissionBlocks(content) : []),
    [content, template.templateType],
  );
  const studyPlanConfig = useMemo(
    () =>
      template.templateType === 'STUDENT_DECLARATION'
        ? extractStudyPlanConfig(content)
        : DEFAULT_STUDY_PLAN_TEMPLATE,
    [content, template.templateType],
  );

  const totalMaxScore = useMemo(
    () => criteria.reduce((sum, item) => sum + (Number(item.maxScore) || 0), 0),
    [criteria],
  );

  const applicableCohort =
    typeof content.applicableCohort === 'string' && content.applicableCohort.trim()
      ? content.applicableCohort.trim()
      : null;
  const templateKindKey = typeof content.templateKind === 'string' ? content.templateKind : null;
  const templateKindLabel = templateKindKey
    ? (TEMPLATE_KIND_LABELS[templateKindKey] ?? templateKindKey)
    : null;

  const readOnlyCanvasCtx: BlockRenderCtx = useMemo(
    () => ({
      criteriaMode: false,
      getAssignedSample: () => [],
      getDropProps: () => ({}),
      getHighlight: () => '',
      isDraft: false,
      isPreviewWithSample,
      renderAssignedChips: () => null,
      updateBlockContent: () => undefined,
    }),
    [isPreviewWithSample],
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[1px] sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-detail-title"
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_48px_rgba(0,0,0,0.16)] sm:rounded-[28px] dark:border-neutral-800 dark:bg-neutral-900"
      >
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-7 sm:py-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex min-w-0 items-start gap-3.5">
            <div
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400"
            >
              <TypeIcon className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="template-detail-title"
                  className="text-base leading-snug font-bold text-slate-900 sm:text-xl dark:text-neutral-100"
                >
                  {template.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                >
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
                {template.description || TYPE_DESCRIPTIONS[template.templateType]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết mẫu"
            className="focus-visible:ring-accent/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors outline-none hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <X className="size-5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-[#F8FAFD] p-4 sm:p-6 dark:bg-neutral-950/60">
          {/* Metadata Attribute Tiles */}
          <div
            className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${hasDates ? 'lg:grid-cols-4' : ''}`}
          >
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400">
                <Layers className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                  Loại mẫu
                </p>
                <p className="truncate text-sm font-bold text-slate-900 dark:text-neutral-100">
                  {TYPE_LABELS[template.templateType]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400">
                <Globe className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                  Phạm vi
                </p>
                <p className="truncate text-sm font-bold text-slate-900 dark:text-neutral-100">
                  {scopeLabel}
                </p>
              </div>
            </div>

            {hasDates && (
              <>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400">
                    <Calendar className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                      Ngày tạo
                    </p>
                    <p className="truncate text-sm font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                      {createdDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0] dark:bg-blue-950/60 dark:text-blue-400">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                      Cập nhật
                    </p>
                    <p className="truncate text-sm font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                      {updatedDate}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* 1. CRITERIA TEMPLATE CONTENT */}
          {template.templateType === 'CRITERIA' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-neutral-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                    Danh sách tiêu chí đánh giá ({criteria.length})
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
              </div>

              {criteria.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <div className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-[#0B57D0]">
                    <ClipboardList className="size-6" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    Chưa có tiêu chí nào trong mẫu này
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
                    Bạn có thể sao chép mẫu để chỉnh sửa và bổ sung tiêu chí đánh giá.
                  </p>
                </div>
              ) : (
                <ScoringCriteriaTable
                  criteria={criteria}
                  isEditable={false}
                  onEdit={() => undefined}
                  onDetail={(criterion) => setDetailingCriterion(criterion)}
                  onPreview={(criterion) => setPreviewingCriterion(criterion)}
                />
              )}
            </section>
          )}

          {/* 2. ADMISSION FORM TEMPLATE CONTENT */}
          {template.templateType === 'ADMISSION_FORM' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                  Nội dung mẫu đơn xét tuyển
                </h3>
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  {admissionBlocks.length} khối nội dung
                </span>
              </div>
              <CanvasPaper
                activeBlockId={null}
                blocks={admissionBlocks}
                ctx={readOnlyCanvasCtx}
                dragOverIndex={null}
                isPreviewWithSample={isPreviewWithSample}
                onDragOver={() => undefined}
                onDragStart={() => undefined}
                onDrop={() => undefined}
                onPreviewChange={setIsPreviewWithSample}
                onSelectBlock={() => undefined}
                pageGuideOffsets={[]}
                paperRef={paperRef}
              />
            </section>
          )}

          {/* 3. STUDENT DECLARATION / STUDY PLAN TEMPLATE CONTENT */}
          {template.templateType === 'STUDENT_DECLARATION' && (
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                Nội dung mẫu kế hoạch học tập
              </h3>
              <div className="flex justify-center overflow-x-auto rounded-2xl border border-slate-300/80 bg-slate-200/70 p-4 sm:p-6">
                <div className="w-full max-w-[850px] rounded-sm border border-slate-300 bg-white p-6 text-slate-900 shadow-lg sm:p-10">
                  <StudyPlanDocument
                    studyPlan={{
                      items: [],
                      templateConfig: studyPlanConfig,
                    }}
                    editable={false}
                  />
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-5 py-3.5 sm:px-7 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex flex-wrap items-center gap-2">
            {canManage && canCopy && onCopy && (
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={() => {
                  onClose();
                  onCopy(template);
                }}
              >
                <Copy className="size-3.5" aria-hidden="true" />
                <span>Sao chép mẫu</span>
              </Button>
            )}
            {canManage &&
              (template.isActive
                ? onArchive && (
                    <Button
                      type="button"
                      variant="drive-outline"
                      shape="pill"
                      size="pill-sm"
                      onClick={() => {
                        onClose();
                        onArchive(template);
                      }}
                    >
                      <Archive className="size-3.5 text-amber-600" aria-hidden="true" />
                      <span>Ẩn mẫu</span>
                    </Button>
                  )
                : onRestore && (
                    <Button
                      type="button"
                      variant="drive-outline"
                      shape="pill"
                      size="pill-sm"
                      onClick={() => {
                        onClose();
                        onRestore(template);
                      }}
                    >
                      <RotateCcw className="size-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Khôi phục mẫu</span>
                    </Button>
                  ))}
          </div>

          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            onClick={onClose}
          >
            Đóng
          </Button>
        </footer>
      </section>

      {detailingCriterion && (
        <ScoringCriterionDetailDrawer
          criterion={detailingCriterion}
          isEditable={false}
          onClose={() => setDetailingCriterion(null)}
          onEdit={() => undefined}
        />
      )}

      {previewingCriterion && (
        <ScoringCriterionScoreExampleDialog
          criterion={previewingCriterion}
          onClose={() => setPreviewingCriterion(null)}
        />
      )}
    </div>,
    document.body,
  );
}
