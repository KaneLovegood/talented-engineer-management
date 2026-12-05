'use client';

import { BookOpen, Calendar, Eye, Mail, MapPin, MoreVertical, Phone } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import { StudentMemberDetailModal } from '@/features/programs/components/student-member-detail-modal';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

export interface StudentClassMembersTableProps {
  currentUserCode?: string | null;
  currentUserEmail?: string | null;
  currentUserId?: string | null;
  page?: number;
  pageSize?: number;
  students: ClassStudent[];
}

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

export function StudentClassMembersTable({
  currentUserCode,
  currentUserEmail,
  currentUserId,
  page = 1,
  pageSize = 40,
  students,
}: StudentClassMembersTableProps) {
  const [selectedStudent, setSelectedStudent] = useState<{
    isCurrentUser: boolean;
    student: ClassStudent;
  } | null>(null);

  if (students.length === 0) {
    return (
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        <EmptyState
          size="sm"
          title="Không tìm thấy thành viên phù hợp"
          description="Thử tìm kiếm với tên hoặc mã số sinh viên khác."
        />
      </div>
    );
  }

  return (
    <>
      {/* 1. Mobile Cards View - Google Material 3 list cards */}
      <div className="space-y-2.5 md:hidden">
        {students.map((member) => {
          const isCurrentUser = Boolean(
            (currentUserCode && member.studentCode === currentUserCode) ||
            (currentUserEmail && member.institutionalEmail === currentUserEmail) ||
            (currentUserId && member.id === currentUserId),
          );
          const formattedDob = formatDate(member.dateOfBirth);
          const hasPublicInfo = Boolean(
            member.institutionalEmail ||
            member.phone ||
            formattedDob ||
            member.placeOfBirth ||
            member.specialization,
          );

          return (
            <div
              key={member.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedStudent({ isCurrentUser, student: member })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedStudent({ isCurrentUser, student: member });
                }
              }}
              className={cn(
                'group relative flex cursor-pointer items-center justify-between rounded-2xl border bg-white p-3.5 shadow-2xs transition-all active:scale-[0.99]',
                isCurrentUser
                  ? 'border-blue-300/80 hover:border-blue-400 hover:shadow-xs'
                  : 'border-slate-200/90 hover:border-slate-300 hover:shadow-xs active:bg-slate-50',
              )}
            >
              {/* Left: Avatar + Details */}
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <StudentAvatar name={member.name} avatarUrl={member.avatarUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h4
                      className={cn(
                        'truncate text-sm font-semibold',
                        isCurrentUser
                          ? 'text-accent font-bold'
                          : 'group-hover:text-accent text-slate-900',
                      )}
                    >
                      {member.name}
                    </h4>
                    {isCurrentUser && (
                      <span className="bg-accent/10 text-accent shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                        Tôi
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-600">
                      {member.studentCode}
                    </span>
                    {member.className && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="truncate">{member.className}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Public Info Dropdown */}
              <div className="shrink-0 pl-2" onClick={(e) => e.stopPropagation()}>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    type="button"
                    title="Xem thông tin công khai"
                    aria-label={`Thông tin công khai của ${member.name}`}
                    className="hover:text-accent data-[popup-open]:text-accent grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors outline-none hover:bg-slate-100 data-[popup-open]:bg-slate-100"
                  >
                    <MoreVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="bottom"
                    align="end"
                    className="w-64 max-w-[85vw] p-1.5"
                  >
                    <DropdownMenuLabel className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Thông tin công khai
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />

                    <div className="space-y-1 py-1">
                      {member.institutionalEmail ? (
                        <DropdownMenuItem
                          onClick={() => {
                            window.location.href = `mailto:${member.institutionalEmail}`;
                          }}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <div className="text-accent grid size-7 shrink-0 place-items-center rounded-md bg-blue-50">
                            <Mail className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="text-[10px] font-medium text-slate-400">
                              Email trường
                            </div>
                            <div className="truncate font-mono font-medium text-slate-700">
                              {member.institutionalEmail}
                            </div>
                          </div>
                        </DropdownMenuItem>
                      ) : null}

                      {member.phone ? (
                        <DropdownMenuItem
                          onClick={() => {
                            window.location.href = `tel:${member.phone}`;
                          }}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <div className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-600">
                            <Phone className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="text-[10px] font-medium text-slate-400">
                              Số điện thoại
                            </div>
                            <div className="font-mono font-medium text-slate-700">
                              {member.phone}
                            </div>
                          </div>
                        </DropdownMenuItem>
                      ) : null}

                      {formattedDob ? (
                        <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-slate-600">
                          <div className="grid size-7 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-500">
                            <Calendar className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="text-[10px] font-medium text-slate-400">Ngày sinh</div>
                            <div className="font-medium text-slate-700">{formattedDob}</div>
                          </div>
                        </div>
                      ) : null}

                      {member.placeOfBirth ? (
                        <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-slate-600">
                          <div className="grid size-7 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-500">
                            <MapPin className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="text-[10px] font-medium text-slate-400">Quê quán</div>
                            <div className="truncate font-medium text-slate-700">
                              {member.placeOfBirth}
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {member.specialization ? (
                        <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-slate-600">
                          <div className="grid size-7 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-500">
                            <BookOpen className="size-3.5" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="text-[10px] font-medium text-slate-400">
                              Chuyên ngành
                            </div>
                            <div className="truncate font-medium text-slate-700">
                              {member.specialization}
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {!hasPublicInfo ? (
                        <div className="px-2.5 py-2 text-center text-xs text-slate-400 italic">
                          Chưa có thông tin công khai
                        </div>
                      ) : null}
                    </div>

                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setSelectedStudent({ isCurrentUser, student: member })}
                      className="text-accent flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold"
                    >
                      <Eye className="size-3.5" />
                      <span>Xem toàn bộ hồ sơ</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Desktop Table View */}
      <div className="border-line bg-surface hidden overflow-hidden rounded-2xl border shadow-xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="table-header-brand border-line bg-surface-2 text-fg-muted border-b font-medium">
              <tr>
                <th scope="col" className="w-12 p-4 text-center sm:pl-6">
                  STT
                </th>
                <th scope="col" className="p-4">
                  MSSV
                </th>
                <th scope="col" className="p-4">
                  Họ và tên
                </th>
                <th scope="col" className="hidden p-4 sm:table-cell">
                  Lớp HP
                </th>
                <th scope="col" className="hidden p-4 md:table-cell">
                  Email
                </th>
                <th scope="col" className="hidden p-4 lg:table-cell">
                  Số điện thoại
                </th>
                <th scope="col" className="hidden p-4 xl:table-cell">
                  Ngày sinh
                </th>
                <th scope="col" className="hidden p-4 xl:table-cell">
                  Quê quán
                </th>
                <th scope="col" className="p-4 text-right sm:pr-6">
                  <span className="sr-only sm:not-sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {students.map((member, idx) => {
                const stt = (page - 1) * pageSize + idx + 1;
                const formattedDob = formatDate(member.dateOfBirth);
                const isCurrentUser = Boolean(
                  (currentUserCode && member.studentCode === currentUserCode) ||
                  (currentUserEmail && member.institutionalEmail === currentUserEmail) ||
                  (currentUserId && member.id === currentUserId),
                );

                return (
                  <tr
                    key={member.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedStudent({ isCurrentUser, student: member })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStudent({ isCurrentUser, student: member });
                      }
                    }}
                    className={cn(
                      'group focus-visible:outline-accent cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2',
                      isCurrentUser
                        ? 'bg-accent/[0.04] hover:bg-accent/[0.08]'
                        : 'hover:bg-surface-2/60',
                    )}
                  >
                    <td className="text-fg-muted p-4 text-center font-medium sm:pl-6">{stt}</td>
                    <td className="text-fg p-4 font-mono font-semibold">{member.studentCode}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2.5">
                        <StudentAvatar name={member.name} avatarUrl={member.avatarUrl} size="sm" />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'font-semibold',
                              isCurrentUser ? 'text-accent font-bold' : 'text-fg',
                            )}
                          >
                            {member.name}
                          </span>
                          {isCurrentUser && (
                            <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[10px] font-semibold">
                              Tôi
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-fg-muted hidden p-4 sm:table-cell">
                      {member.className ? (
                        <span className="border-line bg-surface-2 text-fg rounded-md border px-2 py-0.5 font-medium">
                          {member.className}
                        </span>
                      ) : (
                        <span className="text-fg-subtle">--</span>
                      )}
                    </td>
                    <td className="text-fg-muted hidden p-4 md:table-cell">
                      {member.institutionalEmail ? (
                        <a
                          href={`mailto:${member.institutionalEmail}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:text-accent inline-flex max-w-full min-w-0 items-center gap-1.5 overflow-hidden transition-colors"
                          title={member.institutionalEmail}
                        >
                          <Mail aria-hidden="true" className="text-fg-subtle size-3.5 shrink-0" />
                          <span className="max-w-44 min-w-0 truncate">
                            {member.institutionalEmail}
                          </span>
                        </a>
                      ) : (
                        <span className="text-fg-subtle italic">Chưa công khai</span>
                      )}
                    </td>
                    <td className="text-fg-muted hidden p-4 tabular-nums lg:table-cell">
                      {member.phone ? (
                        <a
                          href={`tel:${member.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:text-accent inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Phone aria-hidden="true" className="text-fg-subtle size-3.5 shrink-0" />
                          <span>{member.phone}</span>
                        </a>
                      ) : (
                        <span className="text-fg-subtle italic">Chưa công khai</span>
                      )}
                    </td>
                    <td className="text-fg-muted hidden p-4 tabular-nums xl:table-cell">
                      {formattedDob ?? <span className="text-fg-subtle">--</span>}
                    </td>
                    <td className="text-fg-muted hidden p-4 xl:table-cell">
                      {member.placeOfBirth ? (
                        <span className="block max-w-32 truncate" title={member.placeOfBirth}>
                          {member.placeOfBirth}
                        </span>
                      ) : (
                        <span className="text-fg-subtle">--</span>
                      )}
                    </td>
                    <td className="p-4 text-right sm:pr-6">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudent({ isCurrentUser, student: member });
                        }}
                        className="text-fg-muted hover:text-accent hover:bg-accent-soft h-8 gap-1.5 px-2.5 text-xs font-semibold"
                        title="Xem thông tin chi tiết"
                      >
                        <Eye className="size-3.5" />
                        <span className="hidden sm:inline">Chi tiết</span>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <StudentMemberDetailModal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        student={selectedStudent?.student ?? null}
        isCurrentUser={selectedStudent?.isCurrentUser ?? false}
      />
    </>
  );
}
