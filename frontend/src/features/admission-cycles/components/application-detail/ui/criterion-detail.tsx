'use client';

import { Award, Download, Eye, FileText, LoaderCircle } from 'lucide-react';

import {
  reviewStatusClass,
  reviewStatusNames,
} from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';

interface CriterionDetailProps {
  activeScore?: number;
  autoScore?: number;
  evidenceFiles: any[];
  formAttributes: Record<string, unknown>;
  isAutoScored?: boolean;
  isLoadingFileId: string | null;
  maxScore?: number;
  onDownloadFile: (file: { fileId: string; originalName: string }) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSetDecisionHost: (el: HTMLDivElement | null) => void;
  reviewStatus?: string | null;
  selectedCriterion: any;
  selectedSnap: any;
}

export function CriterionDetail({
  activeScore,
  autoScore,
  evidenceFiles,
  formAttributes,
  isAutoScored = true,
  isLoadingFileId,
  maxScore,
  onDownloadFile,
  onPreviewFile,
  onSetDecisionHost,
  reviewStatus,
  selectedCriterion,
  selectedSnap,
}: CriterionDetailProps) {
  const displayAutoScore = Number(autoScore ?? 0);
  const displayMaxScore = Number(maxScore ?? selectedCriterion?.maxScore ?? 10);
  const currentActiveScore = Number(
    isAutoScored === false ? (activeScore ?? displayAutoScore) : displayAutoScore,
  );

  return (
    <div
      id="criterion-detail"
      className="mt-3 min-w-0 scroll-mt-20 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-6"
    >
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {/* Banner Điểm tự chấm của hệ thống */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 shadow-2xs sm:p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Award className="text-accent size-4" />
              <span className="text-[11px] font-bold tracking-wider text-blue-900/80 uppercase">
                {isAutoScored === false
                  ? 'Điểm tự chấm (Người duyệt điều chỉnh)'
                  : 'Điểm tự chấm của hệ thống'}
              </span>
              {isAutoScored === false && (
                <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  Tự chấm
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5 font-mono">
              <span className="text-2xl font-black text-[#1a428a]">
                {currentActiveScore.toFixed(2)}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                / {displayMaxScore} điểm tối đa
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {isAutoScored === false
                ? `Điểm do người duyệt tự chấm. Điểm gốc hệ thống tự tính: ${displayAutoScore.toFixed(2)}đ.`
                : 'Điểm được hệ thống tự động tính dựa trên các câu trả lời và minh chứng sinh viên đã nộp.'}
            </p>
          </div>

          {reviewStatus && (
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <span className="text-[11px] font-medium text-slate-500">Trạng thái thẩm định</span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${reviewStatusClass(
                  reviewStatus,
                )}`}
              >
                {reviewStatusNames[reviewStatus] || reviewStatus}
              </span>
            </div>
          )}
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
          <p className="mt-1 text-sm font-bold text-slate-900">
            {selectedSnap.title || selectedSnap.name || 'Minh chứng đã nộp'}
          </p>
          <div className="mt-4">
            {selectedCriterion?.inputSchema?.length ? (
              <CriterionFormRenderer
                mode="readonly"
                fields={selectedCriterion.inputSchema}
                values={formAttributes}
                hideFileQuestions
              />
            ) : (
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                {Object.entries(formAttributes).map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-slate-500">{key}:</span>
                    <span className="text-right font-semibold text-slate-800">{String(value)}</span>
                  </div>
                ))}
                {Object.keys(formAttributes).length === 0 && (
                  <p className="text-slate-400 italic">Không có trường dữ liệu nào.</p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              Tệp minh chứng đính kèm ({evidenceFiles.length})
            </h4>
            {evidenceFiles.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400 italic">
                Không có tệp minh chứng đính kèm.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {evidenceFiles.map((file: any) => {
                  const fileId = file.fileId || file.id;
                  const fileName = file.originalName || file.name || 'Minh chứng đính kèm';
                  if (!fileId) {
                    return null;
                  }
                  return (
                    <div
                      key={fileId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="text-accent size-4 shrink-0" />
                        <span className="truncate font-medium text-slate-800" title={fileName}>
                          {fileName}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={isLoadingFileId === fileId}
                          onClick={() => void onPreviewFile({ fileId, originalName: fileName })}
                          className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:opacity-50"
                          title="Xem trực tiếp tệp"
                          aria-label={`Xem trực tiếp tệp ${fileName}`}
                        >
                          {isLoadingFileId === fileId ? (
                            <LoaderCircle className="text-accent size-3.5 animate-spin" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDownloadFile({ fileId, originalName: fileName })}
                          className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          title="Tải về"
                          aria-label={`Tải tệp ${fileName} về`}
                        >
                          <Download className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
        <div ref={onSetDecisionHost} />
      </div>
    </div>
  );
}
