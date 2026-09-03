'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, UserPlus, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';
import { notification, notifyApiError } from '@/lib/notification';

import { createUser } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { UserStatus } from '../types/users.types';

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

interface CreateUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateUserDialog({ isOpen, onClose }: CreateUserDialogProps) {
  const queryClient = useQueryClient();
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const [institutionalCode, setInstitutionalCode] = useState('');
  const [name, setName] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleCode>('STUDENT');
  const [selectedFaculties, setSelectedFaculties] = useState<string[]>([]);
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [status, setStatus] = useState<UserStatus>('ACTIVE');

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      notification.success('Tạo tài khoản người dùng thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      handleClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể tạo tài khoản người dùng.' });
    },
  });

  const handleClose = () => {
    setInstitutionalCode('');
    setName('');
    setInstitutionalEmail('');
    setPassword('');
    setRole('STUDENT');
    setSelectedFaculties([]);
    setSelectedMajors([]);
    setSelectedPrograms([]);
    setStatus('ACTIVE');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionalCode.trim() || !name.trim() || !institutionalEmail.trim() || !password) {
      notification.error('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    createMutation.mutate({
      facultyCodes: selectedFaculties,
      institutionalCode: institutionalCode.trim(),
      institutionalEmail: institutionalEmail.trim(),
      majorCodes: selectedMajors,
      name: name.trim(),
      password,
      programIds: selectedPrograms,
      role,
      status,
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-4">
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b]">
              <UserPlus className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#191c1e]">Tạo tài khoản mới</h2>
              <p className="text-xs text-[#728287]">
                Thêm người dùng mới và phân quyền vai trò trên hệ thống
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="grid size-8 place-items-center rounded-lg text-[#728287] transition-colors hover:bg-[#eceef1] hover:text-[#191c1e]"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Mã định danh (MSSV / MSG) <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: 20123456 hoặc gv.cntt"
                value={institutionalCode}
                onChange={(e) => setInstitutionalCode(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Họ và tên <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Nguyễn Văn A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Email trường (@iuh.edu.vn) <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="email"
                required
                placeholder="VD: user@iuh.edu.vn"
                value={institutionalEmail}
                onChange={(e) => setInstitutionalEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#42474e]">
                Mật khẩu khởi tạo <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Tối thiểu 6 ký tự"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <Button type="button" variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {createMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Đang tạo...
                </>
              ) : (
                'Tạo tài khoản'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
