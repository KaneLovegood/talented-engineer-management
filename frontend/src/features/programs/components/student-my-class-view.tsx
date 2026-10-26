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
import { StudentMyClassBanner } from '@/features/programs/components/student-my-class-banner';
import {
  myClassMembersQueryOptions,
  myClassQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import { cn } from '@/lib/utils';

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
            {/* Classroom Hero Cover Banner */}
            <StudentMyClassBanner
              className={myClass.name ?? 'Lớp học KSTN'}
              programName={enrolledProgram.name ?? 'Chương trình Kỹ sư Tài năng'}
              cohortCode={enrolledProgram.entryCohortCode ?? ''}
              currentKstnYear={myClassQuery.data?.currentKstnYear}
              totalMembers={pagination?.total}
            />

            {/* Class Members Section */}
            <section aria-labelledby="classmates-list-title" className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="bg-surface-2 text-accent flex size-9 items-center justify-center rounded-xl">
                    <Users aria-hidden="true" className="size-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 id="classmates-list-title" className="text-fg text-base font-bold">
                        Danh sách thành viên lớp
                      </h3>
                      {pagination?.total !== undefined ? (
                        <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                          {pagination.total} thành viên
                        </span>
                      ) : null}
                    </div>
                    <p className="text-fg-muted text-xs">
                      Bạn học cùng sinh hoạt trong {myClass.name}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSearch}
                  className="flex flex-col gap-2 sm:flex-row sm:items-center"
                  role="search"
                >
                  <div className="relative w-full sm:w-64">
                    <Search
                      aria-hidden="true"
                      className="text-fg-subtle pointer-events-none absolute top-2.5 left-3 size-4"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm theo tên hoặc mã sinh viên..."
                      aria-label="Tìm bạn cùng lớp"
                      className="border-line bg-surface focus:border-accent text-fg h-9 w-full rounded-lg border pr-3 pl-9 text-xs focus:outline-none"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    className="h-9 shrink-0 gap-1.5 px-3.5 text-xs font-semibold"
                  >
                    Tìm kiếm
                  </Button>
                </form>
              </div>

              {/* Classmates Cards */}
              {membersQuery.isLoading ? (
                <ListSkeleton count={5} label="Đang tải danh sách bạn cùng lớp..." />
              ) : items.length === 0 ? (
                <div className="border-line bg-surface rounded-2xl border border-dashed p-8 text-center">
                  <Users aria-hidden="true" className="text-fg-muted mx-auto size-8" />
                  <p className="text-fg mt-2 text-sm font-semibold">
                    Không tìm thấy thành viên phù hợp
                  </p>
                  <p className="text-fg-muted mt-1 text-xs">
                    Thử tìm kiếm với tên hoặc mã số sinh viên khác.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((member) => {
                    const formattedDob = formatDate(member.dateOfBirth);
                    const isCurrentUser = Boolean(
                      (user?.institutionalCode && member.studentCode === user.institutionalCode) ||
                      (user?.email && member.institutionalEmail === user.email) ||
                      (user?.id && member.id === user.id),
                    );

                    return (
                      <article
                        key={member.id}
                        className={cn(
                          'flex flex-col gap-3.5 rounded-2xl border p-4 transition-all duration-150 sm:flex-row sm:items-center sm:justify-between sm:p-5',
                          isCurrentUser
                            ? 'border-accent/40 bg-accent/[0.04] ring-accent/20 shadow-xs ring-1'
                            : 'border-line bg-surface hover:border-line-strong/60 hover:shadow-xs',
                        )}
                      >
                        {/* Left: Avatar & Identity */}
                        <div className="flex min-w-0 items-center gap-3.5">
                          <div className="relative shrink-0">
                            <StudentAvatar
                              name={member.name}
                              avatarUrl={member.avatarUrl}
                              size="md"
                            />
                            {isCurrentUser && (
                              <span
                                title="Đây là bạn"
                                className="border-surface bg-accent text-accent-on absolute -right-1 -bottom-1 rounded-full border px-1 text-[9px] font-bold tracking-tight uppercase"
                              >
                                Bạn
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-fg truncate text-sm font-bold sm:text-base">
                                {member.name}
                              </h4>
                              {isCurrentUser && (
                                <span className="bg-accent-soft text-accent inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold">
                                  Tôi
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="border-line bg-surface-2 text-fg-muted rounded-md border px-2 py-0.5 font-mono font-medium">
                                {member.studentCode}
                              </span>
                              {member.className ? (
                                <span className="border-line bg-surface-2 text-fg rounded-md border px-2 py-0.5 font-medium">
                                  Lớp HP: {member.className}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Right: Contact & Personal Info Chips */}
                        <div className="flex flex-wrap items-center gap-2 text-xs sm:justify-end">
                          {member.institutionalEmail ? (
                            <a
                              href={`mailto:${member.institutionalEmail}`}
                              className="border-line bg-surface-2/60 text-fg-muted hover:text-accent hover:border-accent/30 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors"
                              title="Gửi email"
                            >
                              <Mail aria-hidden="true" className="text-accent size-3.5 shrink-0" />
                              <span className="max-w-48 truncate">{member.institutionalEmail}</span>
                            </a>
                          ) : null}
                          {member.phone ? (
                            <a
                              href={`tel:${member.phone}`}
                              className="border-line bg-surface-2/60 text-fg-muted hover:text-accent hover:border-accent/30 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors"
                              title="Gọi điện"
                            >
                              <Phone aria-hidden="true" className="text-accent size-3.5 shrink-0" />
                              <span>{member.phone}</span>
                            </a>
                          ) : null}
                          {formattedDob ? (
                            <span
                              className="border-line bg-surface-2/60 text-fg-muted inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                              title="Ngày sinh"
                            >
                              <Calendar
                                aria-hidden="true"
                                className="text-fg-subtle size-3.5 shrink-0"
                              />
                              <span>{formattedDob}</span>
                            </span>
                          ) : null}
                          {member.placeOfBirth ? (
                            <span
                              className="border-line bg-surface-2/60 text-fg-muted inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                              title="Quê quán"
                            >
                              <MapPin
                                aria-hidden="true"
                                className="text-fg-subtle size-3.5 shrink-0"
                              />
                              <span className="max-w-32 truncate">{member.placeOfBirth}</span>
                            </span>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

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
