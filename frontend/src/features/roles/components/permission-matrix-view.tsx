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
import {
  type PendingRolePermissionSave,
  usePermissionMatrixState,
} from '../hooks/use-permission-matrix-state';
import type { RoleDetail, RoleItem } from '../types/roles.types';
import { CloneRoleDialog } from './clone-role-dialog';
import { CreateRoleDialog } from './create-role-dialog';
import { EditRoleDialog } from './edit-role-dialog';
import { MobileRoleSwitcher } from './mobile-role-switcher';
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
    clearDrafts,
    dirtyRoleCodes,
    dirtyRoles,
    getPendingSaves,
    handleApplyPreset,
    handleReset,
    handleRowDeselectAll,
    handleRowSelectAll,
    handleRowSelectCrud,
    handleToggleAction,
    isActiveDetailReady,
    isDirty,
    matrixState,
    warnings,
  } = usePermissionMatrixState({
    selectedRoleCode,
    roleDetail,
    roles,
    dynamicResources,
  });

  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const updateMutation = useMutation({
    mutationFn: async (pendingSaves: PendingRolePermissionSave[]) => {
      const settled = await Promise.allSettled(
        pendingSaves.map(async (item) => ({
          item,
          updated: await updateRolePermissions(item.roleCode, item.assignments),
        })),
      );

      const saved: RoleDetail[] = [];
      const failed: Array<{ error: unknown; roleName: string }> = [];

      for (let i = 0; i < settled.length; i += 1) {
        const result = settled[i];
        if (result.status === 'fulfilled') {
          saved.push(result.value.updated);
        } else {
          failed.push({
            error: result.reason,
            roleName: pendingSaves[i].roleName,
          });
        }
      }

      return { failed, saved };
    },
    onSuccess: ({ failed, saved }) => {
      if (saved.length > 0) {
        const savedCodes = saved.map((role) => role.code);
        clearDrafts(savedCodes);
        for (const updatedRole of saved) {
          queryClient.setQueryData(rolesQueryKeys.detail(updatedRole.code), updatedRole);
          void queryClient.invalidateQueries({
            queryKey: rolesQueryKeys.detail(updatedRole.code),
          });
        }
        void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
        void getCurrentUser(true);
      }

      if (failed.length === 0 && saved.length > 0) {
        if (saved.length === 1) {
          notification.success(`Đã lưu ma trận phân quyền cho "${saved[0].name}"`);
        } else {
          notification.success(
            `Đã lưu phân quyền cho ${saved.length} vai trò (${saved.map((r) => r.name).join(', ')})`,
          );
        }
        return;
      }

      if (saved.length > 0 && failed.length > 0) {
        notification.warning(
          `Đã lưu ${saved.length} vai trò, nhưng không thể lưu: ${failed.map((f) => f.roleName).join(', ')}.`,
        );
        return;
      }

      if (failed.length > 0) {
        notifyApiError(failed[0].error, { fallback: 'Không thể lưu ma trận phân quyền.' });
      }
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể lưu ma trận phân quyền.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (code: string) => deleteRole(code),
    onSuccess: (res, deletedCode) => {
      clearDrafts([deletedCode]);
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
    const pendingSaves = getPendingSaves();
    if (pendingSaves.length === 0) {
      return;
    }
    updateMutation.mutate(pendingSaves);
  };

  if (!canReadMatrix) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pt-16 pb-40 transition-[padding-left] duration-200 sm:pb-32 lg:pt-20 lg:pb-16 lg:pl-(--sidebar-width)">
      <div
        className={`mx-auto max-w-[1440px] space-y-3 px-4 sm:px-6 lg:space-y-4 lg:px-8 ${
          isDirty && (isSystemAdmin || canUpdateMatrix) ? 'lg:pb-24' : ''
        }`}
      >
        <h1 className="sr-only">Cấu hình vai trò</h1>

        {/* Mobile Sticky Role Switcher & Bottom Sheet Picker */}
        <MobileRoleSwitcher
          canCreateRole={canCreateRole}
          canDeleteRole={canDeleteRole}
          canEditCurrentRole={canEditCurrentRole}
          dirtyRoleCodes={dirtyRoleCodes}
          isLoading={isLoadingRoles}
          isOwnRole={isOwnRole}
          onCloneRole={() => roleDetail && setCloningRole(roleDetail)}
          onCreateRole={() => setIsCreateOpen(true)}
          onDeleteRole={() => roleDetail && setDeletingRole(roleDetail)}
          onEditRole={() => roleDetail && setEditingRole(roleDetail)}
          onOpenMembers={() => roleDetail && setMembersRole(roleDetail)}
          onScopeFilterChange={setScopeFilter}
          onSelectRole={setSelectedRoleCode}
          roleDetail={roleDetail}
          roles={filteredRoles}
          scopeFilter={scopeFilter}
          scopeTabs={scopeTabs}
          selectedRoleCode={selectedRoleCode}
        />

        {/* Desktop Top Scope Filter Chips & Create Action chuẩn Google Drive */}
        <div className="hidden items-center justify-between gap-2.5 lg:flex">
          <div className="flex min-w-0 items-center gap-1.5">
            <DrivePillTabs
              ariaLabel="Phạm vi vai trò"
              items={scopeTabs}
              value={scopeFilter}
              onChange={setScopeFilter}
            />
            {scopeFilter !== 'ALL_ROLES' && (
              <DriveResetFilterButton
                onClick={() => setScopeFilter('ALL_ROLES')}
                className="inline-flex"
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
              className="shrink-0 px-4 shadow-2xs"
            >
              <Plus className="size-4" />
              <span>Tạo vai trò mới</span>
            </Button>
          )}
        </div>

        {/* Master-Detail 2-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
          {/* Desktop Left Column: Sticky Role Selector & Master List */}
          <div className="hidden lg:sticky lg:top-5 lg:col-span-4 lg:block">
            <RoleSidebarList
              dirtyRoleCodes={dirtyRoleCodes}
              roles={filteredRoles}
              selectedRoleCode={selectedRoleCode}
              onSelectRole={setSelectedRoleCode}
              isLoading={isLoadingRoles}
            />
          </div>

          {/* Right Column: Permission Matrix Details */}
          <div className="space-y-3 lg:col-span-8 lg:space-y-4">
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
              isLoading={isLoadingRoleDetail || !isActiveDetailReady || isLoadingCatalog}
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
        canSaveChanges={isSystemAdmin || canUpdateMatrix}
        dirtyRoles={dirtyRoles}
        isDirty={isDirty}
        isPending={updateMutation.isPending}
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
