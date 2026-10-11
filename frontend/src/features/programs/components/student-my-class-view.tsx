'use client';

import { useQuery } from '@tanstack/react-query';
import { ExternalLink, GraduationCap, Info, Users, UsersRound } from 'lucide-react';
import Link from 'next/link';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { myClassQueryOptions } from '@/features/programs/hooks/programs.queries';

export function StudentMyClassView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  const myClassQuery = useQuery(myClassQueryOptions(isStudent));

  const enrolledProgram = myClassQuery.data?.program ?? null;
  const myClass = myClassQuery.data?.class ?? null;

  if (!isStudent) {
    return <AccessDeniedView />;
  }

  if (myClassQuery.isLoading) {
    return (
      <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <CardGridSkeleton count={1} label="Đang tải thông tin lớp của bạn..." />
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={UsersRound}
          title="Lớp học của tôi"
          subtitle="Thông tin lớp sinh hoạt KSTN, ban cán sự và chương trình đào tạo"
          actions={
            myClass ? (
              <Link href="/dashboard/my-class/members">
                <Button
                  variant="outline"
                  className="h-8 gap-1.5 border-slate-300 px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                >
                  <Users className="size-3.5" />
                  <span>Bạn cùng lớp</span>
                </Button>
              </Link>
            ) : null
          }
        />

        {/* Class Enrollment Status Section */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="text-accent size-5" />
            Thông tin lớp sinh hoạt KSTN
          </h2>

          {myClass && enrolledProgram ? (
            <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{myClass.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Chương trình: <strong>{enrolledProgram.name}</strong> • Khóa{' '}
                    <strong>{enrolledProgram.entryCohortCode}</strong>
                  </p>
                </div>

                <Link href="/dashboard/my-class/members">
                  <Button
                    type="button"
                    className="bg-accent hover:bg-accent-strong shrink-0 text-xs text-white"
                  >
                    <ExternalLink className="mr-1.5 size-3.5" /> Xem lớp
                  </Button>
                </Link>
              </div>
            </div>
          ) : myClassQuery.data?.removedInfo ? (
            <div className="flex flex-col gap-4 rounded-xl border border-rose-200 bg-rose-50/70 p-5 text-xs text-rose-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 size-5 shrink-0 text-rose-600" />
                <div>
                  <p className="text-sm font-bold text-rose-900">
                    Bạn đã bị người phụ trách loại khỏi lớp{' '}
                    {myClassQuery.data.removedInfo.className}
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
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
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
      </div>
    </main>
  );
}
