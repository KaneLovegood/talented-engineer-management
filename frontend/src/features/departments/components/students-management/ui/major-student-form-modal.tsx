'use client';

import { Pencil, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { formatStudentCohort } from '@/features/departments/components/major-students-table';
import type {
  CreateStudentInput,
  Major,
  Student,
  UpdateStudentInput,
} from '@/features/departments/types/departments.types';
import { StudentAvatar } from '@/features/programs/components/student-avatar';

import {
  formatStudentDob,
  resolveStudentUnitDisplay,
  STUDENT_GENDER_OPTIONS,
} from '../lib/students-view-constants';

function ModalBackdrop({
  children,
  disabled = false,
  isOpen,
  onClose,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  isOpen: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disabled) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!disabled) {
          onClose();
        }
      }}
      className="animate-in fade-in fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-xs duration-150 sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="animate-in slide-in-from-bottom sm:zoom-in-95 sm:slide-in-from-bottom-0 w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-6 dark:bg-[#1e1f20] dark:ring-neutral-800"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-neutral-700" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface MajorStudentFormModalProps {
  defaultMajorCode: string;
  isOpen: boolean;
  isPending: boolean;
  manageableMajors: Major[];
  onClose: () => void;
  onCreate: (majorCode: string, input: CreateStudentInput) => void;
  onUpdate: (majorCode: string, studentCode: string, input: UpdateStudentInput) => void;
  student: Student | null;
}

const INPUT_CLASS =
  'border-line/90 bg-white text-fg focus:border-accent focus:ring-accent/15 mt-1 h-10 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800/80';

