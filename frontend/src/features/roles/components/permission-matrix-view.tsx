'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit2,
  Eye,
  FileEdit,
  FolderLock,
  GraduationCap,
  Lock,
  MoreVertical,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useDebounce } from '@/hooks/use-debounce';
import { notification, notifyApiError } from '@/lib/notification';

import { deleteRole, updateRolePermissions } from '../api/roles.api';
import {
  permissionsCatalogQueryOptions,
  roleDetailQueryOptions,
  rolesQueryKeys,
  rolesQueryOptions,
} from '../hooks/roles.queries';
import type {
  RbacAction,
  RbacResource,
  RbacScope,
  RoleItem,
  RolePermissionAssignment,
} from '../types/roles.types';
import { CloneRoleDialog } from './clone-role-dialog';
import { CreateRoleDialog } from './create-role-dialog';
import { EditRoleDialog } from './edit-role-dialog';

const RESOURCE_INFO: Record<string, { label: string; description: string }> = {
  PROGRAM: {
    label: 'Chương trình đào tạo',
    description: 'Chương trình KSTN, khung chương trình và các học phần',
  },
  PROGRAM_CYCLE: {
    label: 'Đợt xét tuyển',
    description: 'Thiết lập đợt xét tuyển, chỉ tiêu, biểu mẫu và phê duyệt hồ sơ',
  },
  CRITERIA: {
    label: 'Tiêu chí đánh giá',
    description: 'Bộ tiêu chí, quy tắc tính điểm và phiên bản tiêu chí',
  },
  COORDINATOR: {
    label: 'Quản lý Người phụ trách',
    description: 'Phân công và quản lý giảng viên phụ trách chương trình KSTN',
  },
  SYSTEM_CONFIG: {
    label: 'Cấu hình hệ thống & SEO',
    description: 'Cấu hình thông tin hệ thống, giao diện, SEO metadata và trang hướng dẫn',
  },
  USER: {
    label: 'Quản lý tài khoản',
    description: 'Thông tin tài khoản, phân quyền phụ trách và trạng thái',
  },
  ROLE: {
    label: 'Vai trò & Phân quyền',
    description: 'Cấu hình vai trò và ma trận quyền hạn hệ thống',
  },
};

const RESOURCE_MENU_ORDER: Record<string, number> = {
  PROGRAM: 1,
  PROGRAM_CYCLE: 2,
  CRITERIA: 3,
  COORDINATOR: 4,
  SYSTEM_CONFIG: 5,
  USER: 6,
  ROLE: 7,
};

const SCOPE_LABELS: Record<RbacScope, { label: string; desc: string }> = {
  ALL: { label: 'Toàn trường', desc: 'Áp dụng trên toàn bộ dữ liệu hệ thống' },
  FACULTY: { label: 'Theo Khoa', desc: 'Chỉ áp dụng trong Khoa của người dùng' },
  MAJOR: { label: 'Theo Ngành', desc: 'Chỉ áp dụng trong Ngành của người dùng' },
  OWN: { label: 'Cá nhân', desc: 'Chỉ áp dụng trên bản ghi do chính người dùng tạo' },
};

function getRoleScopeBadge(scopeType?: string) {
  if (!scopeType) {
    return null;
  }
  if (scopeType === 'ALL') {
    return {
      label: 'Toàn trường',
      className: 'bg-purple-100 text-purple-800 border-purple-300 font-medium',
    };
  }
  if (scopeType === 'FACULTY') {
    return {
      label: 'Theo Khoa',
      className: 'bg-blue-100 text-blue-800 border-blue-300 font-medium',
    };
  }
  if (scopeType === 'MAJOR' || scopeType === 'PROGRAM') {
    return {
      label: 'Theo Ngành',
      className: 'bg-emerald-100 text-emerald-800 border-emerald-300 font-medium',
    };
  }
  return { label: 'Cá nhân', className: 'bg-rose-100 text-rose-800 border-rose-300 font-medium' };
}

interface MatrixCellProps {
  hasAction: boolean;
  checked: boolean;
  editable: boolean;
  onToggle: () => void;
  ariaLabel: string;
}

