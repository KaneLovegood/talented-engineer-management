'use client';

import { FileText, ListChecks } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { MaterialOpenInNewIcon } from '@/components/ui/material-icons';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import {
  formatCohortDisplay,
  formatFacultyDisplayName,
  formatStudentDate,
  getStudentEvaluationChipMeta,
} from '@/features/programs/components/program-class/lib/program-class-helpers';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import type {
  ClassStudentApplicationSummary,
  ClassStudentDetail,
  ProgramClass,
  ProgramSummary,
} from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

export type StudentDocumentTab = 'LETTER' | 'CRITERIA' | 'STUDY_PLAN';

interface StudentProfileInfoSectionsProps {
  currentClass?: ProgramClass;
  onOpenApplication: (applicationId: string, tab: StudentDocumentTab) => void;
  primaryApplication: ClassStudentApplicationSummary | null;
  program: ProgramSummary;
  student: ClassStudentDetail;
}

/**
 * Google Drive M3 identity hero and personal/academic F-pattern info bands
 * for a student inside a KSTN class.
 */
export function StudentProfileInfoSections({
  currentClass,
  onOpenApplication,
  primaryApplication,
  program,
  student,
}: StudentProfileInfoSectionsProps) {
  const dobLabel = formatStudentDate(student.dateOfBirth);
  const facultyDisplay = formatFacultyDisplayName(program.facultyName, program.majorName);
  const cohortDisplay = formatCohortDisplay(
    student.cohort || program.entryCohortCode,
    program.entryYear,
  );
  const evalChip = getStudentEvaluationChipMeta(student.evaluationStatus);
  const classLabel = currentClass?.code || currentClass?.name || 'Lớp KSTN';

  return (
    <div className="space-y-6">
      {/* 1. Profile Hero (Google Account / Drive M3 style) */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <StudentAvatar avatarUrl={student.avatarUrl} name={student.name} size="xl" />

          <div className="min-w-0 flex-1">
            <h1 className="text-xl leading-tight font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
              {student.name}
            </h1>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 tabular-nums dark:text-neutral-200">
                <span>{student.studentCode}</span>
                <CopyButton
                  value={student.studentCode}
                  label="Sao chép mã sinh viên"
                  className="text-slate-400 hover:text-slate-700"
                />
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-neutral-600">
                ·
              </span>
              <span className="font-mono font-medium text-slate-700 dark:text-neutral-300">
                {classLabel}
              </span>
              {typeof student.currentKstnYear === 'number' ? (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-neutral-600">
                    ·
                  </span>
                  <span>Năm {student.currentKstnYear}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Trạng thái gọn không viền */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
            <span>Đang theo học</span>
          </span>
          {evalChip ? (
            <span
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold',
                evalChip.badgeClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', evalChip.dotClass)}
              />
              <span>{evalChip.label}</span>
            </span>
          ) : null}
        </div>
      </section>

      {/* Lối tắt mobile & tablet (< lg) để nút rộng rãi, không ép chật thanh breadcrumb */}
      {primaryApplication ? (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:hidden">
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill"
            onClick={() => onOpenApplication(primaryApplication.id, 'CRITERIA')}
            className="h-10 w-full px-3.5 text-xs font-semibold sm:w-auto sm:px-4.5 sm:text-sm"
          >
            <ListChecks className="size-4 shrink-0" aria-hidden="true" />
            <span>Xem tiêu chí nộp</span>
          </Button>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill"
            onClick={() => onOpenApplication(primaryApplication.id, 'LETTER')}
            className="h-10 w-full px-3.5 text-xs font-semibold sm:w-auto sm:px-4.5 sm:text-sm"
          >
            <FileText className="size-4 shrink-0" aria-hidden="true" />
            <span>Xem đơn đăng ký</span>
          </Button>
        </div>
      ) : null}

      {/* 2. F-Pattern Band: Thông tin cá nhân & liên hệ */}
      <div>
        <CycleFormBand title="Thông tin cá nhân" caption="Liên hệ & thông tin định danh sinh viên">
          <div className="bg-drive-card/60 rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60">
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 sm:gap-y-5">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Mã sinh viên</dt>
                <dd className="mt-1 flex items-center gap-1.5">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums sm:text-base dark:text-neutral-100">
                    {student.studentCode}
                  </span>
                  <CopyButton value={student.studentCode} label="Sao chép mã sinh viên" />
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Email trường</dt>
                <dd className="mt-1 flex min-w-0 items-center gap-1.5">
                  {student.institutionalEmail ? (
                    <>
                      <a
                        href={`mailto:${student.institutionalEmail}`}
                        className="text-drive-blue truncate text-sm font-semibold hover:underline sm:text-[15px] dark:text-blue-300"
                        title={student.institutionalEmail}
                      >
                        {student.institutionalEmail}
                      </a>
                      <CopyButton value={student.institutionalEmail} label="Sao chép email" />
                    </>
                  ) : (
                    <span className="text-sm text-slate-400 italic dark:text-neutral-500">
                      Chưa cập nhật
                    </span>
                  )}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Số điện thoại</dt>
                <dd className="mt-1 flex items-center gap-1.5">
                  {student.phone ? (
                    <>
                      <a
                        href={`tel:${student.phone}`}
                        className="text-sm font-semibold text-slate-900 tabular-nums hover:underline sm:text-[15px] dark:text-neutral-100"
                      >
                        {student.phone}
                      </a>
                      <CopyButton value={student.phone} label="Sao chép số điện thoại" />
                    </>
                  ) : (
                    <span className="text-sm text-slate-400 italic dark:text-neutral-500">
                      Chưa cập nhật
                    </span>
                  )}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Ngày sinh</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums sm:text-[15px] dark:text-neutral-100">
                  {dobLabel ?? (
                    <span className="font-normal text-slate-400 italic dark:text-neutral-500">
                      Chưa cập nhật
                    </span>
                  )}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Nơi sinh</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-neutral-100">
                  {student.placeOfBirth || (
                    <span className="font-normal text-slate-400 italic dark:text-neutral-500">
                      Chưa cập nhật
                    </span>
                  )}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Lớp hành chính</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-neutral-100">
                  {student.className || (
                    <span className="font-sans font-normal text-slate-400 italic dark:text-neutral-500">
                      Chưa cập nhật
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </CycleFormBand>

        {/* 3. F-Pattern Band: Chương trình & Lớp KSTN */}
        <CycleFormBand title="Thông tin đào tạo" caption="Chương trình & lớp KSTN đang theo học">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="bg-drive-card/60 flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-7 dark:bg-neutral-800/60">
              <span className="text-xs text-slate-500 dark:text-neutral-400">Chương trình</span>
              <Link
                href={`/dashboard/programs/${program.id}`}
                className="text-drive-blue hover:text-drive-blue-hover inline-flex items-start gap-1.5 text-sm leading-snug font-bold transition-colors hover:underline sm:text-[15px] dark:text-blue-300"
              >
                <span>{program.name}</span>
                <MaterialOpenInNewIcon className="mt-0.5 size-3.5 shrink-0 opacity-80" />
              </Link>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                {program.majorName ? `${facultyDisplay} · ${program.majorName}` : facultyDisplay}
                {student.specialization ? ` · ${student.specialization}` : ''}
              </p>
            </div>

            <div className="bg-drive-card/60 flex min-w-0 flex-col justify-center rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-5 dark:bg-neutral-800/60">
              <dl className="grid grid-cols-2 gap-4">
                <div className="min-w-0">
                  <dt className="text-xs text-slate-500 dark:text-neutral-400">Lớp KSTN</dt>
                  <dd className="mt-1">
                    {currentClass ? (
                      <Link
                        href={`/dashboard/programs/${program.id}/classes/${currentClass.id}`}
                        className="text-drive-blue inline-flex items-center gap-1 font-mono text-sm font-bold hover:underline sm:text-base dark:text-blue-300"
                      >
                        <span className="truncate">{currentClass.code}</span>
                      </Link>
                    ) : (
                      <span className="text-sm font-bold text-slate-900 dark:text-neutral-100">
                        —
                      </span>
                    )}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs text-slate-500 dark:text-neutral-400">Khóa & Năm</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums sm:text-base dark:text-neutral-100">
                      {cohortDisplay}
                    </span>
                    <span className="bg-drive-blue-container/70 text-drive-blue-on-container inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold dark:bg-blue-950/75 dark:text-blue-200">
                      Năm {student.currentKstnYear ?? program.talentedEngineerYear ?? 1}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </CycleFormBand>
      </div>
    </div>
  );
}
