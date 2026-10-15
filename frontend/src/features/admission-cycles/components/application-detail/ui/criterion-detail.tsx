'use client';

import { Download, Eye, FileText, LoaderCircle } from 'lucide-react';

import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';

interface CriterionDetailProps {
  evidenceFiles: any[];
  formAttributes: Record<string, unknown>;
  isLoadingFileId: string | null;
  onDownloadFile: (file: { fileId: string; originalName: string }) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSetDecisionHost: (el: HTMLDivElement | null) => void;
  selectedCriterion: any;
  selectedSnap: any;
}

export function CriterionDetail({
  evidenceFiles,
  formAttributes,
  isLoadingFileId,
  onDownloadFile,
  onPreviewFile,
  onSetDecisionHost,
  selectedCriterion,
  selectedSnap,
}: CriterionDetailProps) {
  return (
    <div
      id="criterion-detail"
      className="mt-3 min-w-0 scroll-mt-20 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-6"
    >
      <div className="mx-auto w-full max-w-4xl space-y-4">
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
