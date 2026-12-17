'use client';

import { useEffect } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { cn } from '@/lib/utils';

import { isFacultyLevelRole, isUniversityLevelRole } from '../lib/profile-role-meta';
import { CreateUserDialog } from './create-user-dialog';
import { EditUserDialog } from './edit-user-dialog';
import { EffectivePermissionsDialog } from './effective-permissions-dialog';
import { UserPermissionOverridesDialog } from './user-permission-overrides-dialog';
import {
  UsersFilterBar,
  UsersPageHeader,
  UsersTable,
  useUsersManagementView,
} from './users-management/index';

export { isFacultyLevelRole, isUniversityLevelRole };

export function UsersManagementView() {
  const vm = useUsersManagementView();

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

  if (!vm.canReadUsers) {
    return <AccessDeniedView />;
  }

  const showPagination =
    !(vm.isLoading && vm.items.length === 0) &&
    vm.items.length > 0 &&
    Boolean(vm.pagination && vm.pagination.total > 0);

  const isLockConfirm = vm.statusConfirmTarget?.nextStatus === 'DISABLED';
  let statusConfirmDescription: string | undefined;
  if (vm.statusConfirmTarget) {
    const { institutionalCode, name } = vm.statusConfirmTarget.user;
    statusConfirmDescription = isLockConfirm
      ? `Bạn có chắc chắn muốn khóa tài khoản "${name}" (${institutionalCode})?`
      : `Bạn có chắc chắn muốn mở khóa tài khoản "${name}" (${institutionalCode})?`;
  }

  return (
    <main
      className={cn(
        'bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Tài khoản</h1>
        <div className="shrink-0">
          <UsersFilterBar
            actions={
              <UsersPageHeader
                canCreateUser={vm.canCreateUser}
                onOpenCreate={() => vm.setIsCreateOpen(true)}
                onViewModeChange={vm.setViewMode}
                viewMode={vm.viewMode}
              />
            }
            allowedRoles={vm.allowedRoles}
            availableFaculties={vm.availableFaculties}
            availableMajors={vm.availableMajors}
            canCreateUser={vm.canCreateUser}
            currentFaculty={vm.currentFaculty}
            currentMajor={vm.currentMajor}
            facultySelectTitle={vm.facultySelectTitle}
            isAllScopeUser={vm.isAllScopeUser}
            isFacultyNotApplicable={vm.isFacultyNotApplicable}
            isFacultySelectDisabled={vm.isFacultySelectDisabled}
            isFilterActive={vm.isFilterActive}
            isMajorNotApplicable={vm.isMajorNotApplicable}
            isMajorSelectDisabled={vm.isMajorSelectDisabled}
            majorLockFallbackLabel={vm.majorLockFallbackLabel}
            majorSelectTitle={vm.majorSelectTitle}
            onOpenCreate={() => vm.setIsCreateOpen(true)}
            onResetFilters={vm.handleResetFilters}
            onSearchChange={vm.handleSearchChange}
            onSelectFaculty={vm.handleSelectFaculty}
            onSelectMajor={vm.handleSelectMajor}
            onSelectRole={vm.handleSelectRole}
            onSelectStatus={vm.handleSelectStatus}
            roleLabelMap={vm.roleLabelMap}
            search={vm.search}
            selectedRole={vm.selectedRole}
            selectedStatus={vm.selectedStatus}
          />
        </div>

        {vm.error && (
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
              onClick={() => void vm.usersQuery.refetch()}
            >
              Thử lại
            </Button>
          </DismissibleNotice>
        )}

        <UsersTable vm={vm} />
      </div>

      {showPagination && vm.pagination && (
        <PinnedPaginationFooter
          page={vm.page}
          totalPages={Math.max(1, vm.pagination.totalPages)}
          totalItems={vm.pagination.total}
          hasPreviousPage={vm.pagination.hasPreviousPage}
          hasNextPage={vm.pagination.hasNextPage}
          onPageChange={vm.setPage}
          pageSize={vm.limit}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={vm.handlePageSizeChange}
          disabled={vm.isFetching}
          itemLabel="tài khoản"
        />
      )}

      <CreateUserDialog isOpen={vm.isCreateOpen} onClose={() => vm.setIsCreateOpen(false)} />

      <EditUserDialog
        key={vm.editingUser?.id ?? 'empty'}
        isOpen={Boolean(vm.editingUser)}
        onClose={() => vm.setEditingUser(null)}
        user={vm.editingUser}
        onViewPermissions={
          vm.canReadRole
            ? (targetUser) => {
                vm.setViewingEffectiveUser(targetUser);
              }
            : undefined
        }
      />

      <EffectivePermissionsDialog
        isOpen={Boolean(vm.viewingEffectiveUser)}
        onClose={() => vm.setViewingEffectiveUser(null)}
        user={vm.viewingEffectiveUser}
      />

      {vm.permissionOverridesUser ? (
        <UserPermissionOverridesDialog
          key={vm.permissionOverridesUser.id}
          user={vm.permissionOverridesUser}
          onClose={() => vm.setPermissionOverridesUser(null)}
        />
      ) : null}

      <ConfirmationModal
        isOpen={Boolean(vm.statusConfirmTarget)}
        onClose={() => {
          if (!vm.statusMutation.isPending) {
            vm.setStatusConfirmTarget(null);
          }
        }}
        onConfirm={() => {
          if (!vm.statusConfirmTarget) {
            return;
          }
          vm.statusMutation.mutate({
            nextStatus: vm.statusConfirmTarget.nextStatus,
            userId: vm.statusConfirmTarget.user.id,
          });
        }}
        isLoading={vm.statusMutation.isPending}
        variant={isLockConfirm ? 'danger' : 'success'}
        title={isLockConfirm ? 'Khóa tài khoản người dùng' : 'Mở khóa tài khoản người dùng'}
        description={statusConfirmDescription}
        note={
          isLockConfirm
            ? 'Tài khoản sẽ bị thu hồi toàn bộ phiên đăng nhập và không thể truy cập hệ thống cho đến khi được mở khóa lại.'
            : 'Người dùng sẽ có thể đăng nhập lại vào hệ thống và email thông báo sẽ được gửi cho người dùng.'
        }
        confirmText={isLockConfirm ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
        cancelText="Hủy"
      />

      <ConfirmationModal
        isOpen={Boolean(vm.resetPasswordTarget)}
        onClose={() => {
          if (!vm.resetPasswordMutation.isPending) {
            vm.setResetPasswordTarget(null);
          }
        }}
        onConfirm={() => {
          if (!vm.resetPasswordTarget) {
            return;
          }
          vm.resetPasswordMutation.mutate(vm.resetPasswordTarget.id);
        }}
        isLoading={vm.resetPasswordMutation.isPending}
        variant="warning"
        title="Xác nhận cấp lại mật khẩu"
        description={
          vm.resetPasswordTarget
            ? `Bạn muốn cấp lại mật khẩu cho tài khoản "${vm.resetPasswordTarget.name}" (${vm.resetPasswordTarget.institutionalCode})?`
            : undefined
        }
        note="Hệ thống sẽ tạo mật khẩu ngẫu nhiên mới, thu hồi phiên đăng nhập hiện tại và gửi mật khẩu về email trường của người dùng."
        confirmText="Xác nhận"
        cancelText="Hủy"
      />
    </main>
  );
}
