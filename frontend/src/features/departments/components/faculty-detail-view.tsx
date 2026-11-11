'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ClipboardList, GraduationCap, Landmark } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { DriveSurface } from '@/components/ui/drive-surface';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getMajors } from '@/features/departments/api/departments.api';
import type { Faculty } from '@/features/departments/types/departments.types';
import { getPrograms } from '@/features/programs/api/programs.api';
import { listRuleSets } from '@/features/scoring/api/scoring.api';

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof GraduationCap;
  children: ReactNode;
}) {
  return (
    <DriveSurface as="section" className="space-y-3 shadow-2xs">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-[#001F5B]">
        <Icon className="size-4" /> {title}
      </h2>
      {children}
    </DriveSurface>
  );
}

export function FacultyDetailView({ faculty }: { faculty: Faculty }) {
  const { canRead } = useRbac();
  const majorsQuery = useQuery({
    queryKey: ['departments', 'faculty-detail', faculty.code, 'majors'],
    queryFn: () => getMajors(faculty.code),
    enabled: canRead('MAJOR'),
  });
  const programsQuery = useQuery({
    queryKey: ['faculty-detail', faculty.code, 'programs'],
    queryFn: getPrograms,
    enabled: canRead('PROGRAM'),
  });
  const cyclesQuery = useQuery({
    queryKey: ['faculty-detail', faculty.code, 'cycles'],
    queryFn: () => listAdmissionCycles(),
    enabled: canRead('PROGRAM_CYCLE'),
  });
  const criteriaQuery = useQuery({
    queryKey: ['faculty-detail', faculty.code, 'criteria'],
    queryFn: () => listRuleSets({ page: 1, limit: 100 }),
    enabled: canRead('CRITERIA'),
  });

  const majors = majorsQuery.data ?? [];
  const programs = (programsQuery.data ?? []).filter(
    (program) => program.facultyCode === faculty.code,
  );
  const programIds = new Set(programs.map((program) => program.id));
  const cycles = (cyclesQuery.data ?? []).filter((cycle) => programIds.has(cycle.programId));
  const majorCodes = new Set(majors.map((major) => major.code));
  const criteria = (criteriaQuery.data?.items ?? []).filter(
    (item) =>
      item.managingDepartment === faculty.code ||
      (item.majorCode && majorCodes.has(item.majorCode)),
  );

  return (
    <div className="space-y-4">
      <DriveSurface className="flex items-start gap-3 shadow-2xs">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#001F5B]">
          <Landmark className="size-5" />
        </span>
        <div>
          <p className="font-mono text-xs font-semibold text-blue-800">{faculty.code}</p>
          <h1 className="mt-0.5 text-lg font-bold text-slate-900">{faculty.name}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Thông tin đào tạo và các cấu hình thuộc khoa.
          </p>
        </div>
      </DriveSurface>

      {canRead('MAJOR') && (
        <Section title={`Ngành (${majors.length})`} icon={GraduationCap}>
          <EntityList
            loading={majorsQuery.isPending}
            empty="Khoa chưa có ngành nào."
            items={majors.map((major) => ({ label: major.name, detail: major.code }))}
          />
        </Section>
      )}
      {canRead('PROGRAM') && (
        <Section title={`Chương trình KSTN (${programs.length})`} icon={GraduationCap}>
          <EntityList
            loading={programsQuery.isPending}
            empty="Khoa chưa có chương trình KSTN nào."
            items={programs.map((program) => ({
              label: program.name,
              detail: `${program.code} · ${program.majorName}`,
              href: `/dashboard/programs/${program.id}`,
            }))}
          />
        </Section>
      )}
      {canRead('PROGRAM_CYCLE') && (
        <Section title={`Đợt tuyển sinh (${cycles.length})`} icon={CalendarDays}>
          <EntityList
            loading={cyclesQuery.isPending || programsQuery.isPending}
            empty="Khoa chưa có đợt tuyển sinh nào."
            items={cycles.map((cycle) => ({
              label: cycle.name,
              detail:
                (
                  {
                    DRAFT: 'Bản nháp',
                    IN_PROGRESS: 'Đang diễn ra',
                    ENDED: 'Đã kết thúc',
                    PUBLISHED: 'Đã công bố',
                  } as const
                )[cycle.status] ?? cycle.status,
              href: `/dashboard/admission-cycles/${cycle.id}`,
            }))}
          />
        </Section>
      )}
      {canRead('CRITERIA') && (
        <Section title={`Bộ tiêu chí đánh giá (${criteria.length})`} icon={ClipboardList}>
          <EntityList
            loading={criteriaQuery.isPending}
            empty="Khoa chưa có bộ tiêu chí đánh giá nào."
            items={criteria.map((item) => ({ label: item.name, detail: item.description }))}
            moreHref="/dashboard/scoring"
          />
        </Section>
      )}
    </div>
  );
}

function EntityList({
  loading,
  empty,
  items,
  moreHref,
}: {
  loading: boolean;
  empty: string;
  items: Array<{ label: string; detail?: string; href?: string }>;
  moreHref?: string;
}) {
  if (loading) {
    return <p className="text-sm text-slate-500">Đang tải dữ liệu…</p>;
  }
  return items.length ? (
    <ul className="divide-y divide-slate-100">
      {items.map((item, index) => (
        <li
          key={`${item.label}-${index}`}
          className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">{item.label}</p>
            {item.detail && <p className="mt-0.5 truncate text-xs text-slate-500">{item.detail}</p>}
          </div>
          {item.href && (
            <Link className="text-xs font-semibold text-blue-800 hover:underline" href={item.href}>
              Chi tiết
            </Link>
          )}
        </li>
      ))}
      {moreHref && (
        <li className="pt-2">
          <Link className="text-xs font-semibold text-blue-800 hover:underline" href={moreHref}>
            Mở quản lý tiêu chí
          </Link>
        </li>
      )}
    </ul>
  ) : (
    <p className="text-sm text-slate-500">{empty}</p>
  );
}
