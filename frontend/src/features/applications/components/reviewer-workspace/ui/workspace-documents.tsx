'use client';

import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';

interface WorkspaceDocumentsProps {
  cycleForReviewerPreview: any;
  detail: any;
  mappedAchievements: any[];
  selections: Record<string, string[]>;
}

// Tab Đơn xét tuyển & Kế hoạch học tập, tách từ applications-view.tsx.
export function WorkspaceDocuments({
  cycleForReviewerPreview,
  detail,
  mappedAchievements,
  selections,
}: WorkspaceDocumentsProps) {
  return (
    <div className="space-y-8 p-6 sm:p-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div>
            <h3 className="text-accent text-base font-bold">
              1. Đơn đăng ký xét tuyển (Phụ lục 1)
            </h3>
            <p className="text-xs text-slate-500">
              Thông tin khai báo nguyện vọng và thành tích của sinh viên
            </p>
          </div>
        </div>
        <KstnApplicationLetterPreview
          achievements={mappedAchievements}
          applicationForm={detail?.applicationForm || {}}
          cycle={cycleForReviewerPreview}
          selections={selections}
          submittedAt={detail?.submittedAt}
          readOnly
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div>
            <h3 className="text-accent text-base font-bold">
              2. Bản cam kết & Kế hoạch học tập KSTN
            </h3>
            <p className="text-xs text-slate-500">
              Kế hoạch học tập và mục tiêu phát triển của sinh viên
            </p>
          </div>
        </div>
        <StudyPlanDocument
          studyPlan={detail?.studyPlan}
          studentName={detail?.studentName}
          studentCode={detail?.studentCode}
          submittedAt={detail?.submittedAt}
          defaultProgramName={detail?.programName || cycleForReviewerPreview?.programName}
          defaultAcademicYear={cycleForReviewerPreview?.academicYear}
        />
      </div>
    </div>
  );
}
