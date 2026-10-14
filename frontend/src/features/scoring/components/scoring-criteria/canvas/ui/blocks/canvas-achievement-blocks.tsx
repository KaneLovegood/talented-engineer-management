'use client';

import { ApplicationFormCriterionList } from '@/features/admission-cycles/components/application-form-criterion-list';
import {
  type CanvasDocumentBlock,
  extractCriterionCodes,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import { criterionPlaceholder } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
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

  return (
    <>
      {/* 6. CÁC DÒNG THÀNH TÍCH CHUẨN */}
      {block.type === 'ACHIEVEMENT_ACADEMIC' &&
        isPreviewWithSample &&
        criteriaMode &&
        assignedSample.length > 0 && (
          <ApplicationFormCriterionList
            sectionLabel="Kết quả học tập"
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
          />
        )}
      {block.type === 'ACHIEVEMENT_ACADEMIC' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <span className="shrink-0">Kết quả học tập:</span>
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
            sectionLabel="Chứng chỉ ngoại ngữ"
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
          />
        )}
      {block.type === 'ACHIEVEMENT_LANGUAGE' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <span className="shrink-0">Chứng chỉ ngoại ngữ:</span>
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
            sectionLabel="Kết quả rèn luyện sinh viên"
            items={assignedSample}
            showItemTitles={assignedSample.length > 1}
            hiddenFieldLabels={block.hiddenFieldLabels}
          />
        )}
      {block.type === 'ACHIEVEMENT_TRAINING' &&
        !(isPreviewWithSample && criteriaMode && assignedSample.length > 0) && (
          <div
            className={`flex items-baseline gap-1 ${criterionHighlight}`}
            {...ctx.getDropProps(block.id)}
          >
            <span className="shrink-0">Kết quả rèn luyện sinh viên:</span>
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
                  sectionLabel="Thành tích học thuật, nghiên cứu"
                  items={assignedSample}
                  showItemTitles
                  hiddenFieldLabels={block.hiddenFieldLabels}
                />
              ) : (
                <div className="flex items-baseline gap-1">
                  <span>Thành tích học thuật, nghiên cứu:</span>
                  <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
                </div>
              )
            ) : (
              <div className="space-y-1">
                <div className="flex items-baseline gap-1">
                  <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
                  <strong className="font-bold text-slate-950">
                    Giải Nhất - Cuộc thi demo (Cấp Trường)
                  </strong>
                  <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="inline-block pl-6 font-semibold text-slate-700">–</span>
                  <strong className="font-bold text-slate-950">
                    Bài báo: hội nghị demo (Trong nước)
                  </strong>
                  <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
                </div>
              </div>
            )
          ) : (
            <div
              className={`flex items-baseline gap-1 ${criterionHighlight}`}
              {...ctx.getDropProps(block.id)}
            >
              <span className="shrink-0">Thành tích học thuật, nghiên cứu:</span>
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
