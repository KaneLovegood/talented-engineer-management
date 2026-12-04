'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText, ListChecks } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { MaterialArrowBackIcon, MaterialErrorIcon } from '@/components/ui/material-icons';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { CandidateApplicationModal } from '@/features/final-results/components/candidate-application-modal';
import {
  classStudentDetailQueryOptions,
  programClassesQueryOptions,
  programDetailQueryOptions,
} from '@/features/programs/hooks/programs.queries';

import { StudentProfileApplicationsSection } from './ui/student-profile-applications-section';
import {
  type StudentDocumentTab,
  StudentProfileInfoSections,
} from './ui/student-profile-info-sections';

/**
 * Staff-facing Google Drive M3 Student Profile page reachable from a class roster.
 * Displays complete student identity, contact, training info, and direct access
 * to submitted criteria, application letters, and study plans.
 */
export function ClassStudentProfileView() {
  const params = useParams();
  const programId = (params?.programId as string) || '';
  const classId = (params?.classId as string) || '';
  const studentId = (params?.studentId as string) || '';

  const [documentModal, setDocumentModal] = useState<{
    id: string;
    tab: StudentDocumentTab;
  } | null>(null);

  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));
  const studentQuery = useQuery(classStudentDetailQueryOptions(programId, classId, studentId));

  const program = programQuery.data;
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const currentClass = useMemo(() => classes.find((cls) => cls.id === classId), [classes, classId]);
  const student = studentQuery.data;
  const applications = useMemo(() => student?.applications ?? [], [student?.applications]);
  const primaryApplication = applications[0] ?? null;

  const classHref = `/dashboard/programs/${programId}/classes/${classId}`;

  if (programQuery.isLoading || classesQuery.isLoading || studentQuery.isLoading) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải hồ sơ sinh viên..." />
        </div>
      </DriveSheetMain>
    );
  }

  if (!program || !student) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12 text-center sm:px-6 lg:px-8">
          <MaterialErrorIcon className="mx-auto size-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-neutral-100">
            Không tìm thấy hồ sơ sinh viên
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
            Sinh viên không thuộc lớp học này hoặc bạn không có quyền xem thông tin.
          </p>
          <div className="mt-5">
            <Button
              nativeButton={false}
              render={<Link href={classHref} />}
              variant="drive-outline"
              shape="pill"
              size="pill"
            >
              <MaterialArrowBackIcon className="size-4" />
              <span>Quay lại danh sách lớp</span>
            </Button>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  const handleOpenApplication = (applicationId: string, tab: StudentDocumentTab) => {
    setDocumentModal({ id: applicationId, tab });
  };

  return (
    <DriveSheetMain>
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-8 sm:px-6 lg:px-8">
        {/* Top Google Drive M3 Breadcrumb & Primary Document Actions */}
        <header className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-4 dark:border-neutral-800">
          <BreadcrumbBack
            href={classHref}
            parentLabel={currentClass?.code || 'Lớp KSTN'}
            ancestors={[
              { href: '/dashboard/programs', label: 'Chương trình' },
              {
                href: `/dashboard/programs/${program.id}`,
                label: program.code || program.name,
              },
              {
                href: classHref,
                label: currentClass?.code || 'Lớp KSTN',
              },
            ]}
            currentLabel={student.name}
            backLabel="Quay lại danh sách lớp"
          />

          {primaryApplication ? (
            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill"
                onClick={() => handleOpenApplication(primaryApplication.id, 'LETTER')}
                className="px-4"
              >
                <FileText className="size-4 shrink-0" aria-hidden="true" />
                <span>Xem đơn đăng ký</span>
              </Button>
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={() => handleOpenApplication(primaryApplication.id, 'CRITERIA')}
                className="px-4.5"
              >
                <ListChecks className="size-4 shrink-0" aria-hidden="true" />
                <span>Xem tiêu chí nộp</span>
              </Button>
            </div>
          ) : null}
        </header>

        <div className="mt-5 space-y-1 sm:mt-6">
          <StudentProfileInfoSections
            currentClass={currentClass}
            onOpenApplication={handleOpenApplication}
            primaryApplication={primaryApplication}
            program={program}
            student={student}
          />

          <StudentProfileApplicationsSection
            applications={applications}
            onOpenApplication={handleOpenApplication}
          />
        </div>

        <CandidateApplicationModal
          candidateId={documentModal?.id ?? null}
          initialTab={documentModal?.tab ?? 'LETTER'}
          isOpen={Boolean(documentModal)}
          onClose={() => setDocumentModal(null)}
        />
      </div>
    </DriveSheetMain>
  );
}
