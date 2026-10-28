import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CriterionPreviewDraftData } from '@/features/scoring/utils/criterion-preview';

export function CriterionFormHeader({ draft }: { draft: CriterionPreviewDraftData }) {
  return (
    <div className="border-line rounded-xl border bg-white p-6 shadow-2xs sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {draft.criterionName || 'Tiêu chí chưa đặt tên'}
        </h1>
        <div className="flex flex-wrap items-center gap-1.5">
          {draft.isMandatory && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 uppercase">
              Bắt buộc
            </span>
          )}
          {draft.weight !== undefined && draft.weight > 0 && (
            <SimpleTooltip
              content={
                <span>
                  Hệ số nhân <strong>x{draft.weight}</strong>: Điểm đạt được của tiêu chí này sẽ
                  được nhân với hệ số {draft.weight} khi tính điểm xét tuyển tổng kết.
                </span>
              }
            >
              <span className="cursor-help rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-200/80">
                Trọng số: {draft.weight}
              </span>
            </SimpleTooltip>
          )}
        </div>
      </div>
      {draft.criterionDescription && (
        <p className="mt-3 text-xs leading-relaxed whitespace-pre-line text-slate-600 sm:text-sm">
          {draft.criterionDescription}
        </p>
      )}
      <div className="border-line mt-4 border-t pt-3 text-[11px] text-rose-600">
        * Biểu thị câu hỏi bắt buộc
      </div>
    </div>
  );
}
