'use client';

import { useQuery } from '@tanstack/react-query';
import { Search, Users, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  myClassMembersQueryOptions,
  myClassQueryOptions,
} from '@/features/programs/hooks/programs.queries';

const PAGE_SIZE = 20;

export function StudentMyClassMembersView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');

  const myClassQuery = useQuery(myClassQueryOptions(isStudent));
  const membersQuery = useQuery(
    myClassMembersQueryOptions({ limit: PAGE_SIZE, page, q: submittedSearch }, isStudent),
  );

  if (!isStudent) {
    return <AccessDeniedView />;
  }

  if (myClassQuery.isLoading || membersQuery.isLoading) {
    return (
      <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <CardGridSkeleton count={3} label="Đang tải danh sách bạn cùng lớp..." />
        </div>
      </main>
    );
  }

  const myClass = myClassQuery.data?.class ?? null;
  const items = membersQuery.data?.items ?? [];
  const pagination = membersQuery.data?.pagination;

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-accent flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
              <UsersRound className="text-accent size-7 shrink-0 sm:size-8" />
              <span>Bạn cùng lớp{myClass ? ` • ${myClass.name}` : ''}</span>
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Chỉ hiển thị các thông tin mà bạn cùng lớp đã công khai
            </p>
          </div>
          <Link href="/dashboard/my-class">
            <Button variant="outline" className="border-slate-300 text-xs text-slate-700">
              Quay lại lớp của tôi
            </Button>
          </Link>
        </div>

        <form
          onSubmit={handleSearch}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
          role="search"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc mã sinh viên..."
            aria-label="Tìm bạn cùng lớp"
            className="focus:border-accent h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:outline-none sm:max-w-sm"
          />
          <Button
            type="submit"
            variant="outline"
            className="h-10 shrink-0 gap-1.5 px-4 text-xs font-semibold"
          >
            <Search className="size-3.5" /> Tìm kiếm
          </Button>
        </form>

        {!myClass ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Users className="mx-auto size-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              Bạn chưa được xếp vào lớp học cụ thể
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Users className="mx-auto size-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">Không tìm thấy thành viên</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <ul className="divide-y divide-slate-100">
              {items.map((member) => (
                <li key={member.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                    {member.name?.charAt(0) ?? '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{member.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{member.studentCode}</p>
                  </div>
                  {member.institutionalEmail ? (
                    <p className="hidden max-w-52 truncate text-xs text-slate-500 sm:block">
                      {member.institutionalEmail}
                    </p>
                  ) : null}
                  {member.phone ? (
                    <p className="hidden text-xs text-slate-500 md:block">{member.phone}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}

        {pagination && pagination.totalPages > 1 ? (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <p>
              Trang {pagination.page} / {pagination.totalPages} • {pagination.total} thành viên
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 px-4 text-xs"
              >
                Trang trước
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="h-9 px-4 text-xs"
              >
                Trang sau
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
