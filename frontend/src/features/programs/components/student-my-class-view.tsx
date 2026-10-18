'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  GraduationCap,
  Info,
  Mail,
  MapPin,
  Phone,
  Search,
  Users,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { ListSkeleton, Skeleton } from '@/components/ui/skeleton';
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

export function StudentMyClassView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');

  const myClassQuery = useQuery(myClassQueryOptions(isStudent));

  const enrolledProgram = myClassQuery.data?.program ?? null;
  const myClass = myClassQuery.data?.class ?? null;

  const membersQuery = useQuery(
    myClassMembersQueryOptions(
      { limit: PAGE_SIZE, page, q: submittedSearch },
      isStudent && Boolean(myClass),
    ),
  );

  if (!isStudent) {
    return <AccessDeniedView />;
  }

  if (myClassQuery.isLoading) {
    return (
      <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-44" />
              <Skeleton className="h-3.5 w-72 opacity-70" />
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-60 opacity-70" />
            </div>
            <Skeleton className="h-9 w-64 rounded-lg" />
          </div>
          <ListSkeleton count={6} label="Đang tải thông tin lớp của bạn..." />
        </div>
      </main>
    );
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  }

  const items = membersQuery.data?.items ?? [];
  const pagination = membersQuery.data?.pagination;

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={UsersRound}
          title="Lớp học của tôi"
          subtitle="Thông tin lớp sinh hoạt KSTN và danh sách bạn cùng lớp"
        />

        {/* Class Enrollment Status Section */}
        {myClass && enrolledProgram ? (
          <div className="space-y-6">
            {/* Class Header and Search */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{myClass.name}</h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Chương trình:{' '}
                  <strong className="font-semibold text-slate-800">{enrolledProgram.name}</strong> •
                  Khóa{' '}
                  <strong className="font-semibold text-slate-800">
                    {enrolledProgram.entryCohortCode}
                  </strong>
                  {pagination?.total !== undefined ? (
                    <span>
                      {' '}
                      • <strong className="font-semibold text-slate-800">
                        {pagination.total}
                      </strong>{' '}
                      thành viên
                    </span>
                  ) : null}
                </p>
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
                  className="focus:border-accent h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:outline-none sm:w-64"
                />
                <Button
                  type="submit"
                  variant="outline"
                  className="h-9 shrink-0 gap-1.5 px-3.5 text-xs font-semibold"
                >
                  <Search className="size-3.5" /> Tìm kiếm
                </Button>
              </form>
            </div>

            {/* Classmates List */}
            {membersQuery.isLoading ? (
              <ListSkeleton count={5} label="Đang tải danh sách bạn cùng lớp..." />
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <Users className="mx-auto size-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  Không tìm thấy thành viên
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                <ul className="divide-y divide-slate-100">
                  {items.map((member) => {
                    const formattedDob = formatDate(member.dateOfBirth);

                    return (
                      <li
                        key={member.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <StudentAvatar
                            name={member.name}
                            avatarUrl={member.avatarUrl}
                            size="md"
                          />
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
                            <span
                              className="flex items-center gap-1.5 text-slate-600"
                              title="Nơi sinh"
                            >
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
            )}

            {/* Pagination */}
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
        ) : myClassQuery.data?.removedInfo ? (
          <div className="flex flex-col gap-4 rounded-xl border border-rose-200 bg-rose-50/70 p-5 text-xs text-rose-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 size-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-bold text-rose-900">
                  Bạn đã bị người phụ trách loại khỏi lớp {myClassQuery.data.removedInfo.className}
                </p>
                <p className="mt-1 text-rose-700">
                  Bạn hiện không còn trong danh sách lớp học Kỹ Sư Tài Năng thuộc chương trình{' '}
                  {myClassQuery.data.removedInfo.programName}. Bạn có thể theo dõi và đăng ký lại
                  các đợt xét tuyển đang mở.
                </p>
              </div>
            </div>
            <Link href="/dashboard/cycles">
              <Button
                variant="outline"
                className="shrink-0 border-rose-300 text-xs text-rose-800 hover:bg-rose-100"
              >
                Xem các đợt xét tuyển
              </Button>
            </Link>
          </div>
        ) : enrolledProgram ? (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
            <Info className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold">
                Bạn đã trúng tuyển chương trình {enrolledProgram.name}
              </p>
              <p className="mt-1">
                Hiện tại bạn chưa được xếp vào lớp học cụ thể. Khoa sẽ phân lớp và cập nhật thông
                tin tại đây trong thời gian sớm nhất.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs">
            <GraduationCap className="mx-auto size-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              Chưa có thông tin trúng tuyển chính thức
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Chức năng lớp học KSTN chỉ hiển thị khi bạn đã có kết quả trúng tuyển chính thức từ
              các đợt xét tuyển.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/cycles">
                <Button variant="outline" className="text-xs">
                  Xem các đợt xét tuyển KSTN
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