function MatrixCell({ hasAction, checked, editable, onToggle, ariaLabel }: MatrixCellProps) {
  if (!hasAction) {
    return <span className="text-xs font-semibold text-slate-300 select-none">—</span>;
  }

  if (!editable) {
    if (checked) {
      return (
        <span
          title="Có quyền (Chỉ xem)"
          aria-label={`${ariaLabel}: Có quyền`}
          className="inline-flex size-5 items-center justify-center rounded-md bg-blue-600 text-white shadow-xs"
        >
          <Check className="size-3.5 stroke-[3]" />
        </span>
      );
    }
    return (
      <span
        title="Không có quyền (Chỉ xem)"
        aria-label={`${ariaLabel}: Không có quyền`}
        className="inline-flex size-5 items-center justify-center rounded-md border border-slate-200 bg-slate-100/60"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={ariaLabel}
      title={
        checked ? `${ariaLabel}: Đang chọn (nhấp để bỏ)` : `${ariaLabel}: Chưa chọn (nhấp để chọn)`
      }
      className={`inline-flex size-5 cursor-pointer items-center justify-center rounded-md transition-all focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 focus:outline-hidden ${
        checked
          ? 'bg-blue-600 text-white shadow-xs hover:bg-blue-700 active:scale-95'
          : 'border-2 border-slate-300 bg-white hover:border-blue-500 hover:bg-blue-50/40 active:scale-95'
      }`}
    >
      {checked && <Check className="size-3.5 stroke-[3]" />}
    </button>
  );
}

type RoleTab = 'ALL' | 'SYSTEM' | 'CUSTOM';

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

  // Dynamic permissions catalog loaded from DB
  const { data: catalog = [], isLoading: isLoadingCatalog } = useQuery({
    ...permissionsCatalogQueryOptions(),
    enabled: canReadMatrix,
  });

  const dynamicResources = useMemo(() => {
    const map = new Map<string, { label: string; description: string; actions: RbacAction[] }>();
    for (const p of catalog) {
      if (p.resource === 'ACHIEVEMENT') {
        continue;
      }
      if (!map.has(p.resource)) {
        const info = RESOURCE_INFO[p.resource] || {
          label: p.resource,
          description: p.description || '',
        };
        map.set(p.resource, {
          label: info.label,
          description: info.description,
          actions: [],
        });
      }
      const entry = map.get(p.resource)!;
      if (!entry.actions.includes(p.action)) {
        entry.actions.push(p.action);
      }
    }

    // Always ensure SYSTEM_CONFIG is available in matrix
    if (!map.has('SYSTEM_CONFIG')) {
      map.set('SYSTEM_CONFIG', {
        label: RESOURCE_INFO.SYSTEM_CONFIG.label,
        description: RESOURCE_INFO.SYSTEM_CONFIG.description,
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
      });
    }

    // Fallback if catalog is still loading
    if (map.size === 0) {
      for (const [key, val] of Object.entries(RESOURCE_INFO)) {
        map.set(key, {
          label: val.label,
          description: val.description,
          actions:
            key === 'PROGRAM_CYCLE' || key === 'PROGRAM'
              ? ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE']
              : ['READ', 'CREATE', 'UPDATE', 'DELETE'],
        });
      }
    }

    return Array.from(map.entries())
      .map(([res, data]) => ({
        resource: res as RbacResource,
        ...data,
      }))
      .sort((a, b) => {
        const orderA = RESOURCE_MENU_ORDER[a.resource] ?? 99;
        const orderB = RESOURCE_MENU_ORDER[b.resource] ?? 99;
        return orderA - orderB;
      });
  }, [catalog]);

  const [selectedRoleCode, setSelectedRoleCode] = useState<string>(
    searchParams.get('role') &&
      searchParams.get('role') !== 'SYSTEM_ADMINISTRATOR' &&
      searchParams.get('role') !== 'STUDENT'
      ? (searchParams.get('role') as string)
      : '',
  );

  // Protected roles cannot be modified or deleted
  const isProtectedRole =
    selectedRoleCode === 'SYSTEM_ADMINISTRATOR' || selectedRoleCode === 'STUDENT';
  const isOwnRole = Boolean(
    user?.roleCodes?.some((rc) => rc.toUpperCase() === selectedRoleCode.toUpperCase()),
  );
  const canEditCurrentRole = !isProtectedRole && (isSystemAdmin || (canUpdateMatrix && !isOwnRole));
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [cloningRole, setCloningRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Filtered roles based on debounced search
  const filteredRoles = useMemo(() => {
    let list = roles;
    if (debouncedSearch.trim()) {
      const term = debouncedSearch.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(term) ||
          r.code.toLowerCase().includes(term) ||
          r.description?.toLowerCase().includes(term),
      );
    }
    return list;
  }, [roles, debouncedSearch]);

  // Group resources into Chương trình & Đào tạo, Cấu hình hệ thống vs Quản trị hệ thống (matching sidebar menu)
  const categorizedResources = useMemo(() => {
    const PROGRAM_RESOURCES = new Set(['PROGRAM', 'PROGRAM_CYCLE', 'CRITERIA', 'COORDINATOR']);
    const CONFIG_RESOURCES = new Set(['SYSTEM_CONFIG']);
    const programList: typeof dynamicResources = [];
    const configList: typeof dynamicResources = [];
    const managementList: typeof dynamicResources = [];

    for (const item of dynamicResources) {
      if (PROGRAM_RESOURCES.has(item.resource)) {
        programList.push(item);
      } else if (CONFIG_RESOURCES.has(item.resource)) {
        configList.push(item);
      } else {
        managementList.push(item);
      }
    }

    return {
      programResources: programList,
      configResources: configList,
      managementResources: managementList,
    };
  }, [dynamicResources]);

  useEffect(() => {
    if (roles.length > 0) {
      if (
        !selectedRoleCode ||
        selectedRoleCode === 'SYSTEM_ADMINISTRATOR' ||
        selectedRoleCode === 'STUDENT' ||
        !roles.some((r) => r.code === selectedRoleCode)
      ) {
        setSelectedRoleCode(roles[0].code);
      }
    }
  }, [roles, selectedRoleCode]);

  const { data: roleDetail, isLoading: isLoadingRoleDetail } = useQuery({
    ...roleDetailQueryOptions(selectedRoleCode),
    enabled: Boolean(selectedRoleCode) && canReadMatrix,
  });

  // Local state for permissions matrix: Map<permissionCode, scope>
  const [matrixState, setMatrixState] = useState<Map<string, RbacScope>>(new Map());

  // Initialize matrix state from server roleDetail
  useEffect(() => {
    if (roleDetail) {
      const nextMap = new Map<string, RbacScope>();
      for (const p of roleDetail.permissions) {
        nextMap.set(p.permissionCode, p.scope);
      }
      setMatrixState(nextMap);
    }
  }, [roleDetail]);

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

  const handleToggleAction = (resource: RbacResource, action: RbacAction) => {
    const code = `${resource}_${action}`;
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.set(code, roleScope);
      }
      return next;
    });
  };

  const handleRowSelectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.set(`${resource}_${act}`, roleScope);
      }
      return next;
    });
  };

  const handleRowSelectCrud = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const crudActions: readonly string[] = ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const availableCrud = actions.filter((a) => crudActions.includes(a));
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
      for (const act of availableCrud) {
        next.set(`${resource}_${act}`, roleScope);
      }
      return next;
    });
  };

  const handleRowDeselectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
      return next;
    });
  };

  const handleApplyPreset = (preset: 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS' | 'CLEAR') => {
    if (preset === 'CLEAR') {
      setMatrixState(new Map());
      return;
    }

    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    const next = new Map<string, RbacScope>();
    for (const resMeta of dynamicResources) {
      const { resource: resKey, actions } = resMeta;
      let actionsToAdd: RbacAction[] = [];

      if (preset === 'VIEWER') {
        actionsToAdd = actions.filter((a) => a === 'READ');
      } else if (preset === 'EDITOR') {
        actionsToAdd = actions.filter((a) => ['READ', 'CREATE', 'UPDATE'].includes(a));
      } else if (preset === 'MANAGER') {
        actionsToAdd = actions.filter((a) => ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(a));
      } else if (preset === 'FULL_ACCESS') {
        actionsToAdd = actions;
      }

      for (const act of actionsToAdd) {
        next.set(`${resKey}_${act}`, roleScope);
      }
    }
    setMatrixState(next);
  };

  // Detect if there are unsaved modifications compared to roleDetail
  const isDirty = useMemo(() => {
    if (!roleDetail) {
      return false;
    }
    if (matrixState.size !== roleDetail.permissions.length) {
      return true;
    }

    for (const p of roleDetail.permissions) {
      if (!matrixState.has(p.permissionCode)) {
        return true;
      }
    }

    return false;
  }, [roleDetail, matrixState]);

  // Detect Warnings: has mutation permissions but missing READ
  const warnings = useMemo(() => {
    const list: Array<{ resource: RbacResource; message: string }> = [];
    for (const resMeta of dynamicResources) {
      const { resource: resKey, label, actions } = resMeta;
      const hasRead = matrixState.has(`${resKey}_READ`);
      const hasMutations = actions.some((a) => a !== 'READ' && matrixState.has(`${resKey}_${a}`));
      if (hasMutations && !hasRead) {
        list.push({
          resource: resKey,
          message: `Tài nguyên "${label}" có quyền thao tác nhưng chưa có quyền Xem (READ). Người dùng có thể không nhìn thấy menu để thực hiện hành động.`,
        });
      }
    }
    return list;
  }, [matrixState, dynamicResources]);

  const handleSave = () => {
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    const assignments: RolePermissionAssignment[] = Array.from(matrixState.keys())
      .filter((code) => !code.startsWith('ACHIEVEMENT_'))
      .map((code) => ({
        permissionCode: code,
        scope: roleScope,
        scopes: [roleScope],
      }));
    updateMutation.mutate(assignments);
  };

  const handleReset = () => {
    if (roleDetail) {
      const nextMap = new Map<string, RbacScope>();
      for (const p of roleDetail.permissions) {
        nextMap.set(p.permissionCode, p.scope);
      }
      setMatrixState(nextMap);
      notification.info('Đã hoàn tác các thay đổi chưa lưu');
    }
  };

  if (!canReadMatrix) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-32 transition-[padding-left] duration-200 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-5">
          {/* Page Header */}
          <PageHeader
            icon={Lock}
            title="Phân quyền vai trò"
            subtitle="Thiết lập quyền hạn chi tiết cho từng vai trò trên các tài nguyên hệ thống"
            actions={
              canCreateRole ? (
                <Button
                  onClick={() => setIsCreateOpen(true)}
                  title="Tạo vai trò mới"
                  aria-label="Tạo vai trò mới"
                  className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
                >
                  <Plus className="size-3.5" />
                  <span>Tạo vai trò mới</span>
                </Button>
              ) : null
            }
          />

          {/* Search Bar */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="relative w-full">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm vai trò"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-8 pl-9 text-xs transition-all placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Master-Detail Layout (2 Columns) */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {/* Left Column: Role List (4 cols) */}
            <div className="flex flex-col gap-2.5 pr-1 pb-1 max-lg:max-h-[500px] max-lg:overflow-y-auto lg:col-span-4">
              {isLoadingRoles ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <TableSkeleton rows={5} />
                </div>
              ) : filteredRoles.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  Không tìm thấy vai trò phù hợp
                </div>
              ) : (
                filteredRoles.map((role) => {
                  const isSelected = role.code === selectedRoleCode;
                  const badge = getRoleScopeBadge(role.scopeType);
                  return (
                    <button
                      key={role.code}
                      type="button"
                      onClick={() => setSelectedRoleCode(role.code)}
                      className={`relative w-full shrink-0 rounded-2xl border p-3.5 text-left transition-all duration-150 ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/60 shadow-xs ring-2 ring-blue-500/20'
                          : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-bold ${
                              isSelected ? 'text-blue-900' : 'text-slate-900'
                            }`}
                          >
                            {role.name}
                          </p>
                        </div>

                        {role.status === 'INACTIVE' && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                            Vô hiệu
                          </span>
                        )}
                      </div>

                      {role.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                          {role.description}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 text-xs">
                        {role.isSystem ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                            <ShieldCheck className="size-3" />
                            Hệ thống
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                            Tùy chỉnh
                          </span>
                        )}

                        {badge && (
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        <span className="text-slate-300">•</span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                          <Users className="size-3 text-slate-400" />
                          {role.userCount} tài khoản
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Column: Permission Matrix for Selected Role (8 cols) */}
            <div className="flex h-full flex-col justify-between gap-4 lg:col-span-8">
              {/* Role Header Banner */}
              {roleDetail && (
                <div className="shrink-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900">{roleDetail.name}</h2>
                          {(() => {
                            const badge = getRoleScopeBadge(roleDetail.scopeType);
                            if (!badge) {
                              return null;
                            }
                            return (
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${badge.className}`}
                              >
                                Phạm vi: {badge.label}
                              </span>
                            );
                          })()}
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {matrixState.size} quyền
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          {roleDetail.description || 'Chưa có mô tả cho vai trò này'}
                        </p>

                        {isOwnRole && !isSystemAdmin && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 shadow-2xs">
                            <ShieldCheck className="size-3.5 shrink-0 text-amber-700" />
                            <span>
                              Vai trò hiện tại của bạn (chỉ xem, không thể tự chỉnh sửa quyền của
                              chính mình)
                            </span>
                          </div>
                        )}

                        {!canEditCurrentRole && !isOwnRole && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-900 shadow-2xs">
                            <Eye className="size-3.5 shrink-0 text-blue-700" />
                            <span>
                              Chế độ chỉ xem (Tài khoản của bạn chỉ có quyền xem thông tin ma trận
                              phân quyền)
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Options menu */}
                      {(canEditCurrentRole ||
                        canCreateRole ||
                        (canDeleteRole && !roleDetail.isSystem && !isOwnRole)) && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setIsMenuOpen((prev) => !prev)}
                            aria-label="Tùy chọn vai trò"
                            className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                          >
                            <MoreVertical className="size-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="animate-in fade-in zoom-in-95 absolute top-full right-0 z-20 mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg duration-150">
                              {canEditCurrentRole && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsMenuOpen(false);
                                    setEditingRole(roleDetail);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Edit2 className="size-3.5" />
                                  <span>Chỉnh sửa thông tin</span>
                                </button>
                              )}
                              {canCreateRole && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsMenuOpen(false);
                                    setCloningRole(roleDetail);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-purple-700 hover:bg-purple-50"
                                >
                                  <Copy className="size-3.5" />
                                  <span>Nhân bản vai trò</span>
                                </button>
                              )}
                              {canDeleteRole && !roleDetail.isSystem && !isOwnRole && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsMenuOpen(false);
                                    setDeletingRole(roleDetail);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="size-3.5" />
                                  <span>Xóa vai trò</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Preset Buttons */}
                    {canEditCurrentRole && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <span className="mr-1 text-xs font-medium text-slate-500">
                          Áp dụng mẫu:
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleApplyPreset('VIEWER')}
                          className="h-7 gap-1.5 rounded-lg border-slate-200 px-2.5 text-xs"
                        >
                          <Eye className="size-3.5" />
                          <span>Chỉ xem</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleApplyPreset('EDITOR')}
                          className="h-7 gap-1.5 rounded-lg border-slate-200 px-2.5 text-xs"
                        >
                          <FileEdit className="size-3.5" />
                          <span>Biên tập</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleApplyPreset('MANAGER')}
                          className="h-7 gap-1.5 rounded-lg border-slate-200 px-2.5 text-xs"
                        >
                          <FolderLock className="size-3.5" />
                          <span>Quản lý</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleApplyPreset('FULL_ACCESS')}
                          className="h-7 gap-1.5 rounded-lg border-blue-200 px-2.5 text-xs text-blue-700 hover:bg-blue-50"
                        >
                          <Sparkles className="size-3.5" />
                          <span>Toàn quyền</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleApplyPreset('CLEAR')}
                          className="h-7 rounded-lg px-2.5 text-xs text-red-600 hover:bg-red-50"
                        >
                          Bỏ chọn
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Warnings */}
              {warnings.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="size-4 shrink-0 text-amber-600" />
                    <span>Cảnh báo tính nhất quán ({warnings.length}):</span>
                  </div>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-amber-700">
                    {warnings.map((w, idx) => (
                      <li key={idx}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Permission Matrix Table */}
              <div className="flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {isLoadingRoleDetail ? (
                  <div className="p-6">
                    <TableSkeleton rows={8} />
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col overflow-x-auto">
                    <table className="h-full w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/90 font-semibold tracking-wider text-slate-700 uppercase">
                          <th className="py-3.5 pr-2 pl-4">Tài nguyên</th>
                          <th className="w-10 px-1 py-3.5 text-center">Xem</th>
                          <th className="w-10 px-1 py-3.5 text-center">Tạo</th>
                          <th className="w-10 px-1 py-3.5 text-center">Sửa</th>
                          <th className="w-10 px-1 py-3 text-center">Xóa</th>
                          <th className="w-10 px-1 py-3 text-center">Duyệt</th>
                          {canEditCurrentRole && (
                            <th className="w-28 py-3 pr-4 pl-1 text-center">Thao tác</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {/* Nhóm 1: Chương trình & Đào tạo */}
                        {categorizedResources.programResources.length > 0 && (
                          <>
                            <tr className="bg-surface-2 text-accent border-y border-slate-200 text-[11px] font-bold tracking-wider uppercase">
                              <td colSpan={canEditCurrentRole ? 7 : 6} className="py-2.5 pr-2 pl-4">
                                <div className="flex items-center gap-2">
                                  <GraduationCap className="text-accent size-4" />
                                  <span>Chương trình & Đào tạo</span>
                                </div>
                              </td>
                            </tr>
                            {categorizedResources.programResources.map((meta) => {
                              const resource = meta.resource;

                              const hasRead = meta.actions.includes('READ');
                              const isReadChecked = matrixState.has(`${resource}_READ`);

                              const hasCreate = meta.actions.includes('CREATE');
                              const isCreateChecked = matrixState.has(`${resource}_CREATE`);

                              const hasUpdate = meta.actions.includes('UPDATE');
                              const isUpdateChecked = matrixState.has(`${resource}_UPDATE`);

                              const hasDelete = meta.actions.includes('DELETE');
                              const isDeleteChecked = matrixState.has(`${resource}_DELETE`);

                              const hasApprove = meta.actions.includes('APPROVE');
                              const isApproveChecked = matrixState.has(`${resource}_APPROVE`);

                              return (
                                <tr key={resource} className="bg-surface">
                                  {/* Resource Name */}
                                  <td className="py-3 pr-2 pl-4">
                                    <p className="leading-tight font-semibold text-slate-900">
                                      {meta.label}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] font-medium text-blue-600 uppercase">
                                      {resource}
                                    </p>
                                  </td>

                                  {/* READ */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasRead}
                                      checked={isReadChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'READ')}
                                      ariaLabel={`Quyền xem ${meta.label}`}
                                    />
                                  </td>

                                  {/* CREATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasCreate}
                                      checked={isCreateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'CREATE')}
                                      ariaLabel={`Quyền tạo ${meta.label}`}
                                    />
                                  </td>

                                  {/* UPDATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasUpdate}
                                      checked={isUpdateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'UPDATE')}
                                      ariaLabel={`Quyền sửa ${meta.label}`}
                                    />
                                  </td>

                                  {/* DELETE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasDelete}
                                      checked={isDeleteChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'DELETE')}
                                      ariaLabel={`Quyền xóa ${meta.label}`}
                                    />
                                  </td>

                                  {/* APPROVE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasApprove}
                                      checked={isApproveChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'APPROVE')}
                                      ariaLabel={`Quyền duyệt ${meta.label}`}
                                    />
                                  </td>

                                  {/* ROW QUICK ACTIONS */}
                                  {canEditCurrentRole && (
                                    <td className="w-28 py-3 pr-4 pl-1 text-center whitespace-nowrap">
                                      <div className="flex items-center justify-center gap-1 text-[11px]">
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-blue-700 hover:bg-blue-50"
                                        >
                                          Tất cả
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectCrud(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-slate-600 hover:bg-slate-100"
                                        >
                                          CRUD
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowDeselectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-red-600 hover:bg-red-50"
                                        >
                                          Bỏ
                                        </button>
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </>
                        )}

                        {/* Nhóm: Cấu hình hệ thống */}
                        {categorizedResources.configResources.length > 0 && (
                          <>
                            <tr className="bg-surface-2 text-accent border-y border-slate-200 text-[11px] font-bold tracking-wider uppercase">
                              <td colSpan={canEditCurrentRole ? 7 : 6} className="py-2.5 pr-2 pl-4">
                                <div className="flex items-center gap-2">
                                  <Settings className="text-accent size-4" />
                                  <span>Cấu hình hệ thống</span>
                                </div>
                              </td>
                            </tr>
                            {categorizedResources.configResources.map((meta) => {
                              const resource = meta.resource;

                              const hasRead = meta.actions.includes('READ');
                              const isReadChecked = matrixState.has(`${resource}_READ`);

                              const hasCreate = meta.actions.includes('CREATE');
                              const isCreateChecked = matrixState.has(`${resource}_CREATE`);

                              const hasUpdate = meta.actions.includes('UPDATE');
                              const isUpdateChecked = matrixState.has(`${resource}_UPDATE`);

                              const hasDelete = meta.actions.includes('DELETE');
                              const isDeleteChecked = matrixState.has(`${resource}_DELETE`);

                              const hasApprove = meta.actions.includes('APPROVE');
                              const isApproveChecked = matrixState.has(`${resource}_APPROVE`);

                              return (
                                <tr key={resource} className="bg-surface">
                                  {/* Resource Name */}
                                  <td className="py-3 pr-2 pl-4">
                                    <p className="leading-tight font-semibold text-slate-900">
                                      {meta.label}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] font-medium text-blue-600 uppercase">
                                      {resource}
                                    </p>
                                  </td>

                                  {/* READ */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasRead}
                                      checked={isReadChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'READ')}
                                      ariaLabel={`Quyền xem ${meta.label}`}
                                    />
                                  </td>

                                  {/* CREATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasCreate}
                                      checked={isCreateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'CREATE')}
                                      ariaLabel={`Quyền tạo ${meta.label}`}
                                    />
                                  </td>

                                  {/* UPDATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasUpdate}
                                      checked={isUpdateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'UPDATE')}
                                      ariaLabel={`Quyền sửa ${meta.label}`}
                                    />
                                  </td>

                                  {/* DELETE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasDelete}
                                      checked={isDeleteChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'DELETE')}
                                      ariaLabel={`Quyền xóa ${meta.label}`}
                                    />
                                  </td>

                                  {/* APPROVE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasApprove}
                                      checked={isApproveChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'APPROVE')}
                                      ariaLabel={`Quyền duyệt ${meta.label}`}
                                    />
                                  </td>

                                  {/* ROW QUICK ACTIONS */}
                                  {canEditCurrentRole && (
                                    <td className="w-28 py-3 pr-4 pl-1 text-center whitespace-nowrap">
                                      <div className="flex items-center justify-center gap-1 text-[11px]">
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-blue-700 hover:bg-blue-50"
                                        >
                                          Tất cả
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectCrud(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-slate-600 hover:bg-slate-100"
                                        >
                                          CRUD
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowDeselectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-red-600 hover:bg-red-50"
                                        >
                                          Bỏ
                                        </button>
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </>
                        )}

                        {/* Nhóm 2: Quản trị hệ thống */}
                        {categorizedResources.managementResources.length > 0 && (
                          <>
                            <tr className="bg-surface-2 text-accent border-y border-slate-200 text-[11px] font-bold tracking-wider uppercase">
                              <td colSpan={canEditCurrentRole ? 7 : 6} className="py-2.5 pr-2 pl-4">
                                <div className="flex items-center gap-2">
                                  <ShieldCheck className="text-accent size-4" />
                                  <span>Quản trị hệ thống</span>
                                </div>
                              </td>
                            </tr>
                            {categorizedResources.managementResources.map((meta) => {
                              const resource = meta.resource;

                              const hasRead = meta.actions.includes('READ');
                              const isReadChecked = matrixState.has(`${resource}_READ`);

                              const hasCreate = meta.actions.includes('CREATE');
                              const isCreateChecked = matrixState.has(`${resource}_CREATE`);

                              const hasUpdate = meta.actions.includes('UPDATE');
                              const isUpdateChecked = matrixState.has(`${resource}_UPDATE`);

                              const hasDelete = meta.actions.includes('DELETE');
                              const isDeleteChecked = matrixState.has(`${resource}_DELETE`);

                              const hasApprove = meta.actions.includes('APPROVE');
                              const isApproveChecked = matrixState.has(`${resource}_APPROVE`);

                              return (
                                <tr key={resource} className="bg-surface">
                                  {/* Resource Name */}
                                  <td className="py-3 pr-2 pl-4">
                                    <p className="leading-tight font-semibold text-slate-900">
                                      {meta.label}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] font-medium text-blue-600 uppercase">
                                      {resource}
                                    </p>
                                  </td>

                                  {/* READ */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasRead}
                                      checked={isReadChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'READ')}
                                      ariaLabel={`Quyền xem ${meta.label}`}
                                    />
                                  </td>

                                  {/* CREATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasCreate}
                                      checked={isCreateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'CREATE')}
                                      ariaLabel={`Quyền tạo ${meta.label}`}
                                    />
                                  </td>

                                  {/* UPDATE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasUpdate}
                                      checked={isUpdateChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'UPDATE')}
                                      ariaLabel={`Quyền sửa ${meta.label}`}
                                    />
                                  </td>

                                  {/* DELETE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasDelete}
                                      checked={isDeleteChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'DELETE')}
                                      ariaLabel={`Quyền xóa ${meta.label}`}
                                    />
                                  </td>

                                  {/* APPROVE */}
                                  <td className="px-1 py-3 text-center">
                                    <MatrixCell
                                      hasAction={hasApprove}
                                      checked={isApproveChecked}
                                      editable={canEditCurrentRole}
                                      onToggle={() => handleToggleAction(resource, 'APPROVE')}
                                      ariaLabel={`Quyền duyệt ${meta.label}`}
                                    />
                                  </td>

                                  {/* ROW QUICK ACTIONS */}
                                  {canEditCurrentRole && (
                                    <td className="w-28 py-3 pr-4 pl-1 text-center whitespace-nowrap">
                                      <div className="flex items-center justify-center gap-1 text-[11px]">
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-blue-700 hover:bg-blue-50"
                                        >
                                          Tất cả
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowSelectCrud(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-slate-600 hover:bg-slate-100"
                                        >
                                          CRUD
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRowDeselectAll(resource)}
                                          className="rounded px-1 py-0.5 font-medium text-red-600 hover:bg-red-50"
                                        >
                                          Bỏ
                                        </button>
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Save Bar (Only shown when modified and allowed to edit) */}
              {canEditCurrentRole && isDirty && (
                <div className="animate-in fade-in slide-in-from-bottom-4 sticky bottom-4 z-20 flex items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-white/95 p-3.5 shadow-xl ring-2 ring-blue-500/10 backdrop-blur-md duration-200">
                  <div className="flex items-center gap-2.5">
                    <div className="grid size-8 place-items-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                      <Lock className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Có thay đổi chưa lưu (
                        <span className="text-blue-700">{matrixState.size}</span> quyền hạn)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Cho vai trò <strong className="text-slate-800">{roleDetail?.name}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleReset}
                      disabled={updateMutation.isPending}
                      className="gap-1.5 rounded-xl border-slate-300 text-xs"
                    >
                      <RotateCcw className="size-3.5" />
                      <span>Hoàn tác</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSave}
                      disabled={!canEditCurrentRole || updateMutation.isPending}
                      className="bg-accent hover:bg-accent-strong gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-md disabled:opacity-50"
                    >
                      <Save className="size-3.5" />
                      <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu ma trận quyền'}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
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

      {/* Delete confirmation dialog */}
      {deletingRole && (
        <div
          role="dialog"
          aria-modal="true"
          className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm duration-200"
        >
          <div className="animate-in zoom-in-95 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl duration-200">
            <div className="mb-3 flex items-center gap-3 text-red-600">
              <div className="grid size-10 place-items-center rounded-xl bg-red-50">
                <Trash2 className="size-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Xóa vai trò</h3>
            </div>
            <p className="mb-6 text-sm text-slate-600">
              Bạn có chắc chắn muốn xóa vai trò{' '}
              <strong className="text-slate-900">{deletingRole.name}</strong> ({deletingRole.code})?
              Hành động này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setDeletingRole(null)}>
                Hủy
              </Button>
              <Button
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deletingRole.code)}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xác nhận xóa'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
