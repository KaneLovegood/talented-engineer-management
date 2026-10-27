'use client';

import { Eye, Mail, Phone } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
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
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-line bg-surface-2 text-fg-muted border-b font-medium">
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
                const displayName = isCurrentUser ? 'Tôi' : member.name;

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
                        <StudentAvatar name={displayName} avatarUrl={member.avatarUrl} size="sm" />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'font-semibold',
                              isCurrentUser ? 'text-accent font-bold' : 'text-fg',
                            )}
                          >
                            {displayName}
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
                          className="hover:text-accent inline-flex items-center gap-1.5 transition-colors"
                          title={member.institutionalEmail}
                        >
                          <Mail aria-hidden="true" className="text-fg-subtle size-3.5 shrink-0" />
                          <span className="max-w-44 truncate">{member.institutionalEmail}</span>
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
                        <span className="max-w-32 truncate">{member.placeOfBirth}</span>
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
