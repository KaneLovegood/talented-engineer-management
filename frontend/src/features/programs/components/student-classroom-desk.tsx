'use client';

import { Armchair, Sparkles } from 'lucide-react';
import React from 'react';

import { StudentAvatar } from '@/features/programs/components/student-avatar';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

interface StudentSeatProps {
  currentUserId?: string | null;
  currentUserCode?: string | null;
  currentUserEmail?: string | null;
  onSelectStudent: (student: ClassStudent, isCurrentUser: boolean) => void;
  seatPosition: 'left' | 'right';
  student: ClassStudent | null;
}

function StudentSeat({
  currentUserId,
  currentUserCode,
  currentUserEmail,
  onSelectStudent,
  seatPosition,
  student,
}: StudentSeatProps) {
  if (!student) {
    return (
      <div
        className={cn(
          'bg-surface-2/30 text-fg-subtle flex min-h-[88px] flex-1 flex-col items-center justify-center p-3 text-center transition-all',
          'select-none',
        )}
        aria-label={`Vị trí ${seatPosition === 'left' ? 'ghế trái' : 'ghế phải'} còn trống`}
      >
        <Armchair className="size-4 opacity-40" />
        <span className="text-fg-muted/60 mt-1 text-[11px] font-medium">Chỗ trống</span>
      </div>
    );
  }

  const isCurrentUser = Boolean(
    (currentUserCode && student.studentCode === currentUserCode) ||
    (currentUserEmail && student.institutionalEmail === currentUserEmail) ||
    (currentUserId && student.id === currentUserId),
  );

  const displayName = isCurrentUser ? 'Tôi' : student.name;

  return (
    <button
      type="button"
      onClick={() => onSelectStudent(student, isCurrentUser)}
      className={cn(
        'group relative flex min-h-[88px] flex-1 flex-col justify-between p-3 text-left transition-all duration-150',
        'hover:bg-surface-2/50 focus-visible:ring-accent focus:outline-none focus-visible:ring-2',
        isCurrentUser && 'bg-accent/[0.08] ring-accent/30 ring-1',
      )}
      aria-label={`Chỗ ngồi của ${displayName}, MSSV ${student.studentCode}`}
    >
      {/* Top: Avatar + Display Name */}
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <StudentAvatar name={displayName} avatarUrl={student.avatarUrl} size="sm" />
          {isCurrentUser && (
            <span
              title="Đây là bạn"
              className="border-surface bg-accent text-accent-on absolute -right-1 -bottom-1 rounded-full border px-1 text-[8px] font-extrabold tracking-tight uppercase shadow-xs"
            >
              Bạn
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h5
              className={cn(
                'truncate text-xs font-bold sm:text-sm',
                isCurrentUser ? 'text-accent font-extrabold' : 'text-fg group-hover:text-accent',
              )}
            >
              {displayName}
            </h5>
            {isCurrentUser && (
              <span className="bg-accent-soft text-accent inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold">
                <Sparkles className="size-2.5" />
                Tôi
              </span>
            )}
          </div>
          <p className="text-fg-muted font-mono text-[11px] font-medium">{student.studentCode}</p>
        </div>
      </div>

      {/* Bottom: Class Name */}
      <div className="text-fg-muted mt-1 flex items-center justify-between text-[10px]">
        <span className="truncate">{student.className ?? 'KSTN'}</span>
        <span className="text-accent font-medium opacity-0 transition-opacity group-hover:opacity-100">
          Xem →
        </span>
      </div>
    </button>
  );
}

export interface StudentClassroomDeskProps {
  currentUserId?: string | null;
  currentUserCode?: string | null;
  currentUserEmail?: string | null;
  deskNumber: number;
  leftStudent: ClassStudent | null;
  onSelectStudent: (student: ClassStudent, isCurrentUser: boolean) => void;
  rightStudent: ClassStudent | null;
}

export function StudentClassroomDesk({
  currentUserId,
  currentUserCode,
  currentUserEmail,
  deskNumber,
  leftStudent,
  onSelectStudent,
  rightStudent,
}: StudentClassroomDeskProps) {
  const hasCurrentUser = Boolean(
    (leftStudent &&
      ((currentUserCode && leftStudent.studentCode === currentUserCode) ||
        (currentUserEmail && leftStudent.institutionalEmail === currentUserEmail) ||
        (currentUserId && leftStudent.id === currentUserId))) ||
    (rightStudent &&
      ((currentUserCode && rightStudent.studentCode === currentUserCode) ||
        (currentUserEmail && rightStudent.institutionalEmail === currentUserEmail) ||
        (currentUserId && rightStudent.id === currentUserId))),
  );

  return (
    <div
      className={cn(
        'border-line bg-surface relative overflow-hidden rounded-xl border shadow-xs transition-all duration-200',
        'hover:border-line-strong hover:shadow-sm',
        hasCurrentUser && 'border-accent/60 ring-accent/30 ring-1',
      )}
    >
      {/* 2 Seats split in half by a center line */}
      <div className="divide-line grid grid-cols-2 divide-x">
        <StudentSeat
          student={leftStudent}
          seatPosition="left"
          currentUserCode={currentUserCode}
          currentUserEmail={currentUserEmail}
          currentUserId={currentUserId}
          onSelectStudent={onSelectStudent}
        />
        <StudentSeat
          student={rightStudent}
          seatPosition="right"
          currentUserCode={currentUserCode}
          currentUserEmail={currentUserEmail}
          currentUserId={currentUserId}
          onSelectStudent={onSelectStudent}
        />
      </div>
    </div>
  );
}
