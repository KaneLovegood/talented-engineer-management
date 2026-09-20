'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, LoaderCircle, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';
import { notification, notifyApiError } from '@/lib/notification';

import { updateUser } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { User, UserStatus } from '../types/users.types';

const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách KSTN',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

interface EditUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
}

export function EditUserDialog({ isOpen, onClose, user }: EditUserDialogProps) {
  const queryClient = useQueryClient();
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const [name, setName] = useState(user?.name ?? '');
  const [institutionalEmail, setInstitutionalEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleCode>(user?.role ?? 'STUDENT');
  const [selectedFaculties, setSelectedFaculties] = useState<string[]>(user?.facultyCodes ?? []);
  const [selectedMajors, setSelectedMajors] = useState<string[]>(user?.majorCodes ?? []);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>(user?.programIds ?? []);
  const [status, setStatus] = useState<UserStatus>(user?.status ?? 'ACTIVE');

  const updateMutation = useMutation({
    mutationFn: (input: Parameters<typeof updateUser>[1]) => {
      if (!user) {
        throw new Error('No user selected');
      }
      return updateUser(user.id, input);
    },
    onSuccess: () => {
      notification.success('Cập nhật thông tin tài khoản thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật tài khoản.' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      return;
    }
    if (!name.trim() || !institutionalEmail.trim()) {
      notification.error('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    const payload: Parameters<typeof updateUser>[1] = {
      facultyCodes: selectedFaculties,
      institutionalEmail: institutionalEmail.trim(),
      majorCodes: selectedMajors,
      name: name.trim(),
      programIds: selectedPrograms,
      role,
      status,
    };

    if (password.trim()) {
      payload.password = password.trim();
    }

    updateMutation.mutate(payload);
  };

  if (!isOpen || !user) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="border-line flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-soft text-accent grid size-9 place-items-center rounded-lg">
              <Edit className="size-5" />
            </div>
            <div>
              <h2 className="text-fg text-lg font-bold">Cập nhật tài khoản</h2>
              <p className="text-fg-subtle text-xs">
                Mã định danh:{' '}
                <span className="text-accent font-semibold">{user.institutionalCode}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-8 place-items-center rounded-lg transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Họ và tên <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-3"
              />
            </div>

            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Email trường <span className="text-danger">*</span>
              </label>
              <input
                type="email"
                required
                value={institutionalEmail}
                onChange={(e) => setInstitutionalEmail(e.target.value)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-3"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Mật khẩu mới (Để trống nếu không đổi)
              </label>
              <input
                type="password"
                minLength={6}
                placeholder="Nhập để đổi mật khẩu mới"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-3"
              />
            </div>

            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Vai trò hệ thống <span className="text-danger">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-3"
              >
                {ROLE_CODES.map((roleCode) => (
                  <option key={roleCode} value={roleCode}>
                    {ROLE_LABELS[roleCode]} ({roleCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-fg-muted block text-xs font-semibold">
              Trạng thái tài khoản
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'DISABLED')}
              className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-3"
            >
              <option value="ACTIVE">Hoạt động (ACTIVE)</option>
              <option value="DISABLED">Vô hiệu hóa (DISABLED)</option>
            </select>
          </div>

          {/* Facultes & Majors Selection */}
          <div className="border-line bg-bg rounded-xl border p-4">
            <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
              Phạm vi Khoa / Ngành / Chương trình áp dụng
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Faculties */}
              <div>
                <label className="text-fg-muted block text-xs font-semibold">Khoa / Viện</label>
                <div className="border-line-strong mt-1 max-h-32 overflow-y-auto rounded-lg border bg-white p-2 text-xs">
                  {options?.faculties.map((f) => (
                    <label key={f.code} className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={selectedFaculties.includes(f.code)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedFaculties([...selectedFaculties, f.code]);
                          } else {
                            setSelectedFaculties(selectedFaculties.filter((c) => c !== f.code));
                          }
                        }}
                        className="border-line-strong text-accent focus:ring-accent rounded"
                      />
                      <span className="truncate">
                        {f.name} ({f.code})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Majors */}
              <div>
                <label className="text-fg-muted block text-xs font-semibold">Ngành đào tạo</label>
                <div className="border-line-strong mt-1 max-h-32 overflow-y-auto rounded-lg border bg-white p-2 text-xs">
                  {options?.majors.map((m) => (
                    <label key={m.code} className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={selectedMajors.includes(m.code)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMajors([...selectedMajors, m.code]);
                          } else {
                            setSelectedMajors(selectedMajors.filter((c) => c !== m.code));
                          }
                        }}
                        className="border-line-strong text-accent focus:ring-accent rounded"
                      />
                      <span className="truncate">
                        {m.name} ({m.code})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Programs */}
              <div>
                <label className="text-fg-muted block text-xs font-semibold">
                  Chương trình KSTN
                </label>
                <div className="border-line-strong mt-1 max-h-32 overflow-y-auto rounded-lg border bg-white p-2 text-xs">
                  {options?.programs.map((p) => (
                    <label key={p.code} className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={selectedPrograms.includes(p.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedPrograms([...selectedPrograms, p.id]);
                          } else {
                            setSelectedPrograms(selectedPrograms.filter((id) => id !== p.id));
                          }
                        }}
                        className="border-line-strong text-accent focus:ring-accent rounded"
                      />
                      <span className="truncate">
                        {p.name} ({p.code})
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              {updateMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Đang cập nhật...
                </>
              ) : (
                'Lưu thay đổi'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
