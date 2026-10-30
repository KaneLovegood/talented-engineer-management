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
    setPage(1);
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, role?.code]);

  if (!isOpen || !role) {
    return null;
  }

  const data = membersQuery.data;
  const members = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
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
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl"
        role="dialog"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id="role-members-title" className="text-lg font-semibold text-slate-950">
              Thành viên của vai trò
            </h2>
            <p className="mt-1 truncate text-sm text-slate-600">{role.name}</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách thành viên"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:outline-none"
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {membersQuery.isLoading ? (
            <div aria-live="polite" className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : membersQuery.isError ? (
            <div className="rounded-lg bg-rose-50 p-4 text-sm text-rose-900" role="alert">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="font-semibold">Không thể tải danh sách thành viên</p>
                  <button
                    type="button"
                    className="mt-2 font-semibold underline underline-offset-4"
                    onClick={() => void membersQuery.refetch()}
                  >
                    Thử lại
                  </button>
                </div>
              </div>
            </div>
          ) : members.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-xl bg-slate-50 p-8 text-center">
              <div>
                <Users className="mx-auto size-7 text-slate-500" />
                <p className="mt-3 font-semibold text-slate-900">Chưa có thành viên</p>
                <p className="mt-1 text-sm text-slate-600">
                  Chưa có tài khoản nào trong phạm vi quản lý được gán vai trò này.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100" aria-label="Danh sách thành viên">
              {members.map((member) => (
                <li key={member.id} className="py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-950">{member.name}</p>
                      <p className="mt-0.5 truncate text-sm text-slate-600">{member.email}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${
                        member.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {member.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-800">
                      {member.institutionalCode}
                    </span>
                    {(member.facultyCodes.length > 0 || member.majorCodes.length > 0) && (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="size-3.5" />
                        {[...member.facultyCodes, ...member.majorCodes].join(' · ')}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pagination && pagination.total > 0 && (
          <footer className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900 tabular-nums">{pagination.total}</span>{' '}
              thành viên trong phạm vi
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label="Trang thành viên trước"
                disabled={!pagination.hasPreviousPage || membersQuery.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-16 text-center text-xs font-semibold text-slate-700 tabular-nums">
                {pagination.page} / {Math.max(1, pagination.totalPages)}
              </span>
              <Button
                type="button"
                size="sm"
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
