'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  type DrivePillTab,
  DrivePillTabs,
  DriveResetFilterButton,
} from '@/components/ui/drive-toolbar';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';

import { deleteRole, updateRolePermissions } from '../api/roles.api';
import {
  permissionsCatalogQueryOptions,
  roleDetailQueryOptions,
  rolesQueryKeys,
  rolesQueryOptions,
} from '../hooks/roles.queries';
import { usePermissionMatrixResources } from '../hooks/use-permission-matrix-resources';
import { usePermissionMatrixState } from '../hooks/use-permission-matrix-state';
import type { RoleItem, RolePermissionAssignment } from '../types/roles.types';
import { CloneRoleDialog } from './clone-role-dialog';
import { CreateRoleDialog } from './create-role-dialog';
import { EditRoleDialog } from './edit-role-dialog';
import { PermissionMatrixHeader } from './permission-matrix-header';
import { PermissionMatrixSaveBar } from './permission-matrix-save-bar';
import { PermissionMatrixTable } from './permission-matrix-table';
import { RoleMembersDialog } from './role-members-dialog';
import { RoleSidebarList } from './role-sidebar-list';

type RoleScopeFilter = 'ALL_ROLES' | 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN';

function normalizeRoleScope(scopeType?: string): Exclude<RoleScopeFilter, 'ALL_ROLES'> {
  if (scopeType === 'FACULTY') {
    return 'FACULTY';
  }
  if (scopeType === 'MAJOR' || scopeType === 'PROGRAM') {
    return 'MAJOR';
  }
  if (scopeType === 'OWN') {
    return 'OWN';
  }
  return 'ALL';
}

