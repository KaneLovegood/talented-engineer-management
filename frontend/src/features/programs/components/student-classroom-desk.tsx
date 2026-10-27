'use client';

import { Armchair } from 'lucide-react';
import React from 'react';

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
        className="bg-surface-2/30 flex min-h-[84px] flex-1 flex-col items-center justify-center rounded-xl p-2 text-center select-none"
        aria-label={`Vị trí ${seatPosition === 'left' ? 'ghế trái' : 'ghế phải'} còn trống`}
      >
        <Armchair className="text-fg-subtle/40 size-4" />
        <span className="text-fg-muted/60 mt-1 text-[11px] font-medium">Chỗ trống</span>
      </div>
    );
  }

  const isCurrentUser = Boolean(
    (currentUserCode && student.studentCode === currentUserCode) ||
    (currentUserEmail && student.institutionalEmail === currentUserEmail) ||
    (currentUserId && student.id === currentUserId),
  );

  return (
    <button
      type="button"
      onClick={() => onSelectStudent(student, isCurrentUser)}
      className={cn(
        'group relative flex min-h-[84px] flex-1 flex-col justify-between rounded-xl p-2.5 text-left transition-all duration-150',
        'focus-visible:ring-accent focus:outline-none focus-visible:ring-2',
        isCurrentUser
          ? 'border-accent/70 bg-accent/[0.06] hover:bg-accent/10 border shadow-2xs'
          : 'bg-surface-2/40 hover:bg-surface-2/80 border border-transparent',
      )}
      aria-label={`Chỗ ngồi của ${student.name}, MSSV ${student.studentCode}`}
    >
      {/* Student Name (Full, no avatar, up to 2 lines) & Code */}
      <div className="w-full min-w-0">
        <h5
          className={cn(
            'line-clamp-2 text-xs leading-snug font-bold sm:text-sm',
            isCurrentUser ? 'text-accent font-extrabold' : 'text-fg group-hover:text-accent',
          )}
          title={student.name}
        >
          {student.name}
        </h5>
        <p className="text-fg-muted mt-1 font-mono text-[11px] font-medium">
          {student.studentCode}
        </p>
      </div>

      {/* Bottom: Action only, aligned right */}
      <div className="flex items-center justify-end text-[10px]">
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
    <div className="border-line bg-surface relative overflow-hidden rounded-2xl border shadow-2xs transition-all duration-200 hover:shadow-xs">
      {/* 2 Seats split in half */}
      <div className="grid grid-cols-2 gap-2 p-2.5">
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
