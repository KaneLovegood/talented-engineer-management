'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import React, { useMemo } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useAuthSessionStore } from '@/stores/auth.store';

import { FacultyLecturersView } from './faculty-lecturers-view';

export function FacultiesView() {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);

  const roleCodes = user?.roleCodes ?? [];

  const isAllScope = useMemo(() => {
    return roleCodes.some((r) =>
      ['SYSTEM_ADMINISTRATOR', 'SCHOOL_LEADERSHIP', 'ACADEMIC_AFFAIRS_REPRESENTATIVE'].includes(r),
    );
  }, [roleCodes]);

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-4">
          <PageHeader
            icon={Building2}
            title="Quản lý Khoa"
            subtitle="Quản lý danh sách các khoa và cán bộ, giảng viên trực thuộc từng khoa"
          />

          <FacultyLecturersView
            isAllScope={isAllScope}
            queryClient={queryClient}
            userRoleCodes={roleCodes}
          />
        </div>
      </div>
    </main>
  );
}