export function PermissionMatrixView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const { user, isSystemAdmin, canRead, canCreate, canUpdate, canDelete } = useRbac();
  const canReadMatrix = canRead('ROLE');
  const canCreateRole = canCreate('ROLE');
  const canUpdateMatrix = canUpdate('ROLE');
  const canDeleteRole = canDelete('ROLE');

  const { data: rawRoles = [], isLoading: isLoadingRoles } = useQuery({
    ...rolesQueryOptions(),
    enabled: canReadMatrix,
    refetchOnMount: 'always',
  });

  // Hide SYSTEM_ADMINISTRATOR and STUDENT completely from the UI
  const roles = useMemo(
    () => rawRoles.filter((r) => r.code !== 'SYSTEM_ADMINISTRATOR' && r.code !== 'STUDENT'),
    [rawRoles],
  );

  const [scopeFilter, setScopeFilter] = useState<RoleScopeFilter>('ALL_ROLES');

  const scopeTabs = useMemo<Array<DrivePillTab<RoleScopeFilter>>>(() => {
    const present = new Set(roles.map((r) => normalizeRoleScope(r.scopeType)));
    const tabs: Array<DrivePillTab<RoleScopeFilter>> = [{ key: 'ALL_ROLES', label: 'Tất cả' }];
    if (present.has('ALL')) {
      tabs.push({ key: 'ALL', label: 'Toàn trường' });
    }
    if (present.has('FACULTY')) {
      tabs.push({ key: 'FACULTY', label: 'Theo Khoa' });
    }
    if (present.has('MAJOR')) {
      tabs.push({ key: 'MAJOR', label: 'Theo Ngành' });
    }
    if (present.has('OWN')) {
      tabs.push({ key: 'OWN', label: 'Cá nhân' });
    }
    return tabs;
  }, [roles]);

  const filteredRoles = useMemo(() => {
    if (scopeFilter === 'ALL_ROLES') {
      return roles;
    }
    return roles.filter((r) => normalizeRoleScope(r.scopeType) === scopeFilter);
  }, [roles, scopeFilter]);

  // Dynamic permissions catalog loaded from DB
  const { data: catalog = [], isLoading: isLoadingCatalog } = useQuery({
    ...permissionsCatalogQueryOptions(),
    enabled: canReadMatrix,
  });

  const { dynamicResources, matrixGroups } = usePermissionMatrixResources(catalog);

  const [selectedRoleCode, setSelectedRoleCode] = useState<string>(
    searchParams.get('role') &&
      searchParams.get('role') !== 'SYSTEM_ADMINISTRATOR' &&
      searchParams.get('role') !== 'STUDENT'
      ? (searchParams.get('role') as string)
      : '',
  );

  const [resourceSearch, setResourceSearch] = useState('');

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [cloningRole, setCloningRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);
  const [membersRole, setMembersRole] = useState<RoleItem | null>(null);

  useEffect(() => {
    if (filteredRoles.length > 0) {
      if (
        !selectedRoleCode ||
        selectedRoleCode === 'SYSTEM_ADMINISTRATOR' ||
        selectedRoleCode === 'STUDENT' ||
        !filteredRoles.some((r) => r.code === selectedRoleCode)
      ) {
        setSelectedRoleCode(filteredRoles[0].code);
      }
    }
  }, [filteredRoles, selectedRoleCode]);

  const { data: roleDetail, isLoading: isLoadingRoleDetail } = useQuery({
    ...roleDetailQueryOptions(selectedRoleCode),
    enabled: Boolean(selectedRoleCode) && canReadMatrix,
  });

  const isProtectedRole =
    selectedRoleCode === 'SYSTEM_ADMINISTRATOR' || selectedRoleCode === 'STUDENT';
  const isOwnRole = Boolean(
    user?.roleCodes?.some((rc) => rc.toUpperCase() === selectedRoleCode.toUpperCase()),
  );
  const canEditCurrentRole = !isProtectedRole && (isSystemAdmin || (canUpdateMatrix && !isOwnRole));

  const {
    matrixState,
    isDirty,
    warnings,
    handleToggleAction,
    handleRowSelectAll,
    handleRowSelectCrud,
    handleRowDeselectAll,
    handleApplyPreset,
    handleReset,
    getAssignments,
  } = usePermissionMatrixState({
    selectedRoleCode,
    roleDetail,
    dynamicResources,
  });

  const updateMutation = useMutation({
    mutationFn: (assignments: RolePermissionAssignment[]) =>
      updateRolePermissions(selectedRoleCode, assignments),
    onSuccess: (updatedRole) => {
      notification.success(`Đã lưu ma trận phân quyền cho "${updatedRole.name}"`);
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: rolesQueryKeys.detail(selectedRoleCode),
      });
      void getCurrentUser(true);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể lưu ma trận phân quyền.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (code: string) => deleteRole(code),
    onSuccess: (res) => {
      notification.success(res.message || 'Xóa vai trò thành công');
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      setDeletingRole(null);
      if (roles.length > 0) {
        setSelectedRoleCode(roles[0].code);
      }
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể xóa vai trò.' });
    },
  });

  const handleSave = () => {
    updateMutation.mutate(getAssignments());
  };

  if (!canReadMatrix) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-32 transition-[padding-left] duration-200 sm:pt-20 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Cấu hình vai trò</h1>

        {/* Top Scope Filter Chips & Create Action chuẩn Google Drive */}
        <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-initial sm:flex-wrap">
            <DrivePillTabs
              ariaLabel="Phạm vi vai trò"
              items={scopeTabs}
              value={scopeFilter}
              onChange={setScopeFilter}
            />
            {scopeFilter !== 'ALL_ROLES' && (
              <DriveResetFilterButton
                onClick={() => setScopeFilter('ALL_ROLES')}
                className="hidden sm:inline-flex"
              />
            )}
          </div>

          {canCreateRole && (
            <Button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              title="Tạo vai trò mới"
              aria-label="Tạo vai trò mới"
              className="shrink-0 px-3 shadow-2xs sm:px-4"
            >
              <Plus className="size-4" />
              <span className="sm:hidden">Tạo</span>
              <span className="hidden sm:inline">Tạo vai trò mới</span>
            </Button>
          )}
        </div>

        {/* Master-Detail 2-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Role Selector & Master List */}
          <div className="lg:col-span-4">
            <RoleSidebarList
              roles={filteredRoles}
              selectedRoleCode={selectedRoleCode}
              onSelectRole={setSelectedRoleCode}
              isLoading={isLoadingRoles}
            />
          </div>

          {/* Right Column: Permission Matrix Details */}
          <div className="space-y-4 lg:col-span-8">
            {/* Role Header Banner */}
            <PermissionMatrixHeader
              roleDetail={roleDetail}
              isOwnRole={isOwnRole}
              isSystemAdmin={isSystemAdmin}
              canEditCurrentRole={canEditCurrentRole}
              canCreateRole={canCreateRole}
              canDeleteRole={canDeleteRole}
              onOpenMembers={() => roleDetail && setMembersRole(roleDetail)}
              onEditRole={() => roleDetail && setEditingRole(roleDetail)}
              onCloneRole={() => roleDetail && setCloningRole(roleDetail)}
              onDeleteRole={() => roleDetail && setDeletingRole(roleDetail)}
              onApplyPreset={handleApplyPreset}
              resourceSearch={resourceSearch}
              onResourceSearchChange={setResourceSearch}
            />

            {/* Consistency Warnings */}
            {warnings.length > 0 && (
              <div className="bg-warn-soft/60 border-warn/30 space-y-1.5 rounded-xl border p-3.5">
                <div className="text-warn flex items-center gap-2 text-xs font-semibold">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>Cảnh báo tính nhất quán ({warnings.length}):</span>
                </div>
                <ul className="text-warn-on list-disc space-y-1 pl-5 text-xs">
                  {warnings.map((w, idx) => (
                    <li key={idx}>{w.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Matrix Table */}
            <PermissionMatrixTable
              matrixGroups={matrixGroups}
              matrixState={matrixState}
              canEditCurrentRole={canEditCurrentRole}
              isLoading={isLoadingRoleDetail || isLoadingCatalog}
              resourceSearch={resourceSearch}
              onToggleAction={handleToggleAction}
              onRowSelectAll={handleRowSelectAll}
              onRowSelectCrud={handleRowSelectCrud}
              onRowDeselectAll={handleRowDeselectAll}
            />
          </div>
        </div>
      </div>

      {/* Sticky Bottom Save Bar */}
      <PermissionMatrixSaveBar
        isDirty={isDirty}
        dirtyCount={matrixState.size}
        roleName={roleDetail?.name}
        isPending={updateMutation.isPending}
        canEditCurrentRole={canEditCurrentRole}
        onReset={handleReset}
        onSave={handleSave}
      />

      {/* Modals & Dialogs */}
      <CreateRoleDialog isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      <EditRoleDialog
        isOpen={Boolean(editingRole)}
        onClose={() => setEditingRole(null)}
        role={editingRole}
      />
      <CloneRoleDialog
        isOpen={Boolean(cloningRole)}
        onClose={() => setCloningRole(null)}
        role={cloningRole}
      />
      <RoleMembersDialog
        isOpen={Boolean(membersRole)}
        onClose={() => setMembersRole(null)}
        role={membersRole}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        onConfirm={() => {
          if (deletingRole) {
            deleteMutation.mutate(deletingRole.code);
          }
        }}
        variant="danger"
        title="Xóa vai trò"
        description={
          deletingRole ? (
            <span>
              Bạn có chắc chắn muốn xóa vai trò{' '}
              <strong className="text-fg">{deletingRole.name}</strong> ({deletingRole.code})? Hành
              động này không thể hoàn tác.
            </span>
          ) : null
        }
        confirmText={deleteMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
        isLoading={deleteMutation.isPending}
      />
    </main>
  );
}
