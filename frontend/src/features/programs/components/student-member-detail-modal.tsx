'use client';

import { BookOpen, Calendar, GraduationCap, Mail, MapPin, Phone, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import type { ClassStudent } from '@/features/programs/types/programs.types';

interface StudentMemberDetailModalProps {
  isCurrentUser: boolean;
  isOpen: boolean;
  onClose: () => void;
  student: ClassStudent | null;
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

export function StudentMemberDetailModal({
  isCurrentUser,
  isOpen,
  onClose,
  student,
}: StudentMemberDetailModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !student) {
    return null;
  }

  const formattedDob = formatDate(student.dateOfBirth);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs duration-200 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <section
        className="border-line bg-surface animate-in slide-in-from-bottom sm:zoom-in-95 sm:slide-in-from-bottom-0 relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t p-5 text-left shadow-2xl duration-200 sm:max-h-[85vh] sm:rounded-2xl sm:border sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ"
          className="text-fg-subtle hover:text-fg hover:bg-surface-2 absolute top-4 right-4 grid size-8 place-items-center rounded-full transition-colors"
        >
          <X className="size-4" />
        </button>

        {/* Header: Avatar & Main Identity */}
        <div className="flex items-center gap-3.5 pr-8">
          <div className="relative shrink-0">
            <StudentAvatar name={student.name} avatarUrl={student.avatarUrl} size="lg" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="member-modal-title"
                className="text-fg truncate text-base font-bold sm:text-xl"
              >
                {student.name}
              </h2>
              {isCurrentUser && (
                <span className="bg-accent/10 text-accent rounded-full px-2 py-0.5 text-[11px] font-semibold">
                  Hồ sơ của bạn
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="border-line bg-surface-2 text-fg-muted rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium">
                MSSV: {student.studentCode}
              </span>
              {student.className ? (
                <span className="border-line bg-surface-2 text-fg rounded-md border px-2 py-0.5 text-[11px] font-medium">
                  {student.className}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Information Grid */}
        <div className="border-line bg-surface-2/40 mt-5 divide-y divide-slate-100 rounded-2xl border p-3.5 text-xs sm:p-4">
          {student.institutionalEmail ? (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <Mail className="text-accent size-4 shrink-0" />
                Email trường:
              </span>
              <a
                href={`mailto:${student.institutionalEmail}`}
                className="text-accent font-mono break-all hover:underline sm:max-w-[260px] sm:truncate sm:text-right"
                title="Gửi email"
              >
                {student.institutionalEmail}
              </a>
            </div>
          ) : null}

          {student.phone ? (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <Phone className="text-accent size-4 shrink-0" />
                Số điện thoại:
              </span>
              <a
                href={`tel:${student.phone}`}
                className="text-fg hover:text-accent font-medium sm:text-right"
                title="Gọi điện"
              >
                {student.phone}
              </a>
            </div>
          ) : null}

          {formattedDob ? (
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <Calendar className="text-fg-subtle size-4 shrink-0" />
                Ngày sinh:
              </span>
              <span className="text-fg font-medium">{formattedDob}</span>
            </div>
          ) : null}

          {student.placeOfBirth ? (
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <MapPin className="text-fg-subtle size-4 shrink-0" />
                Quê quán:
              </span>
              <span className="text-fg text-right font-medium">{student.placeOfBirth}</span>
            </div>
          ) : null}

          {student.specialization ? (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <BookOpen className="text-accent size-4 shrink-0" />
                Chuyên ngành:
              </span>
              <span className="text-fg font-medium sm:text-right">{student.specialization}</span>
            </div>
          ) : null}

          {student.cohort ? (
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="text-fg-muted flex items-center gap-2 font-medium">
                <GraduationCap className="text-fg-subtle size-4 shrink-0" />
                Khóa đào tạo:
              </span>
              <span className="text-fg font-medium">Khóa {student.cohort}</span>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 w-full rounded-xl px-4 text-xs font-semibold sm:w-auto"
          >
            Đóng
          </Button>
        </div>
      </section>
    </div>
  );
}
