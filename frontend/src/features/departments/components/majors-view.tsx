'use client';

import { useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Users } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useAuthSessionStore } from '@/stores/auth.store';

import { MajorInfoView } from './major-info-view';
import { MajorStudentsView } from './major-students-view';

type MajorTab = 'students' | 'info';

export function MajorsView() {
  const [activeTab, setActiveTab] = useState<MajorTab>('students');
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);

  const roleCodes = user?.roleCodes ?? [];
  const majorCodes = user?.majorCodes ?? [];

  const isAllScope = useMemo(() => {
    return roleCodes.some((r) =>
      ['SYSTEM_ADMINISTRATOR', 'SCHOOL_LEADERSHIP', 'ACADEMIC_AFFAIRS_REPRESENTATIVE'].includes(r),
    );
  }, [roleCodes]);

  const isFacultyScope = useMemo(() => {
    return roleCodes.some((r) =>
      ['FACULTY_ADMINISTRATOR', 'FACULTY_LEADERSHIP_REPRESENTATIVE'].includes(r),
    );
  }, [roleCodes]);

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <PageHeader
            icon={GraduationCap}
            title="Quản lý Ngành"
            subtitle="Quản lý danh sách các ngành đào tạo và danh sách sinh viên theo ngành"
            actions={
              <div
                id="page-header-actions-target"
                className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-2.5"
              />
            }
          />

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'students'
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Users className="size-3.5" />
              <span>Sinh viên theo ngành</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'info'
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <GraduationCap className="size-3.5" />
              <span>Thông tin ngành</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'students' ? (
            <MajorStudentsView
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              queryClient={queryClient}
              userMajorCodes={majorCodes}
            />
          ) : (
            <MajorInfoView
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              queryClient={queryClient}
            />
          )}
        </div>
      </div>
    </main>
  );
}
