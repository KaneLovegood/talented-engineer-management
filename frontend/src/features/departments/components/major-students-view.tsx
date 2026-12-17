'use client';

import { Plus, RotateCcw, UsersRound } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import {
  MajorStudentDetailModal,
  MajorStudentFormModal,
  MajorStudentImportModal,
  MajorStudentsFilterBar,
  MajorStudentsGridMode,
  MajorStudentsListMode,
  useMajorStudentsView,
} from './students-management';

export function MajorStudentsView() {
  const vm = useMajorStudentsView();

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const showPagination =
    !(vm.isLoading && vm.students.length === 0) &&
    vm.students.length > 0 &&
    Boolean(vm.pagination && vm.pagination.total > 0);

  const canAddStudent = vm.canCreateStudents && vm.manageableMajors.length > 0;

  return (
    <main className="bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 pb-0 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
      <h1 className="sr-only">Quản lý sinh viên theo ngành</h1>

      <div
        className={cn(
          'mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8',
          !showPagination && 'pb-4 sm:pb-6 lg:pb-6',
        )}
      >
        <div className="shrink-0">
          <MajorStudentsFilterBar vm={vm} />
        </div>

        {vm.error ? (
          <DismissibleNotice
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
          >
            <span>{vm.error}</span>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={vm.refetch}
            >
              Thử lại
            </Button>
          </DismissibleNotice>
        ) : null}

        {vm.isLoading && vm.students.length === 0 ? (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <table className="w-full border-collapse">
              <tbody>
                <TableRowsSkeleton columns={6} rows={vm.pageSize} />
              </tbody>
            </table>
          </div>
        ) : vm.students.length === 0 ? (
          <div className="min-h-0 flex-1 overflow-y-auto pt-1">
            <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
              <div
                aria-hidden="true"
                className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
              >
                <UsersRound className="size-7" />
              </div>
              <p className="text-fg mt-4 text-base font-bold">
                {vm.isFilterActive
                  ? 'Không tìm thấy sinh viên phù hợp'
                  : 'Chưa có sinh viên nào trong phạm vi này'}
              </p>
              <p className="text-fg-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
                {vm.isFilterActive
                  ? 'Thử thay đổi hoặc xóa bộ lọc để xem lại danh sách sinh viên.'
                  : canAddStudent
                    ? 'Thêm sinh viên thủ công hoặc nhập danh sách sinh viên từ file Excel.'
                    : 'Hiện chưa có dữ liệu sinh viên trong các ngành thuộc phạm vi quản lý của bạn.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {vm.isFilterActive ? (
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="pill-sm"
                    onClick={vm.handleResetFilters}
                  >
                    <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                    <span>Xóa bộ lọc</span>
                  </Button>
                ) : null}
                {canAddStudent ? (
                  <Button
                    type="button"
                    variant="drive-primary"
                    shape="pill"
                    size="pill-sm"
                    onClick={() => vm.setIsCreateModalOpen(true)}
                  >
                    <Plus className="mr-1.5 size-4" aria-hidden="true" />
                    <span>Thêm sinh viên</span>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div aria-busy={vm.isFetching} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {vm.viewMode === 'list' ? (
              <MajorStudentsListMode
                canDeleteStudent={vm.canDeleteStudent}
                canEditStudent={vm.canEditStudent}
                facultyNameMap={vm.facultyNameMap}
                majorNameMap={vm.majorNameMap}
                onDelete={vm.setDeletingStudent}
                onEdit={vm.setEditingStudent}
                onSort={vm.handleSort}
                onView={vm.setViewingStudent}
                sortDirection={vm.sortDirection}
                sortField={vm.sortField}
                students={vm.students}
              />
            ) : null}

            <MajorStudentsGridMode
              canDeleteStudent={vm.canDeleteStudent}
              canEditStudent={vm.canEditStudent}
              facultyNameMap={vm.facultyNameMap}
              majorNameMap={vm.majorNameMap}
              onDelete={vm.setDeletingStudent}
              onEdit={vm.setEditingStudent}
              onView={vm.setViewingStudent}
              students={vm.students}
              viewMode={vm.viewMode}
            />
          </div>
        )}
      </div>

      {showPagination && vm.pagination ? (
        <PinnedPaginationFooter
          page={vm.page}
          totalPages={vm.pagination.totalPages}
          totalItems={vm.pagination.total}
          itemLabel="sinh viên"
          pageSize={vm.pageSize}
          pageSizeOptions={[5, 10, 20]}
          onPageSizeChange={(newSize) => {
            vm.setPageSize(newSize);
            vm.setPage(1);
          }}
          onPageChange={vm.setPage}
          disabled={vm.isFetching}
        />
      ) : null}

      {/* Xem chi tiết sinh viên */}
      <MajorStudentDetailModal
        canManage={vm.viewingStudent ? vm.canEditStudent(vm.viewingStudent) : false}
        facultyNameMap={vm.facultyNameMap}
        majorNameMap={vm.majorNameMap}
        onClose={() => vm.setViewingStudent(null)}
        onEdit={vm.setEditingStudent}
        student={vm.viewingStudent}
      />

      {/* Thêm / Sửa sinh viên */}
      {vm.isCreateModalOpen || vm.editingStudent ? (
        <MajorStudentFormModal
          key={vm.editingStudent?.id ?? `create-${vm.defaultManageMajorCode}`}
          defaultMajorCode={vm.defaultManageMajorCode}
          isOpen={vm.isCreateModalOpen || Boolean(vm.editingStudent)}
          isPending={vm.createMutation.isPending || vm.updateMutation.isPending}
          manageableMajors={vm.manageableMajors}
          onClose={() => {
            vm.setIsCreateModalOpen(false);
            vm.setEditingStudent(null);
          }}
          onCreate={(majorCode, input) => vm.createMutation.mutate({ input, majorCode })}
          onUpdate={(majorCode, studentCode, input) =>
            vm.updateMutation.mutate({ input, majorCode, studentCode })
          }
          student={vm.editingStudent}
        />
      ) : null}

      {/* Nhập Excel */}
      {vm.isImportModalOpen ? (
        <MajorStudentImportModal
          key={`import-${vm.defaultManageMajorCode}`}
          defaultMajorCode={vm.defaultManageMajorCode}
          isOpen={vm.isImportModalOpen}
          isPending={vm.importMutation.isPending}
          manageableMajors={vm.manageableMajors}
          onClose={() => vm.setIsImportModalOpen(false)}
          onImport={(majorCode, file) => vm.importMutation.mutateAsync({ file, majorCode })}
        />
      ) : null}

      {/* Xác nhận xóa sinh viên */}
      <ConfirmationModal
        isOpen={Boolean(vm.deletingStudent)}
        onClose={() => vm.setDeletingStudent(null)}
        onConfirm={() => {
          if (vm.deletingStudent) {
            vm.deleteMutation.mutate({
              majorCode: vm.deletingStudent.majorCode,
              studentCode: vm.deletingStudent.studentCode,
            });
          }
        }}
        isLoading={vm.deleteMutation.isPending}
        variant="destructive"
        title="Xóa sinh viên khỏi ngành"
        description={
          vm.deletingStudent
            ? `Bạn có chắc chắn muốn xóa sinh viên "${vm.deletingStudent.fullName}" (${vm.deletingStudent.studentCode}) khỏi ngành ${vm.deletingStudent.majorName || vm.deletingStudent.majorCode}?`
            : ''
        }
        confirmText="Xác nhận xóa"
      />
    </main>
  );
}
