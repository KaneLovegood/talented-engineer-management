'use client';

import { Download, Eye, FileText, LoaderCircle, Pencil } from 'lucide-react';

import { PEN_CURSOR } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import { InlineThreadBox } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/inline-thread-box';

interface CriterionDetailProps {
  activeAnnotateField: { key: string; label: string } | null;
  annotateCounts: Record<string, number>;
  commentMode: boolean;
  composerText: string;
  currentThreads: Array<{ fieldKey: string; fieldLabel: string; text: string }>;
  evidenceFiles: any[];
  formAttributes: Record<string, unknown>;
  isLoadingFileId: string | null;
  onAnnotateField: (field: { key: string; label: string }) => void;
  onComposerCancel: () => void;
  onComposerSave: () => void;
  onComposerTextChange: (value: string) => void;
  onDeleteFieldThread: (fieldKey: string, indexInField: number) => void;
  onDownloadFile: (file: { fileId: string; originalName: string }) => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSetDecisionHost: (el: HTMLDivElement | null) => void;
  selectedCriterion: any;
  selectedSnap: any;
  threadsByField: Record<string, string[]>;
}

// Chi tiết tiêu chí đang chọn (portal), tách từ application-detail-view.tsx.
export function CriterionDetail({
  activeAnnotateField,
  annotateCounts,
  commentMode,
  composerText,
  currentThreads,
  evidenceFiles,
  formAttributes,
  isLoadingFileId,
  onAnnotateField,
  onComposerCancel,
  onComposerSave,
  onComposerTextChange,
  onDeleteFieldThread,
  onDownloadFile,
  onPreviewFile,
  onSetDecisionHost,
  selectedCriterion,
  selectedSnap,
  threadsByField,
}: CriterionDetailProps) {
  return (
    <div
      id="criterion-detail"
      className="mt-3 min-w-0 scroll-mt-20 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-6"
    >
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {/* Biểu mẫu sinh viên đã điền */}
        <section
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
          style={commentMode ? { cursor: PEN_CURSOR } : undefined}
        >
          <p className="mt-1 text-sm font-bold text-slate-900">
            {selectedSnap.title || selectedSnap.name || 'Minh chứng đã nộp'}
          </p>
          {commentMode && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-blue-800">
              <Pencil className="size-3.5 shrink-0" />
              <span>
                Chế độ bình luận — trỏ bút vào trường hoặc tệp cần góp ý rồi bấm để ghim bình luận
                {currentThreads.length > 0 ? ` (${currentThreads.length} nháp)` : ''}.
              </span>
            </div>
          )}
          <div className="mt-4">
            {selectedCriterion?.inputSchema?.length ? (
              <CriterionFormRenderer
                mode="readonly"
                fields={selectedCriterion.inputSchema}
                values={formAttributes}
                hideFileQuestions
                annotationMode={commentMode}
                annotatedFieldKeys={annotateCounts}
                activeFieldKey={activeAnnotateField?.key}
                onAnnotateField={onAnnotateField}
                composerFieldKey={activeAnnotateField?.key ?? null}
                composerText={composerText}
                onComposerTextChange={onComposerTextChange}
                onComposerSave={onComposerSave}
                onComposerCancel={onComposerCancel}
                threadsByField={threadsByField}
                onDeleteThread={onDeleteFieldThread}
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

          {/* Tệp minh chứng */}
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
                  const fileFieldKey = `file:${fileId}`;
                  const fileFieldLabel = `Tệp "${fileName}"`;
                  const fileThreadList = threadsByField[fileFieldKey] ?? [];
                  const isFileComposerOpen = activeAnnotateField?.key === fileFieldKey;
                  const openFileComposer = () =>
                    onAnnotateField({ key: fileFieldKey, label: fileFieldLabel });
                  return (
                    <div key={fileId}>
                      <div
                        onClick={commentMode ? openFileComposer : undefined}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition-colors ${
                          isFileComposerOpen
                            ? 'border-amber-400 bg-amber-50/50 ring-2 ring-amber-300'
                            : fileThreadList.length > 0
                              ? 'border-amber-300 bg-amber-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                        }${
                          commentMode && !isFileComposerOpen && fileThreadList.length === 0
                            ? 'hover:border-blue-400 hover:ring-1 hover:ring-blue-200'
                            : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="text-accent size-4 shrink-0" />
                          <span className="truncate font-medium text-slate-800" title={fileName}>
                            {fileName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {commentMode ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openFileComposer();
                              }}
                              title={`Bình luận về ${fileFieldLabel}`}
                              aria-label={`Bình luận về ${fileFieldLabel}`}
                              className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                            >
                              <Pencil className="size-3.5" />
                              {fileThreadList.length > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                                  {fileThreadList.length}
                                </span>
                              )}
                            </button>
                          ) : (
                            fileThreadList.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFileComposer();
                                }}
                                title={`Xem ${fileThreadList.length} bình luận về ${fileFieldLabel}`}
                                aria-label={`Xem ${fileThreadList.length} bình luận về ${fileFieldLabel}`}
                                className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 transition-colors hover:bg-amber-100"
                              >
                                <Eye className="size-3.5" />
                                <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                                  {fileThreadList.length}
                                </span>
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            disabled={isLoadingFileId === fileId}
                            onClick={(e) => {
                              e.stopPropagation();
                              void onPreviewFile({
                                fileId,
                                originalName: fileName,
                              });
                            }}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              void onDownloadFile({
                                fileId,
                                originalName: fileName,
                              });
                            }}
                            className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="Tải về"
                            aria-label={`Tải tệp ${fileName} về`}
                          >
                            <Download className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      {commentMode && (fileThreadList.length > 0 || isFileComposerOpen) && (
                        <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50/40 p-2">
                          <InlineThreadBox
                            threads={fileThreadList}
                            composerOpen={isFileComposerOpen}
                            composerText={composerText}
                            composerPlaceholder={`Bình luận về ${fileFieldLabel}...`}
                            composerLabel={`Bình luận về ${fileFieldLabel}`}
                            className="mt-0 border-t-0 pt-0"
                            onComposerTextChange={onComposerTextChange}
                            onComposerSave={onComposerSave}
                            onComposerCancel={onComposerCancel}
                            onDeleteThread={(i) => onDeleteFieldThread(fileFieldKey, i)}
                          />
                        </div>
                      )}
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
