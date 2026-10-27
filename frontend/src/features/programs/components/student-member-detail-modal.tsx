'use client';

import { BookOpen, Calendar, GraduationCap, Mail, MapPin, Phone, Sparkles, X } from 'lucide-react';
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
  const displayName = isCurrentUser ? 'Tôi' : student.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
      className="animate-in fade-in bg-fg/45 fixed inset-0 z-50 grid place-items-center p-4 backdrop-blur-xs duration-150"
      onClick={onClose}
    >
      <section
        className="border-line bg-surface animate-in zoom-in-95 relative w-full max-w-lg rounded-2xl border p-6 text-left shadow-2xl duration-150 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ"
          className="text-fg-subtle hover:text-fg hover:bg-surface-2 absolute top-4 right-4 grid size-8 place-items-center rounded-lg transition-colors"
        >
          <X className="size-4" />
        </button>

        {/* Header: Avatar & Main Identity */}
        <div className="flex items-center gap-4 pr-8">
          <div className="relative shrink-0">
            <StudentAvatar name={displayName} avatarUrl={student.avatarUrl} size="lg" />
            {isCurrentUser && (
              <span
                title="Đây là bạn"
                className="border-surface bg-accent text-accent-on absolute -right-1 -bottom-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-tight uppercase shadow-xs"
              >
                Bạn
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="member-modal-title" className="text-fg truncate text-lg font-bold sm:text-xl">
                {displayName}
              </h2>
              {isCurrentUser && (
                <span className="bg-accent-soft text-accent inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  <Sparkles className="size-3" />
                  Chỗ ngồi của bạn
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              <span className="border-line bg-surface-2 text-fg-muted rounded-md border px-2 py-0.5 font-mono font-medium">
                MSSV: {student.studentCode}
              </span>
              {student.className ? (
                <span className="border-line bg-surface-2 text-fg rounded-md border px-2 py-0.5 font-medium">
                  {student.className}
                </span>
              ) : null}
            </div>
            {isCurrentUser && (
              <p className="text-fg-muted mt-1 text-xs">
                Họ và tên trong hồ sơ: <span className="text-fg font-medium">{student.name}</span>
              </p>
            )}
          </div>
        </div>

        {/* Information Grid */}
        <div className="border-line bg-surface-2/40 mt-6 space-y-2.5 rounded-xl border p-4 text-xs">
          {student.institutionalEmail ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <Mail className="text-accent size-4" />
                Email trường:
              </span>
              <a
                href={`mailto:${student.institutionalEmail}`}
                className="text-accent max-w-[240px] truncate font-mono hover:underline"
                title="Gửi email"
              >
                {student.institutionalEmail}
              </a>
            </div>
          ) : null}

          {student.phone ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <Phone className="text-accent size-4" />
                Số điện thoại:
              </span>
              <a
                href={`tel:${student.phone}`}
                className="text-fg hover:text-accent font-medium"
                title="Gọi điện"
              >
                {student.phone}
              </a>
            </div>
          ) : null}

          {formattedDob ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <Calendar className="text-fg-subtle size-4" />
                Ngày sinh:
              </span>
              <span className="text-fg font-medium">{formattedDob}</span>
            </div>
          ) : null}

          {student.placeOfBirth ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <MapPin className="text-fg-subtle size-4" />
                Quê quán:
              </span>
              <span className="text-fg text-right font-medium">{student.placeOfBirth}</span>
            </div>
          ) : null}

          {student.specialization ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <BookOpen className="text-accent size-4" />
                Chuyên ngành:
              </span>
              <span className="text-fg text-right font-medium">{student.specialization}</span>
            </div>
          ) : null}

          {student.cohort ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <span className="text-fg-muted flex shrink-0 items-center gap-2">
                <GraduationCap className="text-fg-subtle size-4" />
                Khóa đào tạo:
              </span>
              <span className="text-fg font-medium">Khóa {student.cohort}</span>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 px-4 text-xs font-semibold"
          >
            Đóng
          </Button>
        </div>
      </section>
    </div>
  );
}
