'use client';

import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { createStudent, updateStudent } from '../api/departments.api';
import type { Student } from '../types/departments.types';
import { formatStudentCohort } from './major-students-table';

interface StudentModalProps {
  isOpen: boolean;
  majorCode: string;
  onClose: () => void;
  onSuccess: () => void;
  student?: Student | null;
}

export function StudentModal({
  isOpen,
  majorCode,
  onClose,
  onSuccess,
  student,
}: StudentModalProps) {
  const isEdit = Boolean(student);
  const [studentCode, setStudentCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [cohort, setCohort] = useState('');
  const [className, setClassName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Nam');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (student) {
      setStudentCode(student.studentCode);
      setFullName(student.fullName);
      setCohort(
        student.cohort ||
          (formatStudentCohort(student) !== '-' ? formatStudentCohort(student) : ''),
      );
      setClassName(student.className ?? '');
      setDateOfBirth(student.dateOfBirth ?? '');
      setGender(student.gender || 'Nam');
      setPlaceOfBirth(student.placeOfBirth ?? '');
      setPhone(student.phone ?? '');
    } else {
      setStudentCode('');
      setFullName('');
      setCohort('');
      setClassName('');
      setDateOfBirth('');
      setGender('Nam');
      setPlaceOfBirth('');
      setPhone('');
    }
  }, [student, isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCode.trim() || !fullName.trim()) {
      toast.error('Vui lòng nhập MSSV và Họ tên sinh viên');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && student) {
        await updateStudent(majorCode, student.studentCode, {
          className: className.trim(),
          cohort: cohort.trim() || undefined,
          dateOfBirth: dateOfBirth.trim(),
          fullName: fullName.trim(),
          gender: gender.trim(),
          phone: phone.trim(),
          placeOfBirth: placeOfBirth.trim(),
        });
        toast.success(`Cập nhật thông tin sinh viên ${student.studentCode} thành công`);
      } else {
        await createStudent(majorCode, {
          className: className.trim(),
          cohort: cohort.trim() || undefined,
          dateOfBirth: dateOfBirth.trim(),
          fullName: fullName.trim(),
          gender: gender.trim(),
          phone: phone.trim(),
          placeOfBirth: placeOfBirth.trim(),
          studentCode: studentCode.trim().toUpperCase(),
        });
        toast.success(`Thêm sinh viên ${studentCode} thành công`);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Có lỗi xảy ra khi lưu thông tin sinh viên');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isEdit ? 'Chỉnh sửa sinh viên' : 'Thêm sinh viên mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Mã số sinh viên (MSSV) <span className="text-red-500">*</span>
              </label>
              <Input
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                disabled={isEdit}
                placeholder="VD: 20012345"
                required
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Họ và tên <span className="text-red-500">*</span>
              </label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Văn A"
                required
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Lớp sinh hoạt
              </label>
              <Input
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="VD: DHKTPM18A"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Khóa
              </label>
              <Input
                value={cohort}
                onChange={(e) => setCohort(e.target.value)}
                placeholder="VD: K18"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Năm sinh / Ngày sinh
              </label>
              <Input
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                placeholder="VD: 2004 hoặc 2004-05-18"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Giới tính
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Số điện thoại
              </label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="VD: 0912345678"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Quê quán / Nơi sinh
            </label>
            <Input
              value={placeOfBirth}
              onChange={(e) => setPlaceOfBirth(e.target.value)}
              placeholder="VD: TP. Hồ Chí Minh"
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : isEdit ? 'Cập nhật' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
