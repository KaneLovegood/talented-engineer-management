'use client';

import {
  ChevronDown,
  Copy,
  Edit2,
  MoreVertical,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { type DrivePillTab, DrivePillTabs } from '@/components/ui/drive-toolbar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';

import type { RoleDetail, RoleItem } from '../types/roles.types';
import { getRoleScopeBadge } from './permission-matrix-meta';

export type MobileRoleScopeFilter = 'ALL_ROLES' | 'ALL' | 'FACULTY' | 'MAJOR' | 'OWN';

interface MobileRoleSwitcherProps {
  canCreateRole: boolean;
  canDeleteRole: boolean;
  canEditCurrentRole: boolean;
  dirtyRoleCodes: ReadonlySet<string>;
  isLoading: boolean;
  isOwnRole: boolean;
  onCloneRole: () => void;
  onCreateRole: () => void;
  onDeleteRole: () => void;
  onEditRole: () => void;
  onOpenMembers: () => void;
  onScopeFilterChange: (scope: MobileRoleScopeFilter) => void;
  onSelectRole: (roleCode: string) => void;
  roleDetail?: RoleDetail | null;
  roles: RoleItem[];
  scopeFilter: MobileRoleScopeFilter;
  scopeTabs: Array<DrivePillTab<MobileRoleScopeFilter>>;
  selectedRoleCode: string;
}

export function MobileRoleSwitcher({
  canCreateRole,
  canDeleteRole,
  canEditCurrentRole,
  dirtyRoleCodes,
  isLoading,
  isOwnRole,
  onCloneRole,
  onCreateRole,
  onDeleteRole,
  onEditRole,
  onOpenMembers,
  onScopeFilterChange,
  onSelectRole,
  roleDetail,
  roles,
  scopeFilter,
  scopeTabs,
  selectedRoleCode,
}: MobileRoleSwitcherProps) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const activeChipRef = useRef<HTMLButtonElement | null>(null);

  const selectedRole = useMemo(
    () => roles.find((r) => r.code === selectedRoleCode) ?? roles[0] ?? null,
    [roles, selectedRoleCode],
  );
  const activeScopeBadge = getRoleScopeBadge(roleDetail?.scopeType ?? selectedRole?.scopeType);
  const canShowActionsMenu =
    canCreateRole ||
    (Boolean(roleDetail) &&
      (canEditCurrentRole || (canDeleteRole && !roleDetail?.isSystem && !isOwnRole)));

  const sheetRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return roles;
    }
    return roles.filter(
      (role) => role.name.toLowerCase().includes(q) || role.code.toLowerCase().includes(q),
    );
  }, [roles, searchQuery]);

  // Keep selected chip centered in the horizontal quick-switch rail.
  useEffect(() => {
    activeChipRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [selectedRoleCode]);

  // Lock body scroll and listen for Escape while the role picker sheet is open.
  useEffect(() => {
    if (!isSheetOpen) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isSheetOpen]);

  const handlePickRole = (roleCode: string) => {
    onSelectRole(roleCode);
    setIsSheetOpen(false);
  };

  return (
    <>
      {/* Sticky mobile role header + 1-tap horizontal role switcher */}
      <div className="bg-bg/95 border-line sticky top-16 z-30 -mx-4 border-b px-4 pt-2 pb-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
        {/* Top Row: Active role selector trigger + Members + Actions */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isSheetOpen}
            className="border-line bg-surface active:bg-surface-2 focus-visible:ring-accent flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left shadow-2xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Shield className="text-accent size-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-fg truncate text-sm font-bold tracking-tight">
                    {isLoading ? 'Đang tải vai trò...' : (selectedRole?.name ?? 'Chọn vai trò')}
                  </span>
                  {dirtyRoleCodes.size > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                      <span className="size-1.5 rounded-full bg-amber-500" />
                      <span className="tabular-nums">{dirtyRoleCodes.size}</span>
                    </span>
                  )}
                </div>
                {activeScopeBadge && (
                  <p className="text-fg-muted truncate text-[11px] leading-tight">
                    Phạm vi: {activeScopeBadge.label}
                  </p>
                )}
              </div>
            </div>
            <ChevronDown className="text-fg-muted size-4 shrink-0" aria-hidden="true" />
          </button>

          {roleDetail && (
            <button
              type="button"
              onClick={onOpenMembers}
              aria-label={`Xem ${roleDetail.userCount} thành viên của vai trò ${roleDetail.name}`}
              className="border-line bg-surface text-fg active:bg-surface-2 focus-visible:ring-accent inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shadow-2xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Users className="text-fg-subtle size-4" aria-hidden="true" />
              <span className="font-bold tabular-nums">{roleDetail.userCount}</span>
            </button>
          )}

          {canShowActionsMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                aria-label="Tùy chọn vai trò"
                className="border-line bg-surface text-fg-muted active:bg-surface-2 focus-visible:ring-accent grid size-11 shrink-0 place-items-center rounded-xl border shadow-2xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <MoreVertical className="size-4.5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {canCreateRole && (
                  <DropdownMenuItem onClick={onCreateRole} className="min-h-10">
                    <Plus className="text-accent size-4" />
                    <span className="text-accent font-semibold">Tạo vai trò mới</span>
                  </DropdownMenuItem>
                )}
                {canEditCurrentRole && roleDetail && (
                  <DropdownMenuItem onClick={onEditRole} className="min-h-10">
                    <Edit2 className="text-fg-subtle size-4" />
                    <span>Chỉnh sửa thông tin</span>
                  </DropdownMenuItem>
                )}
                {canCreateRole && roleDetail && (
                  <DropdownMenuItem onClick={onCloneRole} className="min-h-10">
                    <Copy className="text-fg-subtle size-4" />
                    <span>Nhân bản vai trò</span>
                  </DropdownMenuItem>
                )}
                {canDeleteRole && roleDetail && !roleDetail.isSystem && !isOwnRole && (
                  <DropdownMenuItem destructive onClick={onDeleteRole} className="min-h-10">
                    <Trash2 className="size-4" />
                    <span>Xóa vai trò</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Row 2: 1-tap horizontal role switcher rail */}
        <div
          role="tablist"
          aria-label="Chuyển nhanh vai trò"
          className="no-scrollbar mt-2 flex snap-x items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {isLoading ? (
            <>
              <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
              <Skeleton className="h-9 w-32 shrink-0 rounded-full" />
              <Skeleton className="h-9 w-24 shrink-0 rounded-full" />
            </>
          ) : (
            roles.map((role) => {
              const isSelected = role.code === selectedRoleCode;
              const isRoleDirty = dirtyRoleCodes.has(role.code);
              let chipToneClass = 'border-line bg-surface text-fg-muted active:bg-surface-2';
              if (isSelected) {
                chipToneClass = 'border-accent bg-accent text-accent-on shadow-2xs';
              } else if (isRoleDirty) {
                chipToneClass =
                  'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-200';
              }

              return (
                <button
                  key={role.code}
                  ref={isSelected ? activeChipRef : null}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectRole(role.code)}
                  className={`focus-visible:ring-accent inline-flex min-h-9 shrink-0 snap-center items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none ${chipToneClass}`}
                >
                  {isRoleDirty && (
                    <span
                      aria-label="Có thay đổi chưa lưu"
                      className={`size-1.5 shrink-0 rounded-full ${
                        isSelected ? 'bg-amber-300' : 'bg-amber-500'
                      }`}
                    />
                  )}
                  <span>{role.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet Role Picker */}
      {isSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-role-sheet-title"
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
        >
          {/* Backdrop */}
          <button
            type="button"
            aria-label="Đóng danh sách vai trò"
            onClick={() => setIsSheetOpen(false)}
            className="animate-in fade-in fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] duration-150"
          />

          {/* Sheet Surface */}
          <div className="animate-in slide-in-from-bottom-6 bg-surface border-line relative z-10 flex max-h-[82dvh] flex-col rounded-t-3xl border-t shadow-2xl duration-200">
            {/* Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="bg-line-strong h-1 w-10 rounded-full" aria-hidden="true" />
            </div>

            {/* Sheet Header */}
            <div className="border-line flex items-center justify-between gap-2 border-b px-4 pt-1 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="text-accent size-4.5" aria-hidden="true" />
                <h2 id="mobile-role-sheet-title" className="text-fg text-base font-bold">
                  Chọn vai trò ({roles.length})
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {canCreateRole && (
                  <Button
                    type="button"
                    size="sm"
                    variant="drive-primary"
                    shape="pill"
                    onClick={() => {
                      setIsSheetOpen(false);
                      onCreateRole();
                    }}
                    className="h-9 gap-1 px-3 text-xs font-semibold"
                  >
                    <Plus className="size-3.5" />
                    <span>Tạo mới</span>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSheetOpen(false)}
                  aria-label="Đóng"
                  className="text-fg-muted active:bg-surface-2 grid size-9 place-items-center rounded-full"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Scope filter & Search */}
            <div className="border-line space-y-2.5 border-b px-4 py-3">
              <DrivePillTabs
                ariaLabel="Lọc phạm vi vai trò"
                items={scopeTabs}
                value={scopeFilter}
                onChange={onScopeFilterChange}
              />

              <div className="relative">
                <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã vai trò..."
                  aria-label="Tìm vai trò"
                  className="border-line bg-bg text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-11 w-full rounded-full border pr-10 pl-10 text-base transition-colors focus:ring-2 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa tìm vai trò"
                    className="text-fg-subtle absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Role List */}
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {sheetRoles.length === 0 ? (
                <div className="text-fg-muted flex flex-col items-center justify-center py-10 text-center text-xs">
                  <Shield className="text-fg-subtle/50 mb-2 size-8 stroke-[1.5]" />
                  <p className="font-semibold">Không tìm thấy vai trò phù hợp</p>
                </div>
              ) : (
                sheetRoles.map((role) => {
                  const isSelected = role.code === selectedRoleCode;
                  const isRoleDirty = dirtyRoleCodes.has(role.code);
                  const scopeBadge = getRoleScopeBadge(role.scopeType);
                  let rowToneClass = 'border-line bg-surface active:bg-surface-2';
                  if (isSelected) {
                    rowToneClass = 'border-accent bg-accent-soft/30 ring-accent/25 ring-1';
                  } else if (isRoleDirty) {
                    rowToneClass =
                      'border-amber-300/80 bg-amber-50/40 dark:border-amber-700/60 dark:bg-amber-950/25';
                  }

                  return (
                    <button
                      key={role.code}
                      type="button"
                      onClick={() => handlePickRole(role.code)}
                      className={`focus-visible:ring-accent flex min-h-14 w-full flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${rowToneClass}`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`min-w-0 truncate text-sm font-semibold ${
                            isSelected ? 'text-accent font-bold' : 'text-fg'
                          }`}
                        >
                          {role.name}
                        </span>
                        {scopeBadge && (
                          <span
                            className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${scopeBadge.className}`}
                          >
                            {scopeBadge.label}
                          </span>
                        )}
                        {isRoleDirty && (
                          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                            <span className="size-1.5 rounded-full bg-amber-500" />
                            <span>Chưa lưu</span>
                          </span>
                        )}
                      </div>
                      <p className="text-fg-muted line-clamp-2 text-xs leading-relaxed">
                        {role.description || 'Chưa có mô tả.'}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
