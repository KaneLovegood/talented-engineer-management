'use client';

import React from 'react';

import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';

interface StudentStudyPlanTabProps {
  matchingCycle: any;
  selectedApp: any;
  studentCode?: string;
  studentName?: string;
  studyPlan: StudyPlanData | null | undefined;
}

export function StudentStudyPlanTab({
  matchingCycle,
  selectedApp,
  studentCode,
  studentName,
  studyPlan,
}: StudentStudyPlanTabProps) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <StudyPlanDocument
          studyPlan={studyPlan}
          studentName={studentName || selectedApp.studentName}
          studentCode={studentCode || selectedApp.studentCode}
          submittedAt={selectedApp.submittedAt}
          defaultProgramName={selectedApp.programName}
          defaultAcademicYear={matchingCycle?.academicYear || studyPlan?.academicYear}
        />
      </div>
    </div>
  );
}