export function MajorStudentFormModal({
  defaultMajorCode,
  isOpen,
  isPending,
  manageableMajors,
  onClose,
  onCreate,
  onUpdate,
  student,
}: MajorStudentFormModalProps) {
  const isEditing = Boolean(student);
  const [majorCode, setMajorCode] = useState(student?.majorCode || defaultMajorCode);
  const [studentCode, setStudentCode] = useState(student?.studentCode || '');
  const [fullName, setFullName] = useState(student?.fullName || '');
  const [className, setClassName] = useState(student?.className || '');
  const [cohort, setCohort] = useState(student?.cohort || '');
  const [dateOfBirth, setDateOfBirth] = useState(student?.dateOfBirth || '');
  const [gender, setGender] = useState(student?.gender || '');
  const [phone, setPhone] = useState(student?.phone || '');
  const [placeOfBirth, setPlaceOfBirth] = useState(student?.placeOfBirth || '');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      return;
    }
    if (isEditing && student) {
      onUpdate(student.majorCode, student.studentCode, {
        className: className.trim(),
        cohort: cohort.trim(),
        dateOfBirth: dateOfBirth || undefined,
        fullName: fullName.trim(),
        gender: gender.trim(),
        phone: phone.trim(),
        placeOfBirth: placeOfBirth.trim(),
      });
      return;
    }

    const targetMajor = majorCode || manageableMajors[0]?.code || '';
    if (!targetMajor || !studentCode.trim()) {
      return;
    }
    onCreate(targetMajor, {
      className: className.trim() || undefined,
      cohort: cohort.trim() || undefined,
      dateOfBirth: dateOfBirth || undefined,
      fullName: fullName.trim(),
      gender: gender.trim() || undefined,
      phone: phone.trim() || undefined,
      placeOfBirth: placeOfBirth.trim() || undefined,
      studentCode: studentCode.trim().toUpperCase(),
    });
  };

  return (
    <ModalBackdrop isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-neutral-800">
        <h3 className="text-fg text-base font-bold sm:text-lg">
          {isEditing ? 'Chỉnh sửa thông tin sinh viên' : 'Thêm sinh viên vào ngành'}
        </h3>
        <button
          type="button"
          disabled={isPending}
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="text-fg-muted hover:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-full transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 max-h-[75dvh] space-y-3.5 overflow-y-auto pr-0.5"
      >
        {!isEditing && manageableMajors.length > 1 ? (
          <div>
            <label htmlFor="student-form-major" className="text-fg block text-xs font-semibold">
              Ngành đào tạo <span className="text-rose-600">*</span>
            </label>
            <select
              id="student-form-major"
              required
              value={majorCode}
              onChange={(e) => setMajorCode(e.target.value)}
              className={INPUT_CLASS}
            >
              {manageableMajors.map((major) => (
                <option key={major.code} value={major.code}>
                  {major.name} ({major.code})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="student-form-code" className="text-fg block text-xs font-semibold">
              Mã sinh viên (MSSV) <span className="text-rose-600">*</span>
            </label>
            <input
              id="student-form-code"
              type="text"
              required
              disabled={isEditing}
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
              placeholder="VD: 22666191"
              className={`${INPUT_CLASS} font-mono ${isEditing ? 'bg-surface-2 text-fg-muted' : ''}`}
            />
          </div>

          <div>
            <label htmlFor="student-form-name" className="text-fg block text-xs font-semibold">
              Họ và tên <span className="text-rose-600">*</span>
            </label>
            <input
              id="student-form-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Văn An"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="student-form-class" className="text-fg block text-xs font-semibold">
              Lớp hành chính
            </label>
            <input
              id="student-form-class"
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="VD: DHKTPM18A"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="student-form-cohort" className="text-fg block text-xs font-semibold">
              Khóa
            </label>
            <input
              id="student-form-cohort"
              type="text"
              value={cohort}
              onChange={(e) => setCohort(e.target.value.toUpperCase())}
              placeholder="Tự nhận diện nếu để trống (VD: K18)"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="student-form-dob" className="text-fg block text-xs font-semibold">
              Ngày sinh
            </label>
            <input
              id="student-form-dob"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="student-form-gender" className="text-fg block text-xs font-semibold">
              Giới tính
            </label>
            <select
              id="student-form-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Chọn giới tính</option>
              {STUDENT_GENDER_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="student-form-phone" className="text-fg block text-xs font-semibold">
              Số điện thoại
            </label>
            <input
              id="student-form-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="VD: 0912345678"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="student-form-pob" className="text-fg block text-xs font-semibold">
              Nơi sinh / Quê quán
            </label>
            <input
              id="student-form-pob"
              type="text"
              value={placeOfBirth}
              onChange={(e) => setPlaceOfBirth(e.target.value)}
              placeholder="VD: TP. Hồ Chí Minh"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            disabled={isPending}
            onClick={onClose}
            className="h-10 px-5 text-sm font-semibold"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="drive-primary"
            shape="pill"
            disabled={isPending || !fullName.trim() || (!isEditing && !studentCode.trim())}
            className="h-10 px-6 text-sm font-semibold shadow-xs"
          >
            {isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Thêm sinh viên'}
          </Button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

interface MajorStudentDetailModalProps {
  canManage: boolean;
  facultyNameMap: Map<string, string>;
  majorNameMap: Map<string, string>;
  onClose: () => void;
  onEdit: (student: Student) => void;
  student: Student | null;
}

export function MajorStudentDetailModal({
  canManage,
  facultyNameMap,
  majorNameMap,
  onClose,
  onEdit,
  student,
}: MajorStudentDetailModalProps) {
  if (!student) {
    return null;
  }

  const unit = resolveStudentUnitDisplay(student, facultyNameMap, majorNameMap);
  const cohortLabel = formatStudentCohort(student);
  const dobLabel = formatStudentDob(student.dateOfBirth);

  return (
    <ModalBackdrop isOpen={Boolean(student)} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <StudentAvatar avatarUrl={student.avatarUrl} name={student.fullName} size="lg" />
          <div className="min-w-0">
            <h3 className="text-fg truncate text-base font-bold sm:text-lg">{student.fullName}</h3>
            <div className="mt-0.5 flex items-center gap-1 font-mono text-xs text-slate-500">
              <span>{student.studentCode}</span>
              <CopyButton value={student.studentCode} label="Sao chép MSSV" />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông tin sinh viên"
          className="text-fg-muted hover:bg-surface-2 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>

      <dl className="bg-drive-card/70 mt-4 grid grid-cols-1 gap-x-6 gap-y-3 rounded-2xl p-4 text-xs sm:grid-cols-2 sm:text-sm dark:bg-neutral-800/70">
        <div>
          <dt className="text-fg-muted text-xs">Ngành đào tạo</dt>
          <dd className="text-fg mt-0.5 font-semibold">{unit.primary}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Khoa</dt>
          <dd className="text-fg mt-0.5 font-semibold">{unit.secondary || '—'}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Khóa / Lớp</dt>
          <dd className="text-fg mt-0.5 font-semibold">
            {cohortLabel}
            {student.className ? ` · ${student.className}` : ''}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Email</dt>
          <dd className="text-fg mt-0.5 font-semibold break-all">{student.email || '—'}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Ngày sinh</dt>
          <dd className="text-fg mt-0.5 font-semibold tabular-nums">{dobLabel}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Giới tính</dt>
          <dd className="text-fg mt-0.5 font-semibold">{student.gender || '—'}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Số điện thoại</dt>
          <dd className="text-fg mt-0.5 font-semibold tabular-nums">{student.phone || '—'}</dd>
        </div>
        <div>
          <dt className="text-fg-muted text-xs">Nơi sinh / Quê quán</dt>
          <dd className="text-fg mt-0.5 font-semibold">{student.placeOfBirth || '—'}</dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="ghost"
          shape="pill"
          onClick={onClose}
          className="h-10 px-5 text-sm font-semibold"
        >
          Đóng
        </Button>
        {canManage ? (
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            onClick={() => {
              onClose();
              onEdit(student);
            }}
            className="h-10 px-5 text-sm font-semibold shadow-xs"
          >
            <Pencil className="mr-1.5 size-4" aria-hidden="true" />
            <span>Chỉnh sửa</span>
          </Button>
        ) : null}
      </div>
    </ModalBackdrop>
  );
}
