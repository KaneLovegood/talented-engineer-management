'use client';

import { Download, Eye, FileText, LoaderCircle } from 'lucide-react';
import React from 'react';

import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';

export interface CandidateCriteriaTabProps {
  isLoadingFileId: string | null;
  onDownloadFile: (file: {
    fileId?: string;
    id?: string;
    originalName?: string;
    name?: string;
  }) => Promise<void>;
  onPreviewFile: (file: {
    fileId?: string;
    id?: string;
    originalName?: string;
    name?: string;
  }) => Promise<void>;
  submittedCriteriaItems: Array<{
    attributes: Record<string, unknown>;
    criterion: any;
    evidenceFiles: any[];
    hasSubmission: boolean;
    matchedAch: any;
    title: string;
  }>;
}

export function CandidateCriteriaTab({
  isLoadingFileId,
  onDownloadFile,
  onPreviewFile,
  submittedCriteriaItems,
}: CandidateCriteriaTabProps) {
  if (submittedCriteriaItems.length === 0) {
    return (
      <div className="mx-auto max-w-[850px] rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
        <p className="text-sm font-medium text-slate-500">
          Sinh viên chưa đính kèm tiêu chí riêng nào.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[850px] space-y-4">
      {submittedCriteriaItems.map((item) => {
        const crit = item.criterion;
        const hasInputSchema = Boolean(crit.inputSchema?.length);
        return (
          <div
            key={crit.code}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{crit.name}</span>
                {crit.isMandatory && (
                  <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                    Bắt buộc
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Điểm tối đa: {crit.maxScore}đ
              </span>
            </div>

            {/* Criterion Questions and Student Answers */}
            <div className="mt-4">
              {hasInputSchema ? (
                <CriterionFormRenderer
                  mode="readonly"
                  fields={crit.inputSchema}
                  values={item.attributes}
                  hideFileQuestions
                />
              ) : Object.keys(item.attributes).length > 0 ? (
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  {Object.entries(item.attributes).map(([key, value]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span className="font-medium text-slate-500">{key}:</span>
                      <span className="text-right font-semibold text-slate-800">
                        {String(value)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Tiêu chí này không yêu cầu biểu mẫu nhập liệu riêng.
                </p>
              )}
            </div>

            {/* Attached Evidence Files */}
            {item.evidenceFiles.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <h5 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Tệp minh chứng đính kèm ({item.evidenceFiles.length})
                </h5>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {item.evidenceFiles.map((file: any) => {
                    const fileId = file.fileId || file.id;
                    const fileName = file.originalName || file.name || 'Tệp minh chứng đính kèm';
                    if (!fileId) {
                      return null;
                    }
                    return (
                      <div
                        key={fileId}
                        className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="size-4 shrink-0 text-slate-600" />
                          <span className="truncate font-medium text-slate-800" title={fileName}>
                            {fileName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={isLoadingFileId === fileId}
                            onClick={() =>
                              void onPreviewFile({
                                fileId,
                                originalName: fileName,
                              })
                            }
                            className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
                            title="Xem trực tiếp tệp"
                            aria-label={`Xem trực tiếp tệp ${fileName}`}
                          >
                            {isLoadingFileId === fileId ? (
                              <LoaderCircle className="size-3.5 animate-spin text-slate-600" />
                            ) : (
                              <Eye className="size-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onDownloadFile({
                                fileId,
                                originalName: fileName,
                              })
                            }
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
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
