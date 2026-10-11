'use client';

import { Award, CheckCircle2, FileText, ListChecks } from 'lucide-react';

import { EmptyState } from '@/components/ui/empty-state';
import {
  isDoneItem,
  reviewStatusClass,
  reviewStatusNames,
} from '@/features/admission-cycles/components/application-detail-view/lib/application-detail-helpers';
import type { FieldThread } from '@/features/admission-cycles/components/application-detail-view/lib/application-detail-helpers';
import { formatDateTime } from '@/lib/utils';

interface CriteriaListProps {
  doneCount: number;
  fieldThreads: Record<string, FieldThread[]>;
  onOpenCriterion: (code: string) => void;
  selectedCode: string | null;
  setDetailHost: (node: HTMLDivElement | null) => void;
  submittedAt?: string | null;
  submittedCount: number;
  submittedCriteria: any[];
}

export function CriteriaList(props: CriteriaListProps) {
  const {
    doneCount,
    fieldThreads,
    onOpenCriterion,
    selectedCode,
    setDetailHost,
    submittedAt,
    submittedCount,
    submittedCriteria,
  } = props;

  return (
    <section
      aria-label="Thẩm định từng tiêu chí sinh viên đã nộp"
      className="rounded-xl border border-slate-200/90 bg-white shadow-xs"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
          <Award className="text-accent size-4" />
          Tiêu chí đã nộp ({submittedCount})
        </h2>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
            Đã xong {doneCount}/{submittedCount}
          </span>
          <span>Nộp lúc: {formatDateTime(submittedAt)}</span>
        </div>
      </div>

      {/* Bấm trực tiếp thẻ tiêu chí để mở biểu mẫu xét bên dưới */}
      {submittedCount > 0 && (
        <div className="p-4 sm:p-5">
          <ul aria-label="Danh sách tiêu chí" className="space-y-2.5">
            {submittedCriteria.map((item: any) => {
              const code = item.criterion.code as string;
              const isActive = code === selectedCode;
              const done = isDoneItem(item);
              const draftCount = (fieldThreads[code] ?? []).length;
              const statusKey = item.reviewStatus;
              return (
                <li key={item.criterion.id || code}>
                  <button
                    type="button"
                    onClick={() => onOpenCriterion(code)}
                    aria-expanded={isActive}
                    aria-controls={isActive ? 'criterion-detail' : undefined}
                    className={`focus-visible:outline-accent flex w-full cursor-pointer flex-wrap items-center gap-3 rounded-xl border bg-white px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-4 ${
                      isActive ? 'border-accent' : 'hover:border-accent/40 border-slate-200/90'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        item.criterion.isMandatory
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-blue-50 text-[#1a428a]'
                      }`}
                    >
                      <FileText className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-sm font-bold text-slate-900"
                          title={item.criterion.name}
                        >
                          {item.criterion.name}
                        </span>
                        {item.criterion.isMandatory ? (
                          <span className="rounded-md border border-rose-300 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                            Bắt buộc
                          </span>
                        ) : (
                          <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                            Tùy chọn
                          </span>
                        )}
                        {done ? (
                          <CheckCircle2
                            className="size-4 shrink-0 text-emerald-600"
                            aria-label="Đã xong"
                          />
                        ) : null}
                        {draftCount > 0 ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {draftCount} nháp
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                        Điểm tối đa: {item.criterion.maxScore}đ
                        {item.title ? ` · Đã nộp: ${item.title}` : ''}
                      </span>
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${reviewStatusClass(statusKey)}`}
                    >
                      {reviewStatusNames[statusKey] || statusKey}
                    </span>
                    {item.matchedAch?.isResubmitted === true && (
                      <span
                        title="Thành tích này đã được sinh viên nộp lại và đang chờ duyệt lại"
                        className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-violet-800"
                      >
                        Nộp lại
                      </span>
                    )}
                    <span
                      title={
                        item.reviewStatus === 'APPROVED'
                          ? `Hệ thống chấm: ${Number(item.rawScore ?? item.score).toFixed(2)}đ`
                          : `Tạm trừ điểm (hệ thống chấm ${Number(item.rawScore ?? 0).toFixed(2)}đ). Sẽ cộng lại khi bổ sung và được duyệt Đạt.`
                      }
                      className="font-mono text-sm font-bold text-slate-900"
                    >
                      {Number(item.score).toFixed(2)}đ
                      {item.reviewStatus !== 'APPROVED' && Number(item.rawScore ?? 0) > 0 ? (
                        <span className="ml-1 text-[11px] font-medium text-slate-400 line-through">
                          {Number(item.rawScore).toFixed(2)}đ
                        </span>
                      ) : null}
                    </span>
                  </button>
                  {isActive && <div ref={setDetailHost} />}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {submittedCount === 0 && (
        <div className="border-t border-slate-100 p-4 sm:p-6">
          <EmptyState
            variant="dashed"
            icon={<ListChecks className="size-6" />}
            title="Sinh viên chưa nộp minh chứng"
            description="Hồ sơ này chưa có minh chứng nào được nộp."
          />
        </div>
      )}
    </section>
  );
}
