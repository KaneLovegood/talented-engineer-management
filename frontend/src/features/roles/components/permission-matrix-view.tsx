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
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';
import { deleteRole, updateRolePermissions } from '../api/roles.api';
import {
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

const RESOURCE_METADATA: Record<
  RbacResource,
  { label: string; description: string; actions: RbacAction[]; allowedScopes: RbacScope[] }
> = {
  PROGRAM: {
    label: 'Chương trình đào tạo',
    description: 'Chương trình KSTN, khung chương trình và các học phần',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  CRITERIA: {
    label: 'Tiêu chí đánh giá',
    description: 'Bộ tiêu chí, quy tắc tính điểm và phiên bản tiêu chí',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  ACHIEVEMENT: {
    label: 'Thành tích sinh viên',
    description: 'Bản khai báo thành tích và tệp minh chứng đính kèm',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR', 'OWN'],
  },
  APPLICATION: {
    label: 'Hồ sơ xét tuyển',
    description: 'Đơn đăng ký xét tuyển KSTN và kết quả duyệt hồ sơ',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR', 'OWN'],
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
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
  ROLE: {
    label: 'Vai trò & Phân quyền',
    description: 'Cấu hình vai trò và ma trận quyền hạn hệ thống',
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    allowedScopes: ['ALL'],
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
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'],
    allowedScopes: ['ALL', 'FACULTY', 'MAJOR'],
  },
};

const SCOPE_LABELS: Record<RbacScope, { label: string; desc: string }> = {
  ALL: { label: 'Toàn trường', desc: 'Áp dụng trên toàn bộ dữ liệu hệ thống' },
  FACULTY: { label: 'Theo Khoa', desc: 'Chỉ áp dụng trong Khoa của người dùng' },
  MAJOR: { label: 'Theo Ngành', desc: 'Chỉ áp dụng trong Ngành của người dùng' },
  OWN: { label: 'Cá nhân', desc: 'Chỉ áp dụng trên bản ghi do chính người dùng tạo' },
};

type RoleTab = 'ALL' | 'SYSTEM' | 'CUSTOM';

export function PermissionMatrixView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialRoleCode = searchParams.get('role') || 'SYSTEM_ADMINISTRATOR';

  const { canRead, canCreate, canUpdate, canDelete } = useRbac();
  const canReadMatrix = canRead('ROLE');
  const canCreateRole = canCreate('ROLE');
  const canUpdateMatrix = canUpdate('ROLE');
  const canDeleteRole = canDelete('ROLE');

  const { data: roles = [], isLoading: isLoadingRoles } = useQuery({
    ...rolesQueryOptions(),
    enabled: canReadMatrix,
  });
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>(initialRoleCode);
  const [activeTab, setActiveTab] = useState<RoleTab>('ALL');
  const [search, setSearch] = useState('');

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [cloningRole, setCloningRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Filtered roles based on tab and search
  const filteredRoles = useMemo(() => {
    let list = roles;
    if (activeTab === 'SYSTEM') {
      list = list.filter((r) => r.isSystem);
    } else if (activeTab === 'CUSTOM') {
      list = list.filter((r) => !r.isSystem);
    }
    if (search.trim()) {
      const term = search.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(term) ||
          r.code.toLowerCase().includes(term) ||
          r.description?.toLowerCase().includes(term),
      );
    }
    return list;
  }, [roles, activeTab, search]);

  useEffect(() => {
    if (roles.length > 0 && !roles.some((r) => r.code === selectedRoleCode)) {
      setSelectedRoleCode(roles[0].code);
    }
  }, [roles, selectedRoleCode]);

  const { data: roleDetail, isLoading: isLoadingRoleDetail } = useQuery(
    roleDetailQueryOptions(selectedRoleCode),
  );

  // Local state for permissions matrix: Map<permissionCode, scope>
  const [matrixState, setMatrixState] = useState<Map<string, RbacScope>>(new Map());
  const [resourceScopes, setResourceScopes] = useState<Map<RbacResource, RbacScope>>(new Map());

  // Initialize matrix state from server roleDetail
  useEffect(() => {
    if (roleDetail) {
      const nextMap = new Map<string, RbacScope>();
      const nextResourceScopes = new Map<RbacResource, RbacScope>();

      for (const p of roleDetail.permissions) {
        nextMap.set(p.permissionCode, p.scope);
        const resource = p.permissionCode.split('_')[0] as RbacResource;
        if (resource && !nextResourceScopes.has(resource)) {
          nextResourceScopes.set(resource, p.scope);
        }
      }

      setMatrixState(nextMap);
      setResourceScopes(nextResourceScopes);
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
    setMatrixState((prev) => {
      const next = new Map(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        const scope = resourceScopes.get(resource) || 'ALL';
        next.set(code, scope);
      }
      return next;
    });
  };

  const handleChangeResourceScope = (resource: RbacResource, scope: RbacScope) => {
    setResourceScopes((prev) => new Map(prev).set(resource, scope));
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const [permCode] of next) {
        if (permCode.startsWith(`${resource}_`)) {
          next.set(permCode, scope);
        }
      }
      return next;
    });
  };

  const handleRowSelectAll = (resource: RbacResource) => {
    const actions = RESOURCE_METADATA[resource].actions;
    const scope = resourceScopes.get(resource) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.set(`${resource}_${act}`, scope);
      }
      return next;
    });
  };

  const handleRowSelectCrud = (resource: RbacResource) => {
    const crudActions: RbacAction[] = ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const availableCrud = RESOURCE_METADATA[resource].actions.filter((a) =>
      crudActions.includes(a),
    );
    const scope = resourceScopes.get(resource) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of RESOURCE_METADATA[resource].actions) {
        next.delete(`${resource}_${act}`);
      }
      for (const act of availableCrud) {
        next.set(`${resource}_${act}`, scope);
      }
      return next;
    });
  };

  const handleRowDeselectAll = (resource: RbacResource) => {
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of RESOURCE_METADATA[resource].actions) {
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

    const next = new Map<string, RbacScope>();
    for (const [resKey, meta] of Object.entries(RESOURCE_METADATA) as [
      RbacResource,
      typeof RESOURCE_METADATA[RbacResource],
    ][]) {
      const scope = resourceScopes.get(resKey) || 'ALL';
      let actionsToAdd: RbacAction[] = [];

      if (preset === 'VIEWER') {
        actionsToAdd = meta.actions.filter((a) => a === 'READ');
      } else if (preset === 'EDITOR') {
        actionsToAdd = meta.actions.filter((a) => ['READ', 'CREATE', 'UPDATE'].includes(a));
      } else if (preset === 'MANAGER') {
        actionsToAdd = meta.actions.filter((a) =>
          ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(a),
        );
      } else if (preset === 'FULL_ACCESS') {
        actionsToAdd = meta.actions;
      }

      for (const act of actionsToAdd) {
        next.set(`${resKey}_${act}`, scope);
      }
    }
    setMatrixState(next);
  };

  // Detect Warnings: has mutation permissions but missing READ
  const warnings = useMemo(() => {
    const list: Array<{ resource: RbacResource; message: string }> = [];
    for (const [resKey, meta] of Object.entries(RESOURCE_METADATA) as [
      RbacResource,
      typeof RESOURCE_METADATA[RbacResource],
    ][]) {
      const hasRead = matrixState.has(`${resKey}_READ`);
      const hasMutations = meta.actions.some(
        (a) => a !== 'READ' && matrixState.has(`${resKey}_${a}`),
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
    const assignments: RolePermissionAssignment[] = Array.from(matrixState.entries()).map(
      ([code, scope]) => ({
        permissionCode: code,
        scope,
      }),
    );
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
    <main className="min-h-dvh bg-[#f7f9fc] pb-32 text-[#191c1e] lg:pb-16 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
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
                <p className="text-xs text-slate-500 mt-0.5">
                  Quản lý vai trò và ma trận phân quyền trong hệ thống.
                </p>
              </div>
            </div>

            <Button
              onClick={() => setIsCreateOpen(true)}
              className="gap-2 bg-[#0077ff] hover:bg-[#0062d2] text-white shadow-sm font-semibold rounded-xl px-4 py-2"
            >
              <Plus className="size-4" />
              <span>Tạo vai trò</span>
            </Button>
          </div>

          {/* Filter / Tabs Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('SYSTEM')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === 'SYSTEM'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Vai trò hệ thống
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('CUSTOM')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === 'CUSTOM'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Vai trò tùy chỉnh
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activeTab === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Tất cả vai trò
                </button>
              </div>

              <span className="text-xs text-slate-500 hidden md:inline">
                {filteredRoles.length} vai trò •{' '}
                {activeTab === 'SYSTEM'
                  ? 'Chỉ hiển thị các vai trò dùng cho quản trị hệ thống.'
                  : activeTab === 'CUSTOM'
                    ? 'Hiển thị các vai trò tùy chỉnh do quản trị viên tạo.'
                    : 'Tất cả các vai trò trong hệ thống.'}
              </span>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm vai trò..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {/* Master-Detail Layout (2 Columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Role List (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-2.5">
              {isLoadingRoles ? (
                <div className="p-4 bg-white rounded-2xl border border-slate-200">
                  <TableSkeleton rows={5} />
                </div>
              ) : filteredRoles.length === 0 ? (
                <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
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
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all duration-150 relative ${isSelected
                          ? 'border-blue-500 bg-blue-50/60 shadow-xs ring-2 ring-blue-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 shadow-2xs'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold truncate ${isSelected ? 'text-blue-900' : 'text-slate-900'
                              }`}
                          >
                            {role.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                            {role.code}
                          </p>
                        </div>

                        {role.status === 'INACTIVE' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                            Vô hiệu
                          </span>
                        )}
                      </div>

                      {role.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-1">
                          {role.description}
                        </p>
                      )}

                      <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-100 text-xs">
                        {role.isSystem ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-100 text-blue-800">
                            <ShieldCheck className="size-3" />
                            Hệ thống
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-100 text-purple-800">
                            Tùy chỉnh
                          </span>
                        )}

                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 font-medium text-[11px]">
                          {role.permissionCount} quyền
                        </span>

                        <span className="text-slate-400">•</span>
                        <span className="inline-flex items-center gap-1 text-slate-600 text-[11px]">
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
            <div className="lg:col-span-8 flex flex-col gap-4">
              {/* Role Header Banner */}
              {roleDetail && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900">
                            {roleDetail.name}
                          </h2>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {roleDetail.code}
                          </span>
                          {roleDetail.isSystem ? (
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              Quản trị hệ thống
                            </span>
                          ) : (
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                              Tùy chỉnh
                            </span>
                          )}
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {matrixState.size} quyền
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 mt-1">
                          {roleDetail.description || 'Chưa có mô tả cho vai trò này'}
                        </p>

                        <p className="text-[11px] text-slate-500 mt-1 italic">
                          {roleDetail.isSystem
                            ? 'Vai trò hệ thống: không thể đổi tên hay xoá. Bạn vẫn chỉnh được mô tả và quyền.'
                            : 'Vai trò tùy chỉnh: có thể chỉnh sửa tên, mô tả hoặc xóa khi không có tài khoản liên kết.'}
                        </p>
                      </div>

                      {/* Options menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsMenuOpen((prev) => !prev)}
                          aria-label="Tùy chọn vai trò"
                          className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <MoreVertical className="size-4" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg z-20 animate-in fade-in zoom-in-95 duration-150">
                            {canUpdateMatrix && (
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
                            {canDeleteRole && !roleDetail.isSystem && (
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
                    </div>

                    {/* Preset Buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <span className="text-xs text-slate-500 font-medium mr-1">Áp dụng mẫu:</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleApplyPreset('VIEWER')}
                        className="h-7 gap-1.5 text-xs border-slate-200 rounded-lg px-2.5"
                      >
                        <Eye className="size-3.5" />
                        <span>Chỉ xem</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleApplyPreset('EDITOR')}
                        className="h-7 gap-1.5 text-xs border-slate-200 rounded-lg px-2.5"
                      >
                        <FileEdit className="size-3.5" />
                        <span>Biên tập</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleApplyPreset('MANAGER')}
                        className="h-7 gap-1.5 text-xs border-slate-200 rounded-lg px-2.5"
                      >
                        <FolderLock className="size-3.5" />
                        <span>Quản lý</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleApplyPreset('FULL_ACCESS')}
                        className="h-7 gap-1.5 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 rounded-lg px-2.5"
                      >
                        <Sparkles className="size-3.5" />
                        <span>Toàn quyền</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleApplyPreset('CLEAR')}
                        className="h-7 text-xs text-red-600 hover:bg-red-50 rounded-lg px-2.5"
                      >
                        Bỏ chọn
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Warnings */}
              {warnings.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs">
                    <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                    <span>Cảnh báo tính nhất quán ({warnings.length}):</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-amber-700">
                    {warnings.map((w, idx) => (
                      <li key={idx}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Permission Matrix Table */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                {isLoadingRoleDetail ? (
                  <div className="p-6">
                    <TableSkeleton rows={8} />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/90 font-semibold uppercase tracking-wider text-slate-700">
                          <th className="py-3 px-4 w-52">Tài nguyên</th>
                          <th className="py-3 px-2 text-center w-16">Xem</th>
                          <th className="py-3 px-2 text-center w-16">Tạo</th>
                          <th className="py-3 px-2 text-center w-16">Sửa</th>
                          <th className="py-3 px-2 text-center w-16">Xóa</th>
                          <th className="py-3 px-2 text-center w-16">Duyệt</th>
                          <th className="py-3 px-3 w-48">Phạm vi</th>
                          <th className="py-3 px-4 text-right w-36">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {(Object.keys(RESOURCE_METADATA) as RbacResource[]).map((resource) => {
                          const meta = RESOURCE_METADATA[resource];
                          const currentScope = resourceScopes.get(resource) || 'ALL';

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
                            <tr key={resource} className="hover:bg-slate-50/60 transition-colors">
                              {/* Resource Name */}
                              <td className="py-3 px-4">
                                <div>
                                  <p className="font-bold text-slate-900">{meta.label}</p>
                                  <p className="font-mono text-[10px] text-blue-700">{resource}</p>
                                </div>
                              </td>

                              {/* READ */}
                              <td className="py-3 px-2 text-center">
                                {hasRead ? (
                                  <label className="inline-flex items-center justify-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isReadChecked}
                                      onChange={() => handleToggleAction(resource, 'READ')}
                                      className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 cursor-pointer"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-slate-300 text-[10px]">—</span>
                                )}
                              </td>

                              {/* CREATE */}
                              <td className="py-3 px-2 text-center">
                                {hasCreate ? (
                                  <label className="inline-flex items-center justify-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isCreateChecked}
                                      onChange={() => handleToggleAction(resource, 'CREATE')}
                                      className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 cursor-pointer"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-slate-300 text-[10px]">—</span>
                                )}
                              </td>

                              {/* UPDATE */}
                              <td className="py-3 px-2 text-center">
                                {hasUpdate ? (
                                  <label className="inline-flex items-center justify-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isUpdateChecked}
                                      onChange={() => handleToggleAction(resource, 'UPDATE')}
                                      className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 cursor-pointer"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-slate-300 text-[10px]">—</span>
                                )}
                              </td>

                              {/* DELETE */}
                              <td className="py-3 px-2 text-center">
                                {hasDelete ? (
                                  <label className="inline-flex items-center justify-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isDeleteChecked}
                                      onChange={() => handleToggleAction(resource, 'DELETE')}
                                      className="size-4 rounded border-slate-300 text-red-600 focus:ring-red-600 focus:ring-offset-0 cursor-pointer"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-slate-300 text-[10px]">—</span>
                                )}
                              </td>

                              {/* APPROVE */}
                              <td className="py-3 px-2 text-center">
                                {hasApprove ? (
                                  <label className="inline-flex items-center justify-center cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isApproveChecked}
                                      onChange={() => handleToggleAction(resource, 'APPROVE')}
                                      className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 focus:ring-offset-0 cursor-pointer"
                                    />
                                  </label>
                                ) : (
                                  <span className="text-slate-300 text-[10px]">—</span>
                                )}
                              </td>

                              {/* SCOPE SELECTOR */}
                              <td className="py-3 px-3">
                                <select
                                  value={currentScope}
                                  onChange={(e) =>
                                    handleChangeResourceScope(resource, e.target.value as RbacScope)
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                                >
                                  {meta.allowedScopes.map((scope) => (
                                    <option key={scope} value={scope}>
                                      {SCOPE_LABELS[scope].label}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              {/* ROW QUICK ACTIONS */}
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() => handleRowSelectAll(resource)}
                                    className="px-1.5 py-0.5 rounded text-blue-700 hover:bg-blue-50 font-medium"
                                  >
                                    Tất cả
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRowSelectCrud(resource)}
                                    className="px-1.5 py-0.5 rounded text-slate-600 hover:bg-slate-100 font-medium"
                                  >
                                    CRUD
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRowDeselectAll(resource)}
                                    className="px-1.5 py-0.5 rounded text-red-600 hover:bg-red-50 font-medium"
                                  >
                                    Bỏ
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Save Bar */}
              <div className="sticky bottom-20 lg:bottom-4 z-20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-700 font-bold text-xs shrink-0">
                    <Lock className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      Đã cấu hình <span className="text-blue-700">{matrixState.size}</span> quyền hạn
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Cho vai trò <strong className="text-slate-800">{roleDetail?.name}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                    disabled={updateMutation.isPending}
                    className="gap-1.5 text-xs border-slate-300 rounded-xl flex-1 sm:flex-none"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Hoàn tác</span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSave}
                    disabled={!canUpdateMatrix || updateMutation.isPending}
                    className="gap-1.5 bg-[#002b6b] hover:bg-[#1a428a] text-white shadow-md rounded-xl font-semibold text-xs px-4 flex-1 sm:flex-none disabled:opacity-50"
                  >
                    <Save className="size-3.5" />
                    <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu ma trận quyền'}</span>
                  </Button>
                </div>
              </div>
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 text-red-600 mb-3">
              <div className="grid size-10 place-items-center rounded-xl bg-red-50">
                <Trash2 className="size-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Xóa vai trò</h3>
            </div>
            <p className="text-sm text-slate-600 mb-6">
              Bạn có chắc chắn muốn xóa vai trò <strong className="text-slate-900">{deletingRole.name}</strong> ({deletingRole.code})? Hành động này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setDeletingRole(null)}>
                Hủy
              </Button>
              <Button
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deletingRole.code)}
                className="bg-red-600 hover:bg-red-700 text-white"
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
