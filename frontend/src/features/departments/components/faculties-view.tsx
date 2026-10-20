'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, Users } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyInfoView } from './faculty-info-view';
import { FacultyLecturersView } from './faculty-lecturers-view';

type FacultyTab = 'lecturers' | 'info';

export function FacultiesView() {
  const [activeTab, setActiveTab] = useState<FacultyTab>('lecturers');
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();

  const roleCodes = user?.roleCodes ?? [];
  const facultyCodes = user?.facultyCodes ?? [];
  const majorCodes = user?.majorCodes ?? [];

  const { isAllScope, isFacultyScope, isMajorScope, canManageFaculties } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [user, isSystemAdmin],
  );

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <PageHeader
            icon={Building2}
            title="Quản lý Khoa"
            subtitle="Quản lý danh sách các khoa và cán bộ, giảng viên trực thuộc từng khoa"
          />

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('lecturers')}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === 'lecturers'
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Users className="size-3.5" />
              <span>Cán bộ & Giảng viên</span>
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
              <Building2 className="size-3.5" />
              <span>Thông tin khoa</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'lecturers' ? (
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
            <FacultyInfoView
              canManage={canManageFaculties}
              isAllScope={isAllScope}
              isFacultyScope={isFacultyScope}
              userFacultyCodes={facultyCodes}
              queryClient={queryClient}
            />
          )}
        </div>
      </div>
    </main>
  );
}
