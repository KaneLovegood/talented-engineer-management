'use client';

import { Download, FileText, X } from 'lucide-react';

import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';

interface WorkspaceLightboxProps {
  cycleForReviewerPreview: any;
  detail: any;
  mappedAchievements: any[];
  onClosePreview: () => void;
  previewFile: { fileId: string; originalName: string; url: string } | null;
  selections: Record<string, string[]>;
}

// Lightbox xem tệp + phần tử PDF export ẩn, tách từ applications-view.tsx.
export function WorkspaceLightbox({
  cycleForReviewerPreview,
  detail,
  mappedAchievements,
  onClosePreview,
  previewFile,
  selections,
}: WorkspaceLightboxProps) {
  return (
    <>
      {/* Offscreen Reviewer PDF Export Elements */}
      {detail && (
        <div
          aria-hidden="true"
          className="print:hidden"
          style={{
            position: 'fixed',
            left: '-9999px',
            top: 0,
            width: '800px',
            pointerEvents: 'none',
            zIndex: -9999,
          }}
        >
          <div id="kstn-export-reviewer-letter">
            <KstnApplicationLetterPreview
              achievements={mappedAchievements}
              applicationForm={detail.applicationForm || {}}
              cycle={cycleForReviewerPreview}
              selections={selections}
              submittedAt={detail.submittedAt}
              readOnly
            />
          </div>
          <div id="kstn-export-reviewer-plan" className="mt-8">
            <StudyPlanDocument
              studyPlan={detail.studyPlan}
              studentName={detail.studentName}
              studentCode={detail.studentCode}
              submittedAt={detail.submittedAt}
              defaultProgramName={detail.programName || cycleForReviewerPreview?.programName}
              defaultAcademicYear={cycleForReviewerPreview?.academicYear}
            />
          </div>
        </div>
      )}

      {/* FILE PREVIEW LIGHTBOX / MODAL */}
      {previewFile && (
        <div
          className="animate-in fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs duration-150"
          onClick={onClosePreview}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-5">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="text-accent size-5" />
                <span className="truncate text-sm font-bold text-slate-800">
                  {previewFile.originalName}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={onClosePreview}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="flex min-h-[400px] flex-1 items-center justify-center overflow-auto bg-slate-900/5 p-4">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="bg-accent hover:bg-accent-strong mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
