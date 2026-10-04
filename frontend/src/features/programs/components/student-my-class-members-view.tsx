'use client';

import { useQuery } from '@tanstack/react-query';
import { Calendar, Mail, MapPin, Phone, Search, Users, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import {
  myClassMembersQueryOptions,
  myClassQueryOptions,
} from '@/features/programs/hooks/programs.queries';

const PAGE_SIZE = 20;

function formatDate(iso?: string | null) {
  if (!iso) {
    return null;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return d.toLocaleDateString('vi-VN');
}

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
        ) : null}

        {myClass && items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Users className="mx-auto size-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">Không tìm thấy thành viên</p>
          </div>
        ) : null}

        {myClass && items.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <ul className="divide-y divide-slate-100">
              {items.map((member) => {
                const isCurrentUser = member.id === user?.id;
                const formattedDob = formatDate(member.dateOfBirth);

                return (
                  <li
                    key={member.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar name={member.name} avatarUrl={member.avatarUrl} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {member.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                          <span className="font-mono">{member.studentCode}</span>
                          {member.className ? (
                            <span>
                              • Lớp HP:{' '}
                              <strong className="font-medium text-slate-700">
                                {member.className}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 sm:justify-end">
                      {member.institutionalEmail ? (
                        <span
                          className="flex items-center gap-1.5 text-slate-600"
                          title="Email trường"
                        >
                          <Mail className="size-3.5 shrink-0 text-slate-400" />
                          <span className="max-w-56 truncate">{member.institutionalEmail}</span>
                        </span>
                      ) : null}
                      {member.phone ? (
                        <span
                          className="flex items-center gap-1.5 text-slate-600"
                          title="Số điện thoại"
                        >
                          <Phone className="size-3.5 shrink-0 text-slate-400" />
                          <span>{member.phone}</span>
                        </span>
                      ) : null}
                      {formattedDob ? (
                        <span
                          className="flex items-center gap-1.5 text-slate-600"
                          title="Ngày sinh"
                        >
                          <Calendar className="size-3.5 shrink-0 text-slate-400" />
                          <span>{formattedDob}</span>
                        </span>
                      ) : null}
                      {member.placeOfBirth ? (
                        <span className="flex items-center gap-1.5 text-slate-600" title="Nơi sinh">
                          <MapPin className="size-3.5 shrink-0 text-slate-400" />
                          <span className="max-w-36 truncate">{member.placeOfBirth}</span>
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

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
