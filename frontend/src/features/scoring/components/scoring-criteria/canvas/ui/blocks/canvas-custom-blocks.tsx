'use client';

import {
  type CanvasDocumentBlock,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { RichEditableBlock } from '@/features/scoring/components/scoring-criteria/canvas/ui/rich-editable-block';

// Khối tùy chỉnh + cam kết + chữ ký, tách từ application-form-canvas.tsx.
export function CanvasCustomBlocks({
  block,
  ctx,
}: {
  block: CanvasDocumentBlock;
  ctx: BlockRenderCtx;
}) {
  const { isPreviewWithSample } = ctx;
  return (
    <>
      {/* KHỐI TÙY CHỈNH MỚI 2: Dòng 1 cột tùy chỉnh */}
      {block.type === 'CUSTOM_LINE_1COL' && (
        <div className="flex items-baseline gap-1">
          <RichEditableBlock
            html={block.content ?? 'Thông tin bổ sung:'}
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
            className="shrink-0 font-medium"
          />
          {isPreviewWithSample && (
            <strong className="font-bold text-slate-950">Dữ liệu điền mẫu...</strong>
          )}
          <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
        </div>
      )}

      {/* KHỐI TÙY CHỈNH MỚI 3: Dòng 2 cột tùy chỉnh */}
      {block.type === 'CUSTOM_LINE_2COL' && (
        <div className="grid grid-cols-12 items-baseline gap-4">
          <div className="col-span-6 flex items-baseline gap-1">
            <RichEditableBlock
              html={block.leftTitle ?? 'Thông tin 1:'}
              onChange={(val) => ctx.updateBlockContent(block.id, { leftTitle: val })}
              className="shrink-0 font-medium"
            />
            {isPreviewWithSample && <strong className="font-bold text-slate-950">Mẫu 1</strong>}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
          </div>
          <div className="col-span-6 flex items-baseline gap-1">
            <RichEditableBlock
              html={block.rightTitle ?? 'Thông tin 2:'}
              onChange={(val) => ctx.updateBlockContent(block.id, { rightTitle: val })}
              className="shrink-0 font-medium"
            />
            {isPreviewWithSample && <strong className="font-bold text-slate-950">Mẫu 2</strong>}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* 7. PROGRAM_CHOICE */}
      {block.type === 'PROGRAM_CHOICE' && (
        <div className="space-y-1">
          <RichEditableBlock
            html={
              block.content ??
              'Tôi làm đơn này xin xét tuyển vào (Chương trình Cử nhân/Kỹ sư tài năng, ngành):'
            }
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
          />
          <div className="flex items-baseline gap-1">
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {`Chương trình KSTN ${SAMPLE_STUDENT_DATA.cohortCode || 'K18'} - ngành ${SAMPLE_STUDENT_DATA.specialization || SAMPLE_STUDENT_DATA.majorName || 'Kỹ thuật phần mềm'}`}
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* 8. COMMITMENT */}
      {block.type === 'COMMITMENT' && (
        <RichEditableBlock
          html={
            block.content ??
            'Nếu trúng tuyển, tôi cam kết sẽ thực hiện nghiêm túc các nội quy, quy định, quy chế đào tạo hiện hành của Chương trình Cử nhân/Kỹ sư tài năng và của Nhà trường.'
          }
          onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
          className="text-justify leading-normal"
        />
      )}

      {/* 9. THANKS */}
      {block.type === 'THANKS' && (
        <RichEditableBlock
          html={block.content ?? 'Tôi xin trân trọng cảm ơn.'}
          onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
        />
      )}

      {/* 10. LOCATION_DATE */}
      {block.type === 'LOCATION_DATE' && (
        <div className="w-full text-right">
          <RichEditableBlock
            html={
              isPreviewWithSample
                ? `Thành phố Hồ Chí Minh, ngày ${SAMPLE_STUDENT_DATA.day} tháng ${SAMPLE_STUDENT_DATA.month} năm ${SAMPLE_STUDENT_DATA.year}`
                : (block.content ?? 'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...')
            }
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
            className="text-right text-slate-700 italic"
          />
        </div>
      )}

      {/* 11. SIGNATURE */}
      {block.type === 'SIGNATURE' && (
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="space-y-1">
            <RichEditableBlock
              html={block.leftTitle ?? '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { leftTitle: val })}
              className="text-center font-bold"
            />
            <RichEditableBlock
              html={block.leftSubtitle ?? '<em>(Ký và ghi rõ họ tên)</em>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { leftSubtitle: val })}
              className="text-center text-[10.5pt] text-slate-500 italic"
            />
            <div className="h-20" />
          </div>

          <div className="space-y-1">
            <RichEditableBlock
              html={block.rightTitle ?? '<strong>Kính đơn</strong>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { rightTitle: val })}
              className="text-center font-bold"
            />
            <RichEditableBlock
              html={block.rightSubtitle ?? '<em>(Sinh viên ký và ghi rõ họ tên)</em>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { rightSubtitle: val })}
              className="text-center text-[10.5pt] text-slate-600 italic"
            />
            <div className="flex h-20 items-end justify-center">
              {isPreviewWithSample && (
                <p className="text-base font-bold tracking-wide text-slate-950">
                  {SAMPLE_STUDENT_DATA.fullName}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 12. CUSTOM_TEXT */}
      {block.type === 'CUSTOM_TEXT' && (
        <RichEditableBlock
          html={block.content ?? ''}
          onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
        />
      )}

      {/* 13. DIVIDER */}
      {block.type === 'DIVIDER' && <div className="my-1 h-[1px] w-full bg-slate-400" />}
    </>
  );
}
