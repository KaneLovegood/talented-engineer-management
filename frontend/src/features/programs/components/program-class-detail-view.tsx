'use client';

import Link from 'next/link';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { MaterialArrowBackIcon, MaterialErrorIcon } from '@/components/ui/material-icons';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { ProgramClassHeaderActions } from '@/features/programs/components/program-class-header-actions';

import { useProgramClassDetail } from './program-class/hooks/use-program-class-detail';
import { ProgramClassBanners } from './program-class/ui/program-class-banners';
import { ProgramClassHero } from './program-class/ui/program-class-hero';
import { ProgramClassModals } from './program-class/ui/program-class-modals';
import { ProgramClassStudentsSection } from './program-class/ui/program-class-students-section';

/**
 * Class detail workspace redesigned in Google Drive Material 3 Expressive style,
 * matching `ProgramDetailView`, `AdmissionCycleDetailView`, and `RuleSetDetailView`.
 */
export function ProgramClassDetailView() {
  const vm = useProgramClassDetail();

  if (vm.programQuery.isLoading || vm.classesQuery.isLoading) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải thông tin lớp học..." />
        </div>
      </DriveSheetMain>
    );
  }

  if (!vm.program) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12 text-center sm:px-6 lg:px-8">
          <MaterialErrorIcon className="mx-auto size-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-neutral-100">
            Không tìm thấy thông tin
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
            Lớp hoặc chương trình không tồn tại.
          </p>
          <div className="mt-5">
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/programs" />}
              variant="drive-outline"
              shape="pill"
              size="pill"
            >
              <MaterialArrowBackIcon className="size-4" />
              <span>Quay lại danh sách chương trình</span>
            </Button>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  const totalStudents = vm.pagination?.total ?? vm.students.length;
  const showPagination = Boolean(vm.pagination && vm.pagination.total > 0);
  const pinMobilePagination = Boolean(
    showPagination && !vm.isStudent && (vm.pagination?.totalPages ?? 1) > 1,
  );

  return (
    <DriveSheetMain
      scrollClassName={pinMobilePagination ? 'pb-16 lg:pb-6' : undefined}
      footer={
        showPagination && vm.pagination ? (
          <PinnedPaginationFooter
            fixedBelowLg={pinMobilePagination}
            page={vm.pagination.page}
            totalPages={vm.pagination.totalPages}
            totalItems={vm.pagination.total}
            currentCount={vm.sortedStudents.length}
            itemLabel="sinh viên"
            hasPreviousPage={vm.pagination.hasPreviousPage}
            hasNextPage={vm.pagination.hasNextPage}
            onPageChange={(newPage) => vm.setCurrentPage(newPage)}
          />
        ) : undefined
      }
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Top Breadcrumb Navigation & Google M3 Pill Action Bar */}
        <header className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-4 dark:border-neutral-800">
          <BreadcrumbBack
            href={`/dashboard/programs/${vm.program.id}`}
            parentLabel={vm.program.code || vm.program.name}
            ancestors={[
              { href: '/dashboard/programs', label: 'Chương trình' },
              {
                href: `/dashboard/programs/${vm.program.id}`,
                label: vm.program.code || vm.program.name,
              },
            ]}
            currentLabel={vm.currentClass?.code || 'Chi tiết lớp'}
            backLabel="Quay lại chi tiết chương trình"
          />

          <ProgramClassHeaderActions
            isStudent={vm.isStudent}
            isSchoolLeadership={vm.isSchoolLeadership}
            isAcademicAffairs={vm.isAcademicAffairs}
            canManageClasses={vm.canManageClasses}
            proposalStatus={vm.proposalStatus}
            proposalDetail={vm.proposalDetail}
            currentClass={vm.currentClass}
            primaryCycle={vm.primaryCycle}
            studentsCount={vm.students.length}
            isPreparingExport={vm.isPreparingExport}
            isSubmitProposalPending={vm.submitProposalMutation.isPending}
            isAnnouncePending={vm.announceMutation.isPending}
            onOpenSubmitProposalModal={() => vm.setIsSubmitProposalModalOpen(true)}
            onOpenForwardModal={() => vm.setIsForwardModalOpen(true)}
            onOpenRectorModal={() => vm.setIsRectorModalOpen(true)}
            onOpenRejectModal={() => vm.setIsRejectModalOpen(true)}
            onOpenReturnResultModal={() => vm.setIsReturnResultModalOpen(true)}
            onOpenAnnounceModal={() => vm.setIsAnnounceModalOpen(true)}
            onOpenExportPdf={vm.handleOpenExportPdf}
            onOpenEditClass={() => vm.setIsEditClassModalOpen(true)}
          />
        </header>

        <div className="mt-5 flex flex-col gap-5 sm:mt-6 sm:gap-6">
          {/* Class Hero Title, Tonal Status Chips & Metadata Strip */}
          <ProgramClassHero
            canManageClasses={vm.canManageClasses}
            currentClass={vm.currentClass}
            isStudent={vm.isStudent}
            primaryCycleExists={Boolean(vm.primaryCycle)}
            program={vm.program}
            proposalDetail={vm.proposalDetail}
            proposalStatus={vm.proposalStatus}
            totalStudents={totalStudents}
          />

          {/* Workflow & Retention Alert Banners */}
          <ProgramClassBanners
            canManageClasses={vm.canManageClasses}
            proposalDetail={vm.proposalDetail}
            proposalStatus={vm.proposalStatus}
            unapprovedCount={vm.unapprovedStudents.length}
          />

          {/* Student Roster Section (Google Drive Toolbar + Cards / Table) */}
          <ProgramClassStudentsSection
            candidateByStudentCodeMap={vm.candidateByStudentCodeMap}
            canManageStudents={vm.canManageStudents}
            contactFilter={vm.contactFilter}
            hasOtherClasses={vm.otherClasses.length > 0}
            isFetching={vm.studentsQuery.isFetching}
            isLoading={vm.studentsQuery.isLoading}
            isSearching={vm.isSearching}
            onContactFilterChange={vm.handleContactFilterChange}
            onEditStudent={vm.openEditModal}
            onInspectStudent={vm.handleInspectStudent}
            onMoveStudent={vm.openMoveModal}
            onRefresh={vm.handleRefreshStudents}
            onRemoveStudent={vm.setStudentToRemove}
            onResetFilters={vm.handleResetFilters}
            onSearchChange={vm.handleSearchChange}
            onSort={vm.handleSort}
            page={vm.pagination?.page ?? 1}
            pageLimit={vm.pagination?.limit ?? 20}
            rawStudentsCount={vm.students.length}
            searchQuery={vm.searchQuery}
            sortColumn={vm.sortColumn}
            sortDirection={vm.sortDirection}
            students={vm.sortedStudents}
            totalCount={totalStudents}
          />
        </div>

        <ProgramClassModals vm={vm} />
      </div>
    </DriveSheetMain>
  );
}
