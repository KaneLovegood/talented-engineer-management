'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, LoaderCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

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

  const [name, setName] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleCode>('STUDENT');
  const [selectedFaculties, setSelectedFaculties] = useState<string[]>([]);
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [status, setStatus] = useState<UserStatus>('ACTIVE');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setInstitutionalEmail(user.email);
      setPassword('');
      setRole(user.role);
      setSelectedFaculties(user.facultyCodes ?? []);
      setSelectedMajors(user.majorCodes ?? []);
      setSelectedPrograms(user.programIds ?? []);
      setStatus(user.status);
    }
  }, [user]);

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
        <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-4">
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b]">
              <Edit className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#191c1e]">Cập nhật tài khoản</h2>
              <p className="text-xs text-[#728287]">
                Mã định danh:{' '}
                <span className="font-semibold text-[#002b6b]">{user.institutionalCode}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-[#728287] transition-colors hover:bg-[#eceef1] hover:text-[#191c1e]"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Họ và tên <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Email trường <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="email"
                required
                value={institutionalEmail}
                onChange={(e) => setInstitutionalEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Mật khẩu mới (Để trống nếu không đổi)
              </label>
              <input
                type="password"
                minLength={6}
                placeholder="Nhập để đổi mật khẩu mới"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Vai trò hệ thống <span className="text-[#ba1a1a]">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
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
            <label className="block text-xs font-semibold text-[#42474e]">
              Trạng thái tài khoản
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'DISABLED')}
              className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
            >
              <option value="ACTIVE">Hoạt động (ACTIVE)</option>
              <option value="DISABLED">Vô hiệu hóa (DISABLED)</option>
            </select>
          </div>

          {/* Facultes & Majors Selection */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4">
            <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              Phạm vi Khoa / Ngành / Chương trình áp dụng
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Faculties */}
              <div>
                <label className="block text-xs font-semibold text-[#42474e]">Khoa / Viện</label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#c4c6d2] bg-white p-2 text-xs">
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
                        className="rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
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
                <label className="block text-xs font-semibold text-[#42474e]">Ngành đào tạo</label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#c4c6d2] bg-white p-2 text-xs">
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
                        className="rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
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
                <label className="block text-xs font-semibold text-[#42474e]">
                  Chương trình KSTN
                </label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#c4c6d2] bg-white p-2 text-xs">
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
                        className="rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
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
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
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
