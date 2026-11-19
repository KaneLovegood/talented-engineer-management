'use client';

import { ArrowUpDown, ChevronDown, ChevronUp, Edit2, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { RoleItem } from '@/features/roles/types/roles.types';

import { ROLE_LABELS } from '../../lib/profile-role-meta';
import type { User } from '../../types/users.types';

export type UserSortField = 'code' | 'name' | 'role' | 'status';

const ROLE_BADGE_CONFIG: Record<string, { badgeStyle: string; dotStyle: string }> = {
  STUDENT: {
    badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
    dotStyle: 'bg-slate-500',
  },
  MAJOR_HEAD: {
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotStyle: 'bg-emerald-500',
  },
  KSTN_PROGRAM_COORDINATOR: {
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotStyle: 'bg-emerald-500',
  },
  FACULTY_ADMINISTRATOR: {
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotStyle: 'bg-blue-500',
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotStyle: 'bg-blue-500',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dotStyle: 'bg-purple-500',
  },
  SCHOOL_LEADERSHIP: {
    badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
    dotStyle: 'bg-purple-500',
  },
  SYSTEM_ADMINISTRATOR: {
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200/80',
    dotStyle: 'bg-rose-500',
  },
};

function getRoleBadgeStyle(roleCode: string, rolesList: readonly RoleItem[]) {
  if (ROLE_BADGE_CONFIG[roleCode]) {
    return ROLE_BADGE_CONFIG[roleCode];
  }
  const matchedRole = rolesList.find((r) => r.code === roleCode);
  if (matchedRole?.scopeType === 'ALL') {
    return {
      badgeStyle: 'bg-purple-50 text-purple-700 border-purple-200/80',
      dotStyle: 'bg-purple-500',
    };
  }
  if (matchedRole?.scopeType === 'FACULTY') {
    return {
      badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200/80',
      dotStyle: 'bg-blue-500',
    };
  }
  if (matchedRole?.scopeType === 'MAJOR' || matchedRole?.scopeType === 'PROGRAM') {
    return {
      badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotStyle: 'bg-emerald-500',
    };
  }
  return {
    badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
    dotStyle: 'bg-slate-400',
  };
}

interface UsersTableProps {
  canUpdateUser: boolean;
  isFetching: boolean;
  isLoading: boolean;
  itemsCount: number;
  limit: number;
  onEditUser: (user: User) => void;
  onLimitChange: (limit: number) => void;
  onPageChange: (page: number) => void;
  onSort: (field: UserSortField) => void;
  page: number;
  pagination?: {
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
    page: number;
    total: number;
    totalPages: number;
  };
  roleLabelMap: Record<string, string>;
  rolesList: readonly RoleItem[];
  sortDirection: 'asc' | 'desc';
  sortField: UserSortField;
  sortedItems: User[];
}

export function UsersTable({
  canUpdateUser,
  isFetching,
  isLoading,
  itemsCount,
  limit,
  onEditUser,
  onLimitChange,
  onPageChange,
  onSort,
  page,
  pagination,
  roleLabelMap,
  rolesList,
  sortDirection,
  sortField,
  sortedItems,
}: UsersTableProps) {
  const renderSortIcon = (field: UserSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      <div className="relative flex min-h-[240px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="min-h-0 flex-1 overflow-auto">
          <table aria-busy={isFetching} className="w-full min-w-[860px] text-left text-sm">
            <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold whitespace-nowrap backdrop-blur-xs sm:text-sm">
              <tr>
                <th className="px-6 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('code')}
                    className="group inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors"
                  >
                    <span>Mã định danh</span>
                    {renderSortIcon('code')}
                  </button>
                </th>
                <th className="px-6 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('name')}
                    className="group inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors"
                  >
                    <span>Người dùng</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="px-6 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('role')}
                    className="group inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors"
                  >
                    <span>Vai trò</span>
                    {renderSortIcon('role')}
                  </button>
                </th>
                <th className="px-6 py-2.5 whitespace-nowrap">Phạm vi gán</th>
                <th className="px-6 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('status')}
                    className="group inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors"
                  >
                    <span>Trạng thái</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-6 py-2.5 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && itemsCount === 0 ? (
                <TableRowsSkeleton columns={6} rows={limit} />
              ) : itemsCount === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <EmptyState
                      icon={<Users className="size-6" />}
                      title="Không tìm thấy tài khoản"
                      description="Thử thay đổi bộ lọc tìm kiếm hoặc tạo tài khoản mới."
                    />
                  </td>
                </tr>
              ) : (
                sortedItems.map((item) => {
                  const roleConfig = getRoleBadgeStyle(item.role, rolesList);
                  const scopes: string[] = [
                    ...(item.facultyCodes?.map((f) => `Khoa ${f}`) ?? []),
                    ...(item.majorCodes?.map((m) => `Ngành ${m}`) ?? []),
                    ...(item.programIds?.length ? [`${item.programIds.length} CT KSTN`] : []),
                  ];

                  return (
                    <tr key={item.id} className="bg-surface">
                      <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {item.institutionalCode}
                        </span>
                      </td>

                      <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">{item.email}</div>
                      </td>

                      <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shadow-2xs ${roleConfig.badgeStyle}`}
                        >
                          <span
                            className={`mr-1.5 size-1.5 shrink-0 rounded-full ${roleConfig.dotStyle}`}
                          />
                          {roleLabelMap[item.role] ?? ROLE_LABELS[item.role] ?? item.role}
                        </span>
                      </td>

                      <td className="px-6 py-3.5 align-middle">
                        {scopes.length === 0 ? (
                          <span className="text-xs whitespace-nowrap text-slate-400 italic">
                            Toàn trường
                          </span>
                        ) : scopes.length === 1 ? (
                          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-slate-700">
                            {scopes[0]}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {scopes[0]}
                            </span>
                            <span
                              className="inline-flex cursor-help items-center rounded-md border border-blue-200/80 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700"
                              title={scopes.join(', ')}
                            >
                              +{scopes.length - 1}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-3.5 align-middle whitespace-nowrap">
                        {item.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-700">
                            <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-slate-600">
                            <span className="size-1.5 shrink-0 rounded-full bg-slate-400" />
                            Đã khóa
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-3.5 text-right align-middle whitespace-nowrap">
                        {canUpdateUser ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onEditUser(item)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          >
                            <Edit2 className="size-3.5" />
                            <span>Sửa</span>
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Không có quyền</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pagination && pagination.total > 0 && (
        <div className="mt-2 shrink-0 pt-1">
          <Pagination
            page={page}
            totalPages={Math.max(1, pagination.totalPages)}
            totalItems={pagination.total}
            hasPreviousPage={pagination.hasPreviousPage}
            hasNextPage={pagination.hasNextPage}
            onPageChange={onPageChange}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={onLimitChange}
            disabled={isFetching}
            itemLabel="tài khoản"
            variant="default"
          />
        </div>
      )}
    </div>
  );
}
