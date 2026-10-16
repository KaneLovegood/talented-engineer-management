'use client';

import { useQueryClient } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import React, { useMemo } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useAuthSessionStore } from '@/stores/auth.store';

import { MajorStudentsView } from './major-students-view';

export function MajorsView() {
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
          />

          <MajorStudentsView
            isAllScope={isAllScope}
            isFacultyScope={isFacultyScope}
            queryClient={queryClient}
            userMajorCodes={majorCodes}
          />
        </div>
      </div>
    </main>
  );
}
