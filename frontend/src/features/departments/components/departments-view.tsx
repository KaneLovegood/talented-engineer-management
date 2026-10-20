'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, GraduationCap } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyLecturersView } from './faculty-lecturers-view';
import { MajorStudentsView } from './major-students-view';

type ActiveTab = 'faculties' | 'majors';

export function DepartmentsView() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('faculties');
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();

  const roleCodes = user?.roleCodes ?? [];
  const facultyCodes = user?.facultyCodes ?? [];
  const majorCodes = user?.majorCodes ?? [];

  const { isAllScope, isFacultyScope, isMajorScope, canManageStudents } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [user, isSystemAdmin],
  );

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <PageHeader
            icon={Building2}
            title="Quản lý Khoa & Ngành"
            subtitle="Quản lý danh sách giảng viên theo khoa và danh sách sinh viên theo từng ngành đào tạo"
            actions={
              <div
                id="page-header-actions-target"
                className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-2.5"
              />
            }
          />

          {/* Minimalist Monochrome Tabs */}
          <div className="flex border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('faculties')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'faculties'
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Building2 className="size-3.5" />
              <span>Khoa & Giảng viên</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('majors')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'majors'
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <GraduationCap className="size-3.5" />
              <span>Ngành & Sinh viên</span>
            </button>
          </div>

          {/* Tab Panels */}
          {activeTab === 'faculties' ? (
            <FacultyLecturersView
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              isMajorScope={isMajorScope}
              userFacultyCodes={facultyCodes}
              userMajorCodes={majorCodes}
              queryClient={queryClient}
              userRoleCodes={roleCodes}
            />
          ) : (
            <MajorStudentsView
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              isMajorScope={isMajorScope}
              userFacultyCodes={facultyCodes}
              userMajorCodes={majorCodes}
              canManageStudents={canManageStudents}
              queryClient={queryClient}
            />
          )}
        </div>
      </div>
    </main>
  );
}
