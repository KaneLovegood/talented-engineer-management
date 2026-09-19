'use client';

import React from 'react';

import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import type {
  ActiveCycle,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

interface StudentApplicationFormTabProps {
  achievements: StudentAchievement[];
  applicationForm: Record<string, any> | null;
  cycle: ActiveCycle;
  selectedApp: any;
  selections: Record<string, string[]>;
}

export function StudentApplicationFormTab({
  achievements,
  applicationForm,
  cycle,
  selectedApp,
  selections,
}: StudentApplicationFormTabProps) {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <KstnApplicationLetterPreview
          achievements={achievements}
          applicationForm={applicationForm || {}}
          cycle={cycle}
          selections={selections}
          submittedAt={selectedApp.submittedAt}
          readOnly
        />
      </div>
    </div>
  );
}
