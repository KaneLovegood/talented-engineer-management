'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  ExternalLink,
  GraduationCap,
  Info,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { listProgramClasses, updateMyStudentProfile } from '@/features/programs/api/programs.api';
import {
  myProfileQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type {
  ProgramClass,
  ProgramSummary,
  UpdateMyProfileInput,
} from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export function StudentMyClassView() {
  const { user } = useRbac();
  const queryClient = useQueryClient();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: isStudent,
  });

  const profile = profileQuery.data;
  const programs = programsQuery.data ?? [];
  const enrolledProgram: ProgramSummary | undefined = programs[0];

  const classesQuery = useQuery({
    enabled: Boolean(enrolledProgram?.id),
    queryFn: () => listProgramClasses(enrolledProgram!.id),
    queryKey: programQueryKeys.classes(enrolledProgram?.id ?? ''),
  });

  const myClasses = classesQuery.data ?? [];
  const myClass: ProgramClass | undefined = myClasses[0];

  // Form states for profile editing & publish options
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [publishEmail, setPublishEmail] = useState(false);
  const [publishPhone, setPublishPhone] = useState(false);
  const [publishDob, setPublishDob] = useState(false);

  useEffect(() => {
    if (profile) {
      setPhone(profile.phone ?? '');
      setDateOfBirth(profile.dateOfBirth ?? '');
      const published = new Set(profile.publishedFields ?? []);
      setPublishEmail(published.has('institutionalEmail'));
      setPublishPhone(published.has('phone'));
      setPublishDob(published.has('dateOfBirth'));
    }
  }, [profile]);

  const updateProfileMutation = useMutation({
    mutationFn: (input: UpdateMyProfileInput) => updateMyStudentProfile(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myProfile() });
      notification.success('Đã lưu thông tin và cấu hình quyền riêng tư thành công.');
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật thông tin hồ sơ.' }),
      );
    },
  });

  if (!isStudent) {
    return <AccessDeniedView />;
  }

  if (profileQuery.isLoading || programsQuery.isLoading) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin lớp của bạn..." />
        </div>
      </main>
    );
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const publishedFields: string[] = [];
    if (publishEmail) {
      publishedFields.push('institutionalEmail');
    }
    if (publishPhone) {
      publishedFields.push('phone');
    }
    if (publishDob) {
      publishedFields.push('dateOfBirth');
    }

    updateProfileMutation.mutate({
      dateOfBirth: dateOfBirth ? dateOfBirth : undefined,
      phone: phone.trim() || undefined,
      publishedFields,
    });
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Page Title */}
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
            CỔNG SINH VIÊN KSTN
          </p>
          <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900 sm:text-3xl">
            Lớp học & Hồ sơ của tôi
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Thông tin lớp KSTN chính thức và thiết lập quyền riêng tư hiển thị cho bạn cùng lớp
          </p>
        </div>

        {/* Class Enrollment Status Section */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="size-5 text-[#002b6b]" />
            Thông tin lớp sinh hoạt KSTN
          </h2>

          {myClass && enrolledProgram ? (
            <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
                      {myClass.code}
                    </span>
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                      Đã xếp lớp chính thức
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{myClass.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Chương trình: <strong>{enrolledProgram.name}</strong> • Khóa{' '}
                    <strong>{enrolledProgram.entryCohortCode}</strong>
                  </p>
                </div>

                <Link href={`/dashboard/programs/${enrolledProgram.id}/classes/${myClass.id}`}>
                  <Button
                    type="button"
                    className="shrink-0 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
                  >
                    <ExternalLink className="mr-1.5 size-3.5" /> Danh sách bạn cùng lớp (
                    {myClass.memberCount} SV)
                  </Button>
                </Link>
              </div>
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
                Chức năng lớp học KSTN chỉ hiển thị khi bạn đã có kết quả trúng tuyển chính thức
                (PUBLISHED) từ các đợt xét tuyển.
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

        {/* Personal Profile & Privacy Settings */}
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="size-5 text-[#002b6b]" />
              Hồ sơ sinh viên & Cài đặt quyền riêng tư
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Bạn cùng lớp luôn thấy Họ tên và Mã sinh viên. Bạn có thể chủ động chọn những trường
              thông tin muốn công khai cho bạn cùng lớp.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Readonly Identifiers */}
              <div>
                <label className="block flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Lock className="size-3 text-slate-400" /> MÃ SINH VIÊN (MSSV)
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.studentCode ?? user?.institutionalCode ?? ''}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-bold text-slate-700"
                />
              </div>

              <div>
                <label className="block flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Lock className="size-3 text-slate-400" /> HỌ VÀ TÊN
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.name ?? user?.name ?? ''}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700"
                />
              </div>
            </div>

            {/* Configurable Publish Fields */}
            <div className="space-y-4 pt-2">
              {/* Institutional Email */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Mail className="size-4 text-[#395ca5]" /> EMAIL SINH VIÊN
                    </label>
                    <p className="mt-0.5 text-xs font-medium text-slate-900">
                      {profile?.institutionalEmail ?? user?.email ?? '—'}
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={publishEmail}
                      onChange={(e) => setPublishEmail(e.target.checked)}
                      className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                    />
                    Công khai cho bạn cùng lớp
                  </label>
                </div>
              </div>

              {/* Phone Number */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-sm flex-1">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Phone className="size-4 text-[#395ca5]" /> SỐ ĐIỆN THOẠI
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="VD: 0912345678"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 self-end text-xs font-medium text-slate-700 select-none sm:self-center">
                    <input
                      type="checkbox"
                      checked={publishPhone}
                      onChange={(e) => setPublishPhone(e.target.checked)}
                      className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                    />
                    Công khai cho bạn cùng lớp
                  </label>
                </div>
              </div>

              {/* Date of Birth */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-sm flex-1">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Calendar className="size-4 text-[#395ca5]" /> NGÀY SINH
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 self-end text-xs font-medium text-slate-700 select-none sm:self-center">
                    <input
                      type="checkbox"
                      checked={publishDob}
                      onChange={(e) => setPublishDob(e.target.checked)}
                      className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                    />
                    Công khai cho bạn cùng lớp
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <Button
                type="submit"
                disabled={updateProfileMutation.isPending}
                className="h-10 bg-[#002b6b] px-5 text-xs text-white hover:bg-[#1a428a]"
              >
                <Save className="mr-1.5 size-4" />
                {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt hồ sơ'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
