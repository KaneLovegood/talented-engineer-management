'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Edit,
  KeyRound,
  LoaderCircle,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { notification, notifyApiError } from '@/lib/notification';

import { resetUserPassword, updateUser } from '../api/users.api';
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

const ORDERED_ROLES: RoleCode[] = [
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
  'STUDENT',
];

interface EditUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onViewPermissions?: (user: User) => void;
}

export function EditUserDialog({ isOpen, onClose, user, onViewPermissions }: EditUserDialogProps) {
  const queryClient = useQueryClient();
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const [name, setName] = useState(user?.name ?? '');
  const [institutionalEmail, setInstitutionalEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<RoleCode>(user?.role ?? 'STUDENT');
  const [selectedFaculties, setSelectedFaculties] = useState<string[]>(user?.facultyCodes ?? []);
  const [selectedMajors, setSelectedMajors] = useState<string[]>(user?.majorCodes ?? []);
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>(user?.programIds ?? []);
  const [status, setStatus] = useState<UserStatus>(user?.status ?? 'ACTIVE');
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [showResetPasswordConfirm, setShowResetPasswordConfirm] = useState(false);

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

  const resetPasswordMutation = useMutation({
    mutationFn: () => {
      if (!user) {
        throw new Error('No user selected');
      }
      return resetUserPassword(user.id);
    },
    onSuccess: (data) => {
      notification.success(
        data.message ||
          'Đã cấp lại mật khẩu thành công. Thông tin mật khẩu mới đã được gửi về email của người dùng.',
      );
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      setShowResetPasswordConfirm(false);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cấp lại mật khẩu.' });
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

    updateMutation.mutate(payload);
  };

  if (!isOpen || !user) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent/10 text-accent grid size-9 place-items-center rounded-lg">
              <Edit className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Cập nhật tài khoản</h2>
              <p className="text-xs text-slate-500">
                Mã định danh:{' '}
                <span className="text-accent font-mono font-semibold">
                  {user.institutionalCode}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Name & Email */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Họ và tên <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-[9px] border border-[#E4E8EF] bg-[#F6F8FB] px-3 text-sm text-slate-800 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email trường <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={institutionalEmail}
                onChange={(e) => setInstitutionalEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-[9px] border border-[#E4E8EF] bg-[#F6F8FB] px-3 text-sm text-slate-800 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Role & Reset Password */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Vai trò hệ thống <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                className="mt-1 h-10 w-full rounded-[9px] border border-[#E4E8EF] bg-[#F6F8FB] px-3 text-sm font-medium text-slate-800 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
              >
                {ORDERED_ROLES.map((roleCode) => (
                  <option key={roleCode} value={roleCode}>
                    {ROLE_LABELS[roleCode]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mật khẩu tài khoản
              </label>
              {!showResetPasswordConfirm ? (
                <div className="mt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowResetPasswordConfirm(true)}
                    className="h-10 w-full gap-2 rounded-[9px] border-amber-300 bg-amber-50/70 text-xs font-semibold text-amber-800 hover:bg-amber-100 hover:text-amber-900"
                  >
                    <KeyRound className="size-4 text-amber-600" />
                    <span>Cấp lại mật khẩu</span>
                  </Button>
                </div>
              ) : (
                <div className="mt-1 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <p className="font-semibold text-amber-950">Xác nhận cấp lại mật khẩu?</p>
                  <p className="mt-0.5 text-[11px] text-amber-800">
                    Mật khẩu mới sẽ được tạo ngẫu nhiên và gửi trực tiếp về email người dùng.
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={resetPasswordMutation.isPending}
                      onClick={() => resetPasswordMutation.mutate()}
                      className="h-7 rounded-md bg-amber-600 px-2.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      {resetPasswordMutation.isPending ? (
                        <>
                          <LoaderCircle className="mr-1 size-3 animate-spin" />
                          Đang cấp...
                        </>
                      ) : (
                        'Xác nhận cấp'
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowResetPasswordConfirm(false)}
                      className="h-7 rounded-md border-amber-300 text-xs text-amber-800 hover:bg-amber-100"
                    >
                      Hủy
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Status Section */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800">Trạng thái tài khoản</span>
                  {status === 'ACTIVE' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Đang hoạt động
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <span className="size-1.5 rounded-full bg-rose-500" />
                      Đã khóa
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {status === 'ACTIVE'
                    ? 'Tài khoản đang có hiệu lực và được phép đăng nhập vào hệ thống.'
                    : 'Tài khoản đang bị khóa và không thể đăng nhập cho đến khi được mở khóa lại.'}
                </p>
              </div>

              {/* Action Button */}
              {status === 'ACTIVE' && !showDisableConfirm && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDisableConfirm(true)}
                  className="h-8 gap-1.5 rounded-lg border-rose-200 text-xs font-medium text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                >
                  <Lock className="size-3.5" />
                  <span>Khóa tài khoản</span>
                </Button>
              )}
            </div>

            {showDisableConfirm && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <div className="flex items-center gap-1.5 font-bold text-rose-900">
                  <AlertTriangle className="size-4 text-rose-600" />
                  <span>Xác nhận khóa tài khoản?</span>
                </div>
                <p className="mt-1 text-rose-700">
                  Người dùng này sẽ bị khóa phiên làm việc và không thể đăng nhập vào hệ thống. Bạn
                  có thể mở khóa lại bất kỳ lúc nào.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setStatus('DISABLED');
                      setShowDisableConfirm(false);
                    }}
                    className="h-7 rounded-md bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Xác nhận khóa
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDisableConfirm(false)}
                    className="h-7 rounded-md border-rose-200 text-xs text-rose-800 hover:bg-rose-100"
                  >
                    Hủy bỏ
                  </Button>
                </div>
              </div>
            )}

            {status === 'DISABLED' && (
              <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-800">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="size-4 shrink-0 text-amber-600" />
                  <span>Tài khoản hiện đang bị khóa.</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setStatus('ACTIVE')}
                  className="h-7 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="mr-1 size-3.5" /> Mở khóa tài khoản
                </Button>
              </div>
            )}
          </div>

          {/* Faculties & Majors Selection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
              Phạm vi Khoa / Ngành / Chương trình áp dụng
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Faculties */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">Khoa / Viện</label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#E4E8EF] bg-white p-2 text-xs">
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
                        className="text-accent focus:ring-accent rounded border-slate-300"
                      />
                      <span className="truncate">{f.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Majors */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">Ngành đào tạo</label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#E4E8EF] bg-white p-2 text-xs">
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
                        className="text-accent focus:ring-accent rounded border-slate-300"
                      />
                      <span className="truncate">{m.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Programs */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Chương trình KSTN
                </label>
                <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-[#E4E8EF] bg-white p-2 text-xs">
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
                        className="text-accent focus:ring-accent rounded border-slate-300"
                      />
                      <span className="truncate">{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-between pt-4">
            <div>
              {onViewPermissions && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onViewPermissions(user)}
                  className="h-8 gap-1.5 text-xs text-blue-700 hover:bg-blue-50"
                >
                  <Lock className="size-3.5" />
                  <span>Xem quyền hiệu lực</span>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-3">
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
          </div>
        </form>
      </div>
    </div>
  );
}
