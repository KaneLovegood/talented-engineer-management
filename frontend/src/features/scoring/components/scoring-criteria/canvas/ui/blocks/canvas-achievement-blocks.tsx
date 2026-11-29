'use client';

import { ApplicationFormCriterionList } from '@/features/admission-cycles/components/application-form-criterion-list';
import {
  type CanvasDocumentBlock,
  extractCriterionCodes,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import { criterionPlaceholder } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import {
  EditableBlockLabel,
  getBlockLabel,
} from '@/features/scoring/components/scoring-criteria/canvas/ui/editable-block-label';
import { RichEditableBlock } from '@/features/scoring/components/scoring-criteria/canvas/ui/rich-editable-block';

// Khối thành tích (4 chuẩn + tùy chỉnh), tách từ application-form-canvas.tsx.
export function CanvasAchievementBlocks({
  block,
  ctx,
}: {
  block: CanvasDocumentBlock;
  ctx: BlockRenderCtx;
}) {
  const { criteriaMode, isPreviewWithSample } = ctx;
  const assignedSample = ctx.getAssignedSample(block.id);
  const criterionHighlight = ctx.getHighlight(block.id);
  const academicLabel = getBlockLabel(block, 'academicResult', 'Kết quả học tập');
  const languageLabel = getBlockLabel(block, 'languageResult', 'Chứng chỉ ngoại ngữ');
  const trainingLabel = getBlockLabel(block, 'trainingResult', 'Kết quả rèn luyện sinh viên');
  const researchLabel = getBlockLabel(block, 'researchResult', 'Thành tích học thuật, nghiên cứu');

  return (
    <>
      {/* 6. CÁC DÒNG THÀNH TÍCH CHUẨN */}
      {block.type === 'ACHIEVEMENT_ACADEMIC' &&
        isPreviewWithSample &&
        criteriaMode &&
        assignedSample.length > 0 && (
          <ApplicationFormCriterionList
            sectionLabel={academicLabel}
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
            fieldSeparators={block.fieldSeparators}
          />
        )}
      {block.type === 'ACHIEVEMENT_ACADEMIC' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Kết quả học tập:"
              labelKey="academicResult"
              className="shrink-0"
            />
            {criteriaMode && !isPreviewWithSample && ctx.renderAssignedChips(block.id)}
            {isPreviewWithSample && !criteriaMode && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.academicResult}
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        )}

      {block.type === 'ACHIEVEMENT_LANGUAGE' &&
        isPreviewWithSample &&
        criteriaMode &&
        assignedSample.length > 0 && (
          <ApplicationFormCriterionList
            sectionLabel={languageLabel}
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
            fieldSeparators={block.fieldSeparators}
          />
        )}
      {block.type === 'ACHIEVEMENT_LANGUAGE' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Chứng chỉ ngoại ngữ:"
              labelKey="languageResult"
              className="shrink-0"
            />
            {criteriaMode && !isPreviewWithSample && ctx.renderAssignedChips(block.id)}
            {isPreviewWithSample && !criteriaMode && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.languageResult}
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        )}

      {block.type === 'ACHIEVEMENT_TRAINING' &&
        isPreviewWithSample &&
        criteriaMode &&
        assignedSample.length > 0 && (
          <ApplicationFormCriterionList
            sectionLabel={trainingLabel}
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
            fieldSeparators={block.fieldSeparators}
          />
        )}
      {block.type === 'ACHIEVEMENT_TRAINING' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Kết quả rèn luyện sinh viên:"
              labelKey="trainingResult"
              className="shrink-0"
            />
            {criteriaMode && !isPreviewWithSample && ctx.renderAssignedChips(block.id)}
            {isPreviewWithSample && !criteriaMode && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.trainingResult}
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        )}

      {block.type === 'ACHIEVEMENT_RESEARCH' && (
        <div>
          {isPreviewWithSample ? (
            criteriaMode ? (
              assignedSample.length > 0 ? (
                <ApplicationFormCriterionList
                  sectionLabel={researchLabel}
                  items={assignedSample}
                  showItemTitles={false}
                  inline
                  hiddenFieldLabels={block.hiddenFieldLabels}
                  fieldSeparators={block.fieldSeparators}
                />
              ) : (
                <div className="flex items-baseline gap-1">
                  <span>
                    {researchLabel}
                    {!researchLabel.trimEnd().endsWith(':') && ':'}
                  </span>
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                </div>
              )
            ) : (
              <div className="flex items-baseline gap-1">
                <span className="shrink-0">
                  {researchLabel}
                  {!researchLabel.trimEnd().endsWith(':') && ':'}
                </span>
                <strong className="font-bold text-slate-950">
                  {SAMPLE_STUDENT_DATA.researchResult}
                </strong>
                <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
              </div>
            )
          ) : (
            <div
              className={`flex items-baseline gap-1 ${criterionHighlight}`}
              {...ctx.getDropProps(block.id)}
            >
              <EditableBlockLabel
                block={block}
                ctx={ctx}
                fallback="Thành tích học thuật, nghiên cứu:"
                labelKey="researchResult"
                className="shrink-0"
              />
              {criteriaMode && ctx.renderAssignedChips(block.id)}
              <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
            </div>
          )}
        </div>
      )}

      {/* KHỐI TÙY CHỈNH MỚI 1: Tiêu chí thành tích bổ sung */}
      {block.type === 'ACHIEVEMENT_CUSTOM' &&
        isPreviewWithSample &&
        criteriaMode &&
        assignedSample.length > 0 && (
          <ApplicationFormCriterionList
            sectionLabel={
              block.content
                ?.replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '')
                .replace(/<[^>]+>/g, '')
                .trim() || 'Tiêu chí / Thành tích bổ sung:'
            }
            items={assignedSample}
            showItemTitles
            hiddenFieldLabels={block.hiddenFieldLabels}
            fieldSeparators={block.fieldSeparators}
          />
        )}
      {block.type === 'ACHIEVEMENT_CUSTOM' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <RichEditableBlock
              html={
                criteriaMode
                  ? block.content?.replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '').trim() ||
                    'Tiêu chí / Thành tích bổ sung:'
                  : (block.content ?? 'Tiêu chí / Thành tích bổ sung:')
              }
              onChange={(val) => {
                if (!criteriaMode) {
                  ctx.updateBlockContent(block.id, { content: val });
                  return;
                }
                // Giữ lại mã tiêu chí đã gán khi sửa nhãn (placeholder
                // hiển thị dạng chip riêng, không nằm trong ô soạn).
                const kept = extractCriterionCodes(block.content ?? '')
                  .map((code) => criterionPlaceholder(code))
                  .join(' ');
                const clean = val.replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '').trim();
                ctx.updateBlockContent(block.id, {
                  content: kept ? `${clean} ${kept}` : clean,
                });
              }}
              className="shrink-0 font-medium"
            />
            {criteriaMode && !isPreviewWithSample && ctx.renderAssignedChips(block.id)}
            {isPreviewWithSample && !criteriaMode && (
              <strong className="font-bold text-slate-950">
                Chứng chỉ bồi dưỡng chuyên môn / Hoạt động phong trào
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        )}
    </>
  );
}
