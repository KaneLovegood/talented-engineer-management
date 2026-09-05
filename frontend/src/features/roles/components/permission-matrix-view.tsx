'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Copy,
  Edit2,
  Eye,
  FileEdit,
  FolderLock,
  Lock,
  MoreVertical,
  Plus,
  RotateCcw,
  Save,
  Search,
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
import { TableSkeleton } from '@/components/ui/skeleton';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useDebounce } from '@/hooks/use-debounce';
import { notification, notifyApiError } from '@/lib/notification';

import { deleteRole, updateRolePermissions } from '../api/roles.api';
import { roleDetailQueryOptions, rolesQueryKeys, rolesQueryOptions } from '../hooks/roles.queries';
import type { RbacAction, RbacResource, RbacScope, RoleItem } from '../types/roles.types';
import { CloneRoleDialog } from './clone-role-dialog';
import { CreateRoleDialog } from './create-role-dialog';
import { EditRoleDialog } from './edit-role-dialog';

const RESOURCE_METADATA: Record<
  Exclude<RbacResource, 'ACHIEVEMENT' | 'APPLICATION'>,
  { label: string; description: string; actions: RbacAction[]; allowedScopes: RbacScope[] }
> = {
  PROGRAM: {
    label: 'Chương trình đào tạo',
    description: 'Chương trình KSTN, khung chương trình và các học phần',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  CRITERIA: {
    label: 'Tiêu chí đánh giá',
    description: 'Bộ tiêu chí, quy tắc tính điểm và phiên bản tiêu chí',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  CYCLE: {
    label: 'Đợt xét tuyển',
    description: 'Quản lý các đợt xét tuyển, tiếp nhận và thẩm định phê duyệt hồ sơ ứng tuyển',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  COORDINATOR: {
    label: 'Quản lý Người phụ trách',
    description: 'Phân công và quản lý giảng viên phụ trách chương trình KSTN',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  USER: {
    label: 'Quản lý tài khoản',
    description: 'Thông tin tài khoản, phân quyền phụ trách và trạng thái',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  ROLE: {
    label: 'Vai trò & Phân quyền',
    description: 'Cấu hình vai trò và ma trận quyền hạn hệ thống',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  FACULTY: {
    label: 'Cơ cấu Khoa',
    description: 'Danh mục các Khoa / Viện trong trường',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY'],
  },
  MAJOR: {
    label: 'Cơ cấu Ngành',
    description: 'Danh mục các ngành đào tạo KSTN',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  REPORT: {
    label: 'Báo cáo & Thống kê',
    description: 'Báo cáo số liệu tuyển sinh, tiến độ và xuất dữ liệu',
    actions: ['READ'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
};

const SCOPE_LABELS: Record<RbacScope, { label: string; desc: string }> = {
  ALL: { label: 'Toàn trường', desc: 'Áp dụng trên toàn bộ dữ liệu hệ thống' },
  FACULTY: { label: 'Theo Khoa', desc: 'Chỉ áp dụng trong Khoa của người dùng' },
  MAJOR: { label: 'Theo Ngành', desc: 'Chỉ áp dụng trong Ngành của người dùng' },
  PROGRAM: {
    label: 'Theo Chương trình',
    desc: 'Chỉ áp dụng trong Chương trình KSTN được phân công',
  },
  OWN: { label: 'Cá nhân', desc: 'Chỉ áp dụng trên bản ghi do chính người dùng tạo' },
};

type RoleTab = 'ALL' | 'SYSTEM' | 'CUSTOM';

export function PermissionMatrixView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialRoleCode = searchParams.get('role') || 'SYSTEM_ADMINISTRATOR';

  const { user, isSystemAdmin, canRead, canCreate, canUpdate, canDelete } = useRbac();
  const canReadMatrix = canRead('ROLE');
  const canCreateRole = canCreate('ROLE');
  const canUpdateMatrix = canUpdate('ROLE');
  const canDeleteRole = canDelete('ROLE');

  const { data: roles = [], isLoading: isLoadingRoles } = useQuery({
    ...rolesQueryOptions(),
    enabled: canReadMatrix,
    refetchOnMount: 'always',
  });
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>(searchParams.get('role') || '');

  // A user cannot edit or delete their own role unless they are SYSTEM_ADMINISTRATOR
  const isOwnRole = Boolean(
    user?.roleCodes?.some((rc) => rc.toUpperCase() === selectedRoleCode.toUpperCase()),
  );
  const canEditCurrentRole = isSystemAdmin || (canUpdateMatrix && !isOwnRole);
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

  useEffect(() => {
    if (roles.length > 0) {
      if (!selectedRoleCode || !roles.some((r) => r.code === selectedRoleCode)) {
        setSelectedRoleCode(roles[0].code);
      }
    }
  }, [roles, selectedRoleCode]);

  const { data: roleDetail, isLoading: isLoadingRoleDetail } = useQuery({
    ...roleDetailQueryOptions(selectedRoleCode),
    enabled: Boolean(selectedRoleCode) && canReadMatrix,
  });

  // Local state for permissions matrix: Set of enabled permission codes (e.g. 'PROGRAM_READ', 'PROGRAM_CREATE')
  const [matrixState, setMatrixState] = useState<Set<string>>(new Set());

  // Initialize matrix state from server roleDetail
  useEffect(() => {
    if (roleDetail) {
      const nextSet = new Set<string>();
      for (const p of roleDetail.permissions) {
        nextSet.add(p.permissionCode);
      }
      setMatrixState(nextSet);
    }
  }, [roleDetail]);

  const updateMutation = useMutation({
    mutationFn: (permissionCodes: string[]) =>
      updateRolePermissions(selectedRoleCode, permissionCodes),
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

  type MatrixResource = keyof typeof RESOURCE_METADATA;

  const handleToggleAction = (resource: MatrixResource, action: RbacAction) => {
    const code = `${resource}_${action}`;
    setMatrixState((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const handleRowSelectAll = (resource: MatrixResource) => {
    const actions = RESOURCE_METADATA[resource].actions;
    setMatrixState((prev) => {
      const next = new Set(prev);
      for (const act of actions) {
        next.add(`${resource}_${act}`);
      }
      return next;
    });
  };

  const handleRowSelectCrud = (resource: MatrixResource) => {
    const crudActions: RbacAction[] = ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const availableCrud = RESOURCE_METADATA[resource].actions.filter((a: RbacAction) =>
      crudActions.includes(a),
    );
    setMatrixState((prev) => {
      const next = new Set(prev);
      for (const act of RESOURCE_METADATA[resource].actions) {
        next.delete(`${resource}_${act}`);
      }
      for (const act of availableCrud) {
        next.add(`${resource}_${act}`);
      }
      return next;
    });
  };

  const handleRowDeselectAll = (resource: MatrixResource) => {
    setMatrixState((prev) => {
      const next = new Set(prev);
      for (const act of RESOURCE_METADATA[resource].actions) {
        next.delete(`${resource}_${act}`);
      }
      return next;
    });
  };

  const handleApplyPreset = (preset: 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS' | 'CLEAR') => {
    if (preset === 'CLEAR') {
      setMatrixState(new Set());
      return;
    }

    const next = new Set<string>();
    for (const [resKey, meta] of Object.entries(RESOURCE_METADATA) as Array<
      [MatrixResource, (typeof RESOURCE_METADATA)[MatrixResource]]
    >) {
      let actionsToAdd: RbacAction[] = [];

      if (preset === 'VIEWER') {
        actionsToAdd = meta.actions.filter((a: RbacAction) => a === 'READ');
      } else if (preset === 'EDITOR') {
        actionsToAdd = meta.actions.filter((a: RbacAction) =>
          ['READ', 'CREATE', 'UPDATE'].includes(a),
        );
      } else if (preset === 'MANAGER') {
        actionsToAdd = meta.actions.filter((a: RbacAction) =>
          ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(a),
        );
      } else if (preset === 'FULL_ACCESS') {
        actionsToAdd = meta.actions;
      }

      for (const act of actionsToAdd) {
        next.add(`${resKey}_${act}`);
      }
    }
    setMatrixState(next);
  };

  // Detect if there are unsaved modifications compared to roleDetail
  const isDirty = useMemo(() => {
    if (!roleDetail) {
      return false;
    }
    const origCodes = new Set(roleDetail.permissions.map((p) => p.permissionCode));
    if (matrixState.size !== origCodes.size) {
      return true;
    }
    for (const code of matrixState) {
      if (!origCodes.has(code)) {
        return true;
      }
    }
    return false;
  }, [roleDetail, matrixState]);

  // Detect Warnings: has mutation permissions but missing READ
  const warnings = useMemo(() => {
    const list: Array<{ resource: MatrixResource; message: string }> = [];
    for (const [resKey, meta] of Object.entries(RESOURCE_METADATA) as Array<
      [MatrixResource, (typeof RESOURCE_METADATA)[MatrixResource]]
    >) {
      const hasRead = matrixState.has(`${resKey}_READ`);
      const hasMutations = meta.actions.some(
        (a: RbacAction) => a !== 'READ' && matrixState.has(`${resKey}_${a}`),
      );
      if (hasMutations && !hasRead) {
        list.push({
          resource: resKey,
          message: `Tài nguyên "${meta.label}" có quyền thao tác nhưng chưa có quyền Xem (READ). Người dùng có thể không nhìn thấy menu để thực hiện hành động.`,
        });
      }
    }
    return list;
  }, [matrixState]);

  const handleSave = () => {
    const codes = Array.from(matrixState);
    updateMutation.mutate(codes);
  };

  const handleReset = () => {
    if (roleDetail) {
      setMatrixState(new Set(roleDetail.permissions.map((p) => p.permissionCode)));
      notification.info('Đã hoàn tác các thay đổi chưa lưu');
    }
  };

  if (!canReadMatrix) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-32 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-16 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="space-y-5">
          {/* Top Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b]">
                <Lock className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#002b6b] sm:text-2xl">
                  Phân quyền
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Quản lý vai trò và ma trận phân quyền trong hệ thống.
                </p>
              </div>
            </div>

            {canCreateRole && (
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="gap-2 rounded-xl bg-[#0077ff] px-4 py-2 font-semibold text-white shadow-sm hover:bg-[#0062d2]"
              >
                <Plus className="size-4" />
                <span>Tạo vai trò</span>
              </Button>
            )}
          </div>

          {/* Search Bar */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="relative w-full">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm vai trò theo tên hoặc mã..."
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
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* Left Column: Role List (4 cols) with Scroll Box */}
            <div className="flex max-h-[calc(100vh-230px)] scrollbar-thin scrollbar-thumb-slate-200 flex-col gap-2.5 overflow-y-auto pr-1.5 hover:scrollbar-thumb-slate-300 lg:col-span-4">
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
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p
                              className={`truncate text-sm font-bold ${
                                isSelected ? 'text-blue-900' : 'text-slate-900'
                              }`}
                            >
                              {role.name}
                            </p>
                            {role.scope && (
                              <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                {SCOPE_LABELS[role.scope]?.label || role.scope}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                            {role.code}
                          </p>
                        </div>

                        {role.status === 'INACTIVE' && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                            Vô hiệu
                          </span>
                        )}
                      </div>

                      {role.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                          {role.description}
                        </p>
                      )}

                      <div className="mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2 text-xs">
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

                        <span className="text-slate-400">•</span>
                        <span className="text-[11px] font-medium text-slate-600">
                          {role.permissionCount} quyền
                        </span>

                        <span className="text-slate-400">•</span>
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
            <div className="flex flex-col gap-4 lg:col-span-8">
              {/* Role Header Banner */}
              {roleDetail && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900">{roleDetail.name}</h2>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {matrixState.size} quyền
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                            Phạm vi:{' '}
                            {SCOPE_LABELS[roleDetail.scope || 'ALL']?.label ||
                              roleDetail.scope ||
                              'Toàn trường'}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          {roleDetail.description || 'Chưa có mô tả cho vai trò này'}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-500 italic">
                          {roleDetail.isSystem
                            ? 'Vai trò hệ thống: không thể đổi tên hay xoá. Bạn vẫn chỉnh được mô tả và quyền.'
                            : 'Vai trò tùy chỉnh: có thể chỉnh sửa tên, mô tả hoặc xóa khi không có tài khoản liên kết.'}
                        </p>

                        {isOwnRole && !isSystemAdmin && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                            <ShieldCheck className="size-3.5 shrink-0" />
                            <span>
                              Vai trò hiện tại của bạn (chỉ xem, không thể tự chỉnh sửa quyền của
                              chính mình)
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
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {isLoadingRoleDetail ? (
                  <div className="p-6">
                    <TableSkeleton rows={8} />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/90 font-semibold tracking-wider text-slate-700 uppercase">
                          <th className="py-3 pr-2 pl-4">Tài nguyên</th>
                          <th className="w-16 px-1 py-3 text-center">Xem</th>
                          <th className="w-16 px-1 py-3 text-center">Tạo</th>
                          <th className="w-16 px-1 py-3 text-center">Sửa</th>
                          <th className="w-16 px-1 py-3 text-center">Xóa</th>
                          <th className="w-16 px-1 py-3 text-center">Duyệt</th>
                          {canEditCurrentRole && (
                            <th className="w-28 py-3 pr-4 pl-1 text-center">Thao tác</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {(Object.keys(RESOURCE_METADATA) as MatrixResource[]).map((resource) => {
                          const meta = RESOURCE_METADATA[resource];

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
                            <tr key={resource} className="transition-colors hover:bg-slate-50/60">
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
                                {hasRead ? (
                                  <label className="inline-flex cursor-pointer items-center justify-center">
                                    <input
                                      type="checkbox"
                                      disabled={!canEditCurrentRole}
                                      checked={isReadChecked}
                                      onChange={() => handleToggleAction(resource, 'READ')}
                                      className="size-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] text-slate-300">—</span>
                                )}
                              </td>

                              {/* CREATE */}
                              <td className="px-1 py-3 text-center">
                                {hasCreate ? (
                                  <label className="inline-flex cursor-pointer items-center justify-center">
                                    <input
                                      type="checkbox"
                                      disabled={!canEditCurrentRole}
                                      checked={isCreateChecked}
                                      onChange={() => handleToggleAction(resource, 'CREATE')}
                                      className="size-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] text-slate-300">—</span>
                                )}
                              </td>

                              {/* UPDATE */}
                              <td className="px-1 py-3 text-center">
                                {hasUpdate ? (
                                  <label className="inline-flex cursor-pointer items-center justify-center">
                                    <input
                                      type="checkbox"
                                      disabled={!canEditCurrentRole}
                                      checked={isUpdateChecked}
                                      onChange={() => handleToggleAction(resource, 'UPDATE')}
                                      className="size-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] text-slate-300">—</span>
                                )}
                              </td>

                              {/* DELETE */}
                              <td className="px-1 py-3 text-center">
                                {hasDelete ? (
                                  <label className="inline-flex cursor-pointer items-center justify-center">
                                    <input
                                      type="checkbox"
                                      disabled={!canEditCurrentRole}
                                      checked={isDeleteChecked}
                                      onChange={() => handleToggleAction(resource, 'DELETE')}
                                      className="size-4 cursor-pointer rounded border-slate-300 text-red-600 focus:ring-red-600 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] text-slate-300">—</span>
                                )}
                              </td>

                              {/* APPROVE */}
                              <td className="px-1 py-3 text-center">
                                {hasApprove ? (
                                  <label className="inline-flex cursor-pointer items-center justify-center">
                                    <input
                                      type="checkbox"
                                      disabled={!canEditCurrentRole}
                                      checked={isApproveChecked}
                                      onChange={() => handleToggleAction(resource, 'APPROVE')}
                                      className="size-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-[10px] text-slate-300">—</span>
                                )}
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
                      className="gap-1.5 rounded-xl bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-md hover:bg-[#1a428a] disabled:opacity-50"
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
