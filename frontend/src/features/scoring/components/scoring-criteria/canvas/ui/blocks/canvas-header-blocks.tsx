'use client';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { RichEditableBlock } from '@/features/scoring/components/scoring-criteria/canvas/ui/rich-editable-block';

// Khối tiêu đề / quốc hiệu, tách từ application-form-canvas.tsx (không đổi UI).
export function CanvasHeaderBlocks({
  block,
  ctx,
}: {
  block: CanvasDocumentBlock;
  ctx: BlockRenderCtx;
}) {
  return (
    <>
      {/* 1. HEADER_APPENDIX */}
      {block.type === 'HEADER_APPENDIX' && (
        <div className="space-y-0.5 text-center">
          <RichEditableBlock
            html={block.content ?? 'PHỤ LỤC 1'}
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
            className="text-center font-bold tracking-wider uppercase"
          />
          <RichEditableBlock
            html={
              block.subContent ??
              '(Kèm theo Quyết định số 242/QĐ-ĐHCN ngày 24 tháng 7 năm 2025 của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)'
            }
            onChange={(val) => ctx.updateBlockContent(block.id, { subContent: val })}
            className="text-center text-[10.5pt] text-slate-700 italic"
          />
        </div>
      )}

      {/* 2. TWO_COLUMNS */}
      {block.type === 'TWO_COLUMNS' && (
        <div className="grid grid-cols-12 items-start gap-3 text-center">
          <div className="col-span-5 leading-tight">
            <RichEditableBlock
              html={block.leftTitle ?? '<strong>BỘ CÔNG THƯƠNG</strong>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { leftTitle: val })}
              className="text-center font-bold tracking-wide"
            />
            <RichEditableBlock
              html={
                block.leftContent ??
                '<strong>TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP<br/>THÀNH PHỐ HỒ CHÍ MINH</strong>'
              }
              onChange={(val) => ctx.updateBlockContent(block.id, { leftContent: val })}
              className="mt-0.5 text-center font-bold uppercase"
            />
            <div className="mx-auto mt-1 h-[1px] w-24 bg-slate-800" />
          </div>

          <div className="col-span-7 leading-tight">
            <RichEditableBlock
              html={block.rightTitle ?? '<strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { rightTitle: val })}
              className="text-center font-bold uppercase"
            />
            <RichEditableBlock
              html={block.rightContent ?? '<strong>Độc lập - Tự do - Hạnh phúc</strong>'}
              onChange={(val) => ctx.updateBlockContent(block.id, { rightContent: val })}
              className="mt-0.5 text-center font-bold"
            />
            <div className="mx-auto mt-1 h-[1px] w-32 bg-slate-800" />
          </div>
        </div>
      )}

      {/* 3. TITLE */}
      {block.type === 'TITLE' && (
        <div className="space-y-0.5 text-center">
          <RichEditableBlock
            html={block.content ?? '<strong>ĐƠN XIN XÉT TUYỂN</strong>'}
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
            className="text-center font-bold tracking-wide uppercase"
            style={{ fontSize: `${block.style.fontSize}pt` }}
          />
          <RichEditableBlock
            html={block.subContent ?? '<strong>CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG</strong>'}
            onChange={(val) => ctx.updateBlockContent(block.id, { subContent: val })}
            className="text-center font-bold tracking-wide uppercase"
            style={{ fontSize: `${Math.max(11, block.style.fontSize - 2)}pt` }}
          />
        </div>
      )}
    </>
  );
}
