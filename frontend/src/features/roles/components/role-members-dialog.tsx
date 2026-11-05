'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Building2, ChevronLeft, ChevronRight, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

import { roleMembersQueryOptions } from '../hooks/roles.queries';
import type { RoleItem } from '../types/roles.types';

interface RoleMembersDialogProps {
  isOpen: boolean;
  onClose: () => void;
  role: RoleItem | null;
}

export function RoleMembersDialog({ isOpen, onClose, role }: RoleMembersDialogProps) {
  const [page, setPage] = useState(1);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const membersQuery = useQuery({
    ...roleMembersQueryOptions(role?.code ?? '', page),
    enabled: isOpen && Boolean(role?.code),
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !role) {
    return null;
  }

  const data = membersQuery.data;
  const members = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div
      className="bg-overlay fixed inset-0 z-50 grid place-items-center p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="role-members-title"
        aria-modal="true"
        className="bg-surface border-line flex max-h-[min(82dvh,640px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border shadow-lg"
        role="dialog"
      >
        <header className="border-line flex items-center justify-between gap-4 border-b px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-lg">
              <Users className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="role-members-title" className="text-fg text-base font-semibold">
                Thành viên
              </h2>
              <p className="text-fg-muted mt-0.5 truncate text-sm">{role.name}</p>
            </div>
          </div>
          <Button
            ref={closeButtonRef}
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Đóng danh sách thành viên"
          >
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {membersQuery.isLoading ? (
            <div aria-live="polite" className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="bg-surface-2 h-16 animate-pulse rounded-lg" />
              ))}
            </div>
          ) : membersQuery.isError ? (
            <div className="bg-danger-soft/40 text-danger rounded-lg p-4 text-sm" role="alert">
              <div className="flex items-center gap-3">
                <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Không thể tải danh sách thành viên</p>
                  <button
                    type="button"
                    className="mt-1 font-semibold underline underline-offset-4"
                    onClick={() => void membersQuery.refetch()}
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            </div>
          ) : members.length === 0 ? (
            <div className="text-fg-muted grid min-h-40 place-items-center p-6 text-center text-sm">
              Chưa có tài khoản nào trong phạm vi quản lý được gán vai trò này.
            </div>
          ) : (
            <ul className="divide-line divide-y" aria-label="Danh sách thành viên">
              {members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-fg truncate text-sm font-semibold">{member.name}</p>
                    <p className="text-fg-muted mt-0.5 truncate text-xs">{member.email}</p>
                    <div className="text-fg-subtle mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                      <span className="text-fg-muted font-mono">{member.institutionalCode}</span>
                      {(member.facultyCodes.length > 0 || member.majorCodes.length > 0) && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="size-3" aria-hidden="true" />
                          {[...member.facultyCodes, ...member.majorCodes].join(' · ')}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                      member.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-surface-2 text-fg-muted'
                    }`}
                  >
                    {member.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pagination && pagination.total > 0 && (
          <footer className="border-line flex items-center justify-between gap-3 border-t px-5 py-3">
            <p className="text-fg-muted text-xs">
              <span className="text-fg font-semibold tabular-nums">{pagination.total}</span> thành
              viên
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Trang thành viên trước"
                disabled={!pagination.hasPreviousPage || membersQuery.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-fg-muted min-w-14 text-center text-xs font-semibold tabular-nums">
                {pagination.page} / {Math.max(1, pagination.totalPages)}
              </span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Trang thành viên sau"
                disabled={!pagination.hasNextPage || membersQuery.isFetching}
                onClick={() => setPage((current) => current + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}
