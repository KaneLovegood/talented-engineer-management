'use client';

import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { createMajor, updateMajor } from '../api/departments.api';
import type { Faculty, Major } from '../types/departments.types';

interface MajorModalProps {
  faculties: Faculty[];
  isOpen: boolean;
  major?: Major | null;
  onClose: () => void;
  onSuccess: () => void;
  selectedFacultyCode?: string;
}

export function MajorModal({
  faculties,
  isOpen,
  major,
  onClose,
  onSuccess,
  selectedFacultyCode,
}: MajorModalProps) {
  const isEdit = Boolean(major);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [facultyCode, setFacultyCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (major) {
      setCode(major.code);
      setName(major.name);
      setFacultyCode(major.facultyCode);
    } else {
      setCode('');
      setName('');
      setFacultyCode(selectedFacultyCode || (faculties[0]?.code ?? ''));
    }
  }, [major, isOpen, selectedFacultyCode, faculties]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !facultyCode) {
      toast.error('Vui lòng điền đầy đủ các thông tin bắt buộc');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && major) {
        await updateMajor(major.code, { name: name.trim() });
        toast.success(`Cập nhật thông tin ngành ${major.code} thành công`);
      } else {
        await createMajor({
          code: code.trim().toUpperCase(),
          facultyCode,
          name: name.trim(),
        });
        toast.success(`Tạo ngành ${code.toUpperCase()} thành công`);
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Có lỗi xảy ra khi lưu ngành');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isEdit ? 'Chỉnh sửa Ngành' : 'Thêm Ngành mới'}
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
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Khoa trực thuộc <span className="text-red-500">*</span>
            </label>
            <select
              value={facultyCode}
              onChange={(e) => setFacultyCode(e.target.value)}
              disabled={isEdit}
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {faculties.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Mã ngành <span className="text-red-500">*</span>
            </label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={isEdit}
              placeholder="VD: SE"
              required
              className="h-9 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tên ngành <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Kỹ thuật Phần mềm"
              required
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
