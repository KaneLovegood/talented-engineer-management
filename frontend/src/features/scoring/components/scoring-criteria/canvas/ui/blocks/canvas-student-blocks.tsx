'use client';

import {
  type CanvasDocumentBlock,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { EditableBlockLabel } from '@/features/scoring/components/scoring-criteria/canvas/ui/editable-block-label';
import { RichEditableBlock } from '@/features/scoring/components/scoring-criteria/canvas/ui/rich-editable-block';

// Khối thông tin sinh viên, tách từ application-form-canvas.tsx (không đổi UI).
export function CanvasStudentBlocks({
  block,
  ctx,
}: {
  block: CanvasDocumentBlock;
  ctx: BlockRenderCtx;
}) {
  const { isPreviewWithSample } = ctx;
  return (
    <>
      {/* 4. RECIPIENT */}
      {block.type === 'RECIPIENT' && (
        <div className="space-y-0.5">
          <RichEditableBlock
            html={
              block.content ??
              '<strong>Kính gửi:</strong> Ban Giám hiệu Trường Đại học Công nghiệp Thành phố Hồ Chí Minh.'
            }
            onChange={(val) => ctx.updateBlockContent(block.id, { content: val })}
          />
          <div className="flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Phòng Đào tạo; Khoa/Viện:"
              labelKey="facultyName"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.facultyName}
              </strong>
            )}
            <span className="min-w-[100px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* 5. CÁC TRƯỜNG THÔNG TIN SINH VIÊN */}
      {block.type === 'STUDENT_NAME' && (
        <div className="flex items-baseline gap-1">
          <EditableBlockLabel
            block={block}
            ctx={ctx}
            fallback="Tôi tên là:"
            labelKey="fullName"
            className="shrink-0"
          />
          {isPreviewWithSample && (
            <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.fullName}</strong>
          )}
          <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
        </div>
      )}

      {/* Dòng 2: Ngày sinh & Nơi sinh */}
      {block.type === 'STUDENT_DOB_POB' && (
        <div className="grid grid-cols-12 items-baseline gap-4">
          <div className="col-span-6 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Ngày tháng năm sinh:"
              labelKey="dateOfBirth"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.dateOfBirth}
              </strong>
            )}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
          </div>
          <div className="col-span-6 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Nơi sinh:"
              labelKey="placeOfBirth"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.placeOfBirth}
              </strong>
            )}
            <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* Dòng 3: MSSV - Lớp - Khóa học */}
      {block.type === 'STUDENT_CODE_CLASS' && (
        <div className="grid grid-cols-12 items-baseline gap-3">
          <div className="col-span-5 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Mã số sinh viên:"
              labelKey="studentCode"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.studentCode}
              </strong>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
          </div>
          <div className="col-span-4 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Lớp:"
              labelKey="className"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.className}</strong>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
          </div>
          <div className="col-span-3 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Khóa học:"
              labelKey="cohortCode"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.cohortCode}</strong>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* Dòng 4: Ngành & Chuyên ngành */}
      {block.type === 'STUDENT_MAJOR' && (
        <div className="grid grid-cols-12 items-baseline gap-4">
          <div className="col-span-6 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Ngành:"
              labelKey="majorName"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.majorName}</strong>
            )}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
          </div>
          <div className="col-span-6 flex items-baseline gap-1">
            <EditableBlockLabel
              block={block}
              ctx={ctx}
              fallback="Chuyên ngành:"
              labelKey="specialization"
              className="shrink-0"
            />
            {isPreviewWithSample && (
              <strong className="font-bold text-slate-950">
                {SAMPLE_STUDENT_DATA.specialization}
              </strong>
            )}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-500" />
          </div>
        </div>
      )}

      {/* Dòng 5: Khoa/Viện */}
      {block.type === 'STUDENT_FACULTY' && (
        <div className="flex items-baseline gap-1">
          <EditableBlockLabel
            block={block}
            ctx={ctx}
            fallback="Khoa/Viện:"
            labelKey="facultyName"
            className="shrink-0"
          />
          {isPreviewWithSample && (
            <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.facultyName}</strong>
          )}
          <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
        </div>
      )}

      {/* Dòng 6: Điện thoại liên hệ */}
      {block.type === 'STUDENT_PHONE' && (
        <div className="flex items-baseline gap-1">
          <EditableBlockLabel
            block={block}
            ctx={ctx}
            fallback="Điện thoại liên hệ:"
            labelKey="phone"
            className="shrink-0"
          />
          {isPreviewWithSample && (
            <strong className="font-bold text-slate-950">{SAMPLE_STUDENT_DATA.phone}</strong>
          )}
          <span className="min-w-[50px] flex-1 border-b border-dotted border-slate-500" />
        </div>
      )}
    </>
  );
}
