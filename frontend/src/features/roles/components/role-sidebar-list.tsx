'use client';

import { Plus, Search, Shield, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import type { RoleItem } from '../types/roles.types';
import { getRoleScopeBadge } from './permission-matrix-meta';

interface RoleSidebarListProps {
  canCreateRole: boolean;
  isLoading: boolean;
  onCreateRoleClick: () => void;
  onSelectRole: (roleCode: string) => void;
  roles: RoleItem[];
  selectedRoleCode: string;
}

export function RoleSidebarList({
  roles,
  selectedRoleCode,
  onSelectRole,
  isLoading,
  canCreateRole,
  onCreateRoleClick,
}: RoleSidebarListProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRoles = useMemo(() => {
    return roles.filter((role) => {
      // Search query
      if (!searchQuery.trim()) {
        return true;
      }
      const query = searchQuery.toLowerCase().trim();
      return role.name.toLowerCase().includes(query) || role.code.toLowerCase().includes(query);
    });
  }, [roles, searchQuery]);

  const renderRoleList = () => {
    if (isLoading) {
      return (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      );
    }

    if (filteredRoles.length === 0) {
      return (
        <div className="text-fg-muted flex flex-col items-center justify-center py-8 text-center text-xs">
          <Shield className="text-fg-subtle/50 mb-2 size-8 stroke-[1.5]" />
          <p className="font-medium">Không tìm thấy vai trò phù hợp</p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-accent mt-1.5 font-semibold hover:underline"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      );
    }

    return filteredRoles.map((role) => {
      const isSelected = role.code === selectedRoleCode;
      const scopeBadge = getRoleScopeBadge(role.scopeType);

      return (
        <button
          key={role.code}
          type="button"
          onClick={() => onSelectRole(role.code)}
          className={`group focus-visible:ring-accent relative flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition-[background-color,border-color,color,box-shadow] focus-visible:ring-2 focus-visible:outline-none ${
            isSelected
              ? 'border-accent bg-accent-soft/25 text-fg ring-accent/30 shadow-2xs ring-1'
              : 'border-line bg-surface hover:bg-surface-2/70 text-fg hover:border-slate-300'
          }`}
        >
          {/* Active marker line */}
          {isSelected && (
            <span className="bg-accent absolute top-3 bottom-3 left-0 w-1 rounded-r-full" />
          )}

          <div className="flex items-start gap-2">
            <span
              className={`line-clamp-1 text-xs font-semibold tracking-tight ${
                isSelected ? 'text-accent font-bold' : 'text-fg'
              }`}
            >
              {role.name}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
            {scopeBadge && (
              <span
                className={`py-0.2 inline-flex items-center rounded border px-1.5 text-[10px] font-medium ${scopeBadge.className}`}
              >
                {scopeBadge.label}
              </span>
            )}
          </div>
          <p className="text-fg-muted line-clamp-2 text-[11px] leading-normal">
            {role.description || 'Chưa có mô tả.'}
          </p>
        </button>
      );
    });
  };

  return (
    <aside className="border-line bg-surface flex flex-col rounded-xl border shadow-xs">
      {/* Header */}
      <div className="border-line flex items-center justify-between border-b p-4">
        <div className="flex items-center gap-2">
          <Shield className="text-accent size-4.5" />
          <h2 className="text-fg text-sm font-semibold tracking-tight">Vai trò người dùng</h2>
        </div>

        {canCreateRole && (
          <Button
            type="button"
            size="sm"
            onClick={onCreateRoleClick}
            aria-label="Tạo vai trò mới"
            className="bg-accent hover:bg-accent-strong flex h-7.5 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-white shadow-2xs transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Thêm</span>
          </Button>
        )}
      </div>

      {/* Search & Filter */}
      <div className="space-y-3 p-3.5">
        <div className="relative">
          <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc mã vai trò..."
            className="border-line bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-9 w-full rounded-lg border pr-8 pl-9 text-xs transition-colors focus:ring-2 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-fg-subtle hover:text-fg absolute top-1/2 right-2.5 -translate-y-1/2 p-0.5"
              aria-label="Xóa nội dung tìm kiếm"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Role list items */}
      <div className="max-h-[580px] flex-1 space-y-1.5 overflow-y-auto px-3.5 pb-3.5">
        {renderRoleList()}
      </div>
    </aside>
  );
}
