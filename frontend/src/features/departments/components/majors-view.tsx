'use client';

import { useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Users } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { MajorInfoView } from './major-info-view';
import { MajorStudentsView } from './major-students-view';

type MajorTab = 'students' | 'info';

export function MajorsView() {
  const [activeTab, setActiveTab] = useState<MajorTab>('students');
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();

  const roleCodes = user?.roleCodes ?? [];
  const facultyCodes = user?.facultyCodes ?? [];
  const majorCodes = user?.majorCodes ?? [];

  const { isAllScope, isFacultyScope, isMajorScope, canManageStudents, canManageMajors } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [user, isSystemAdmin],
  );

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
              isMajorScope={isMajorScope}
              userFacultyCodes={facultyCodes}
              userMajorCodes={majorCodes}
              canManageStudents={canManageStudents}
              queryClient={queryClient}
            />
          ) : (
            <MajorInfoView
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              isMajorScope={isMajorScope}
              userFacultyCodes={facultyCodes}
              userMajorCodes={majorCodes}
              canManageMajors={canManageMajors}
              queryClient={queryClient}
            />
          )}
        </div>
      </div>
    </main>
  );
}
