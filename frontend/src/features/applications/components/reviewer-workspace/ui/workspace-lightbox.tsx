'use client';

import { FilePreviewModal } from '@/components/ui/file-preview-modal';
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

      {/* FILE PREVIEW MODAL */}
      <FilePreviewModal file={previewFile} onClose={onClosePreview} />
    </>
  );
}
