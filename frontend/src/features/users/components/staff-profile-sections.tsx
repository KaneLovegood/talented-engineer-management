'use client';

import {
  Briefcase,
  Building2,
  ExternalLink,
  Layers,
  Mail,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { AuthUser, RoleCode } from '@/features/auth/types/auth.types';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';

interface StaffProfileSectionsProps {
  user: AuthUser;
  roleCode: RoleCode;
  roleStyle: { bg: string; border: string; text: string };
  assignedPrograms: ProgramSummary[];
  facultyMap: Map<string, string>;
  majorMap: Map<string, { name?: string }>;
}

export function StaffProfileSections({
  assignedPrograms,
  facultyMap,
  majorMap,
  roleCode,
  roleStyle,
  user,
}: StaffProfileSectionsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Column: Account Details (4 cols) */}
      <div className="space-y-6 lg:col-span-4">
        {/* Account Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <User className="text-accent size-4" />
              Thông tin tài khoản
            </h3>
          </div>

          <div className="space-y-4 p-5 text-xs">
            {/* System Role Badge */}
            <div>
              <span className="font-semibold text-slate-500">Vai trò hệ thống</span>
              <div className="mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-2xs ${roleStyle.bg} ${roleStyle.border} ${roleStyle.text}`}
                >
                  <Shield className="size-3.5" />
                  {ROLE_LABELS[roleCode] ?? roleCode}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <span className="font-semibold text-slate-500">Họ và tên cán bộ</span>
              <p className="mt-1 text-sm font-bold text-slate-800">{user.name}</p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <span className="font-semibold text-slate-500">Email trường IUH</span>
              <p className="mt-1 flex items-center gap-1.5 font-medium break-all text-slate-800">
                <Mail className="size-3.5 shrink-0 text-slate-400" />
                {user.email}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Scope & Programs (8 cols) */}
      <div className="space-y-6 lg:col-span-8">
        {/* Management Scope Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Building2 className="text-accent size-4.5" />
              Phạm vi quản lý &amp; Chuyên môn
            </h3>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              Phân công chức năng
            </span>
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-2">
            {/* Faculty Scope */}
            <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/50 to-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                <Building2 className="size-4 text-indigo-600" />
                Khoa trực thuộc
              </div>
              <div className="mt-2.5">
                {user.facultyCodes && user.facultyCodes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {user.facultyCodes.map((code) => {
                      const fullName = facultyMap.get(code);
                      return (
                        <div
                          key={code}
                          className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                        >
                          <span className="font-mono font-bold text-indigo-700">{code}</span>
                          {fullName && (
                            <span className="font-medium text-slate-600">({fullName})</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    Toàn trường / Toàn quyền theo phân cấp
                  </p>
                )}
              </div>
            </div>

            {/* Major Scope */}
            <div className="rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50/50 to-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
                <Layers className="size-4 text-purple-600" />
                Ngành quản lý
              </div>
              <div className="mt-2.5">
                {user.majorCodes && user.majorCodes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {user.majorCodes.map((code) => {
                      const major = majorMap.get(code);
                      return (
                        <div
                          key={code}
                          className="flex items-center gap-1.5 rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                        >
                          <span className="font-mono font-bold text-purple-700">{code}</span>
                          {major?.name && (
                            <span className="font-medium text-slate-600">({major.name})</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">Tất cả các ngành</p>
                )}
              </div>
            </div>

            {/* Specialization / Department */}
            <div className="rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50/50 to-white p-4 sm:col-span-2">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                <Briefcase className="size-4 text-teal-600" />
                Chuyên ngành phụ trách
              </div>
              <div className="mt-2.5">
                {user.majorCodes && user.majorCodes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {user.majorCodes.map((code) => {
                      const major = majorMap.get(code);
                      return (
                        <div
                          key={code}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs text-teal-800 shadow-2xs"
                        >
                          <span className="font-mono font-semibold">{code}</span>
                          <span className="font-medium text-slate-700">
                            {major?.name ? `- ${major.name}` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 italic">Không có chuyên ngành riêng</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Assigned KSTN Programs - Only display when user is assigned to at least 1 program */}
        {(user.programIds?.length ?? 0) > 0 && assignedPrograms.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4.5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Chương trình Kỹ sư tài năng phụ trách
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Các chương trình KSTN đang được phân công trực tiếp quản lý hoặc điều phối
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {assignedPrograms.length} chương trình
              </span>
            </div>

            <div className="p-6">
              <div className="grid gap-3">
                {assignedPrograms.map((program) => (
                  <div
                    key={program.id}
                    className="group relative flex flex-col gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50/40 via-white to-white p-4 transition-all duration-150 hover:border-emerald-300 hover:shadow-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-emerald-300 bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-emerald-800">
                          {program.code}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-900">
                          {program.name}
                        </h4>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>
                          Ngành:{' '}
                          <strong className="text-slate-700">
                            {program.majorName || program.majorCode}
                          </strong>
                        </span>
                        {program.facultyName && (
                          <span>
                            &bull; Khoa:{' '}
                            <strong className="text-slate-700">{program.facultyName}</strong>
                          </span>
                        )}
                        {program.entryYear && (
                          <span>
                            &bull; Khóa tuyển:{' '}
                            <strong className="text-slate-700">{program.entryYear}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 pt-2 sm:pt-0">
                      <Link href={`/dashboard/programs/${program.id}`}>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-emerald-200 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          <ExternalLink className="mr-1.5 size-3" />
                          Vào chương trình
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
