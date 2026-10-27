'use client';

import { GraduationCap } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { StudentClassroomDesk } from '@/features/programs/components/student-classroom-desk';
import { StudentMemberDetailModal } from '@/features/programs/components/student-member-detail-modal';
import type { ClassStudent } from '@/features/programs/types/programs.types';

export interface StudentClassroomLayoutProps {
  capacity?: number | null;
  className?: string;
  currentUserCode?: string | null;
  currentUserEmail?: string | null;
  currentUserId?: string | null;
  students: ClassStudent[];
}

export function StudentClassroomLayout({
  capacity,
  className = 'Lớp học KSTN',
  currentUserCode,
  currentUserEmail,
  currentUserId,
  students,
}: StudentClassroomLayoutProps) {
  const [selectedStudent, setSelectedStudent] = useState<{
    isCurrentUser: boolean;
    student: ClassStudent;
  } | null>(null);

  // Group students into pairs of 2 for each desk based on class capacity
  const desks = useMemo(() => {
    const totalSeats = Math.max(capacity && capacity > 0 ? capacity : 20, students.length);
    const totalDesks = Math.ceil(totalSeats / 2);
    const pairs: Array<{
      deskNumber: number;
      left: ClassStudent | null;
      right: ClassStudent | null;
    }> = [];

    for (let i = 0; i < totalDesks; i++) {
      pairs.push({
        deskNumber: i + 1,
        left: students[i * 2] ?? null,
        right: students[i * 2 + 1] ?? null,
      });
    }

    return pairs;
  }, [students, capacity]);

  function handleSelectStudent(student: ClassStudent, isCurrentUser: boolean) {
    setSelectedStudent({ isCurrentUser, student });
  }

  return (
    <div className="space-y-6">
      {/* Classroom Container */}
      <div className="border-line bg-surface-2/20 relative rounded-3xl border p-5 shadow-xs sm:p-7">
        {/* Lecturer Desk (Bàn Giảng Viên ở giữa) */}
        <div className="mb-7 flex justify-center">
          <div className="border-line bg-surface flex items-center gap-3.5 rounded-2xl border px-6 py-3.5 shadow-xs transition-all">
            <div className="bg-accent-soft text-accent grid size-10 place-items-center rounded-xl font-bold">
              <GraduationCap className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-fg text-sm font-bold">Bàn Giảng Viên</h4>
                <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[10px] font-semibold">
                  Khu vực bục giảng
                </span>
              </div>
              <p className="text-fg-muted text-xs">Giảng viên / Cố vấn học tập phụ trách lớp</p>
            </div>
          </div>
        </div>

        {/* Grid of 2-seat desks (Sơ đồ các bàn 2 sinh viên) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {desks.map((desk) => (
            <StudentClassroomDesk
              key={desk.deskNumber}
              deskNumber={desk.deskNumber}
              leftStudent={desk.left}
              rightStudent={desk.right}
              currentUserId={currentUserId}
              currentUserCode={currentUserCode}
              currentUserEmail={currentUserEmail}
              onSelectStudent={handleSelectStudent}
            />
          ))}
        </div>
      </div>

      {/* Detail Modal */}
      <StudentMemberDetailModal
        isOpen={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        student={selectedStudent ? selectedStudent.student : null}
        isCurrentUser={selectedStudent?.isCurrentUser ?? false}
      />
    </div>
  );
}
