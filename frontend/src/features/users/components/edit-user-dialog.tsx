'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit, KeyRound, LoaderCircle, Lock, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { notification, notifyApiError } from '@/lib/notification';

import { resetUserPassword, updateUser } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import { ROLE_LABELS } from '../lib/profile-role-meta';
import type { User, UserStatus } from '../types/users.types';
import { EditUserConfirmModals } from './edit-user-confirm-modals';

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
  const { user: currentUser } = useRbac();
  const isCurrentUser = Boolean(currentUser?.id && user?.id && currentUser.id === user.id);
  const queryClient = useQueryClient();
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const rolesQuery = useQuery(rolesQueryOptions());
  const rolesList = rolesQuery.data ?? [];

  const roleLabelMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = { ...ROLE_LABELS };
    for (const r of rolesList) {
      if (r.code && r.name) {
        map[r.code] = r.name;
      }
    }
    return map;
  }, [rolesList]);

  const availableRoles = useMemo<RoleCode[]>(() => {
    const inactiveCodes = new Set(
      rolesList.filter((r) => r.status === 'INACTIVE').map((r) => r.code),
    );
    const customCodes = rolesList
      .filter((r) => r.status === 'ACTIVE' && !ORDERED_ROLES.includes(r.code))
      .map((r) => r.code as RoleCode);
    const merged = [...ORDERED_ROLES, ...customCodes].filter(
      (code) => !inactiveCodes.has(code) || code === user?.role,
    );
    if (user?.role && !merged.includes(user.role)) {
      merged.push(user.role);
    }
    return merged;
  }, [rolesList, user?.role]);

  const [name, setName] = useState(user?.name ?? '');
  const [institutionalEmail, setInstitutionalEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<RoleCode>(user?.role ?? 'STUDENT');
  const [selectedFaculty, setSelectedFaculty] = useState<string>(user?.facultyCodes?.[0] ?? '');
  const [selectedMajor, setSelectedMajor] = useState<string>(user?.majorCodes?.[0] ?? '');
  const [status, setStatus] = useState<UserStatus>(user?.status ?? 'ACTIVE');
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [showEnableConfirm, setShowEnableConfirm] = useState(false);
  const [showResetPasswordConfirm, setShowResetPasswordConfirm] = useState(false);
  const [isPasswordResetSuccess, setIsPasswordResetSuccess] = useState(false);
  const [isPermissionEditorOpen, setIsPermissionEditorOpen] = useState(false);

  const updateMutation = useMutation({
    mutationFn: (input: Parameters<typeof updateUser>[1]) => {
      if (!user) {
        throw new Error('No user selected');
      }
      return updateUser(user.id, input);
    },
    onSuccess: (_, variables) => {
      if (variables.status === 'DISABLED') {
        notification.success('Đã khóa tài khoản thành công. Email thông báo đã được gửi.');
        setStatus('DISABLED');
      } else if (variables.status === 'ACTIVE' && user?.status === 'DISABLED') {
        notification.success('Đã mở khóa tài khoản thành công. Email thông báo đã được gửi.');
        setStatus('ACTIVE');
      } else {
        notification.success('Cập nhật thông tin tài khoản thành công.');
        onClose();
      }
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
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
      setIsPasswordResetSuccess(true);
      setShowResetPasswordConfirm(false);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cấp lại mật khẩu.' });
    },
  });

  const facultyOptions = useMemo<SearchableSelectOption[]>(
    () =>
      options?.faculties.map((f) => ({
        value: f.code,
        label: f.name,
        sublabel: f.code,
      })) ?? [],
    [options?.faculties],
  );

  const majorOptions = useMemo<SearchableSelectOption[]>(() => {
    const list = options?.majors ?? [];
    const filtered = selectedFaculty ? list.filter((m) => m.facultyCode === selectedFaculty) : list;
    return filtered.map((m) => ({
      value: m.code,
      label: m.name,
      sublabel: m.code,
    }));
  }, [options?.majors, selectedFaculty]);

  const handleFacultyChange = (newFaculty: string) => {
    setSelectedFaculty(newFaculty);
    if (newFaculty && selectedMajor) {
      const currentMajor = options?.majors.find((m) => m.code === selectedMajor);
      if (currentMajor && currentMajor.facultyCode !== newFaculty) {
        setSelectedMajor('');
      }
    }
  };

  const handleMajorChange = (newMajor: string) => {
    setSelectedMajor(newMajor);
    if (newMajor) {
      const currentMajor = options?.majors.find((m) => m.code === newMajor);
      if (currentMajor && !selectedFaculty) {
        setSelectedFaculty(currentMajor.facultyCode);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      return;
    }
    if (!name.trim() || !institutionalEmail.trim()) {
      notification.error('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    updateMutation.mutate({
      facultyCodes: selectedFaculty ? [selectedFaculty] : [],
      institutionalEmail: institutionalEmail.trim(),
      majorCodes: selectedMajor ? [selectedMajor] : [],
      name: name.trim(),
      programIds: user.programIds ?? [],
      role,
      status,
    });
  };

  if (!isOpen || !user) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chỉnh sửa tài khoản"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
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
                className="border-line bg-surface-2 focus:border-accent focus:bg-surface focus:ring-accent/20 mt-1 h-10 w-full rounded-[9px] border px-3 text-sm text-slate-800 transition-colors outline-none hover:border-slate-300 focus:ring-2"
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
                className="border-line bg-surface-2 focus:border-accent focus:bg-surface focus:ring-accent/20 mt-1 h-10 w-full rounded-[9px] border px-3 text-sm text-slate-800 transition-colors outline-none hover:border-slate-300 focus:ring-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Vai trò hệ thống <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                className="border-line bg-surface-2 focus:border-accent focus:bg-surface focus:ring-accent/20 mt-1 h-10 w-full rounded-[9px] border px-3 text-sm font-medium text-slate-800 transition-colors outline-none hover:border-slate-300 focus:ring-2"
              >
                {availableRoles.map((roleCode) => (
                  <option key={roleCode} value={roleCode}>
                    {roleLabelMap[roleCode] ?? ROLE_LABELS[roleCode] ?? roleCode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mật khẩu tài khoản
              </label>
              <div className="mt-1">
                {isPasswordResetSuccess ? (
                  <div className="flex h-10 w-full items-center justify-between rounded-[9px] border border-emerald-200 bg-emerald-50/90 px-3 text-xs font-semibold text-emerald-700">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      Đã cấp lại mật khẩu
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowResetPasswordConfirm(true)}
                      className="h-7 px-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      Cấp lại
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowResetPasswordConfirm(true)}
                    className="h-10 w-full gap-2 rounded-[9px] border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <KeyRound className="size-4 text-slate-500" />
                    <span>Cấp lại mật khẩu</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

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

              {status === 'ACTIVE' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isCurrentUser}
                  title={
                    isCurrentUser
                      ? 'Không thể tự khóa tài khoản đang đăng nhập'
                      : 'Khóa tài khoản và thu hồi phiên đăng nhập'
                  }
                  onClick={() => setShowDisableConfirm(true)}
                  className="h-8 gap-1.5 rounded-lg border-rose-200 text-xs font-medium text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                >
                  <Lock className="size-3.5" />
                  <span>Khóa tài khoản</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setShowEnableConfirm(true)}
                  className="h-8 gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>Mở khóa tài khoản</span>
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
              Phạm vi Khoa / Ngành áp dụng
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Khoa / Viện
                </label>
                <SearchableSelect
                  options={facultyOptions}
                  value={selectedFaculty}
                  onChange={handleFacultyChange}
                  placeholder="Chọn khoa / viện"
                  searchPlaceholder="Tìm kiếm khoa / viện..."
                  clearable
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ngành đào tạo
                </label>
                <SearchableSelect
                  options={majorOptions}
                  value={selectedMajor}
                  onChange={handleMajorChange}
                  placeholder="Chọn ngành đào tạo"
                  searchPlaceholder="Tìm kiếm ngành đào tạo..."
                  clearable
                />
              </div>
            </div>
          </div>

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
              {user.role !== 'SYSTEM_ADMINISTRATOR' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsPermissionEditorOpen(true)}
                  className="h-8 gap-1.5 text-xs text-blue-700 hover:bg-blue-50"
                >
                  <Lock className="size-3.5" />
                  <span>Chỉnh quyền riêng</span>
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

        <EditUserConfirmModals
          user={user}
          isPermissionEditorOpen={isPermissionEditorOpen}
          isResetLoading={resetPasswordMutation.isPending}
          isUpdateLoading={updateMutation.isPending}
          showDisableConfirm={showDisableConfirm}
          showEnableConfirm={showEnableConfirm}
          showResetPasswordConfirm={showResetPasswordConfirm}
          onClosePermissionEditor={() => setIsPermissionEditorOpen(false)}
          onCloseDisableConfirm={() => setShowDisableConfirm(false)}
          onCloseEnableConfirm={() => setShowEnableConfirm(false)}
          onCloseResetPasswordConfirm={() => setShowResetPasswordConfirm(false)}
          onConfirmResetPassword={() => resetPasswordMutation.mutate()}
          onConfirmDisable={() => {
            updateMutation.mutate({
              facultyCodes: selectedFaculty ? [selectedFaculty] : [],
              institutionalEmail: institutionalEmail.trim(),
              majorCodes: selectedMajor ? [selectedMajor] : [],
              name: name.trim(),
              programIds: user.programIds ?? [],
              role,
              status: 'DISABLED',
            });
            setShowDisableConfirm(false);
          }}
          onConfirmEnable={() => {
            updateMutation.mutate({
              facultyCodes: selectedFaculty ? [selectedFaculty] : [],
              institutionalEmail: institutionalEmail.trim(),
              majorCodes: selectedMajor ? [selectedMajor] : [],
              name: name.trim(),
              programIds: user.programIds ?? [],
              role,
              status: 'ACTIVE',
            });
            setShowEnableConfirm(false);
          }}
        />
      </div>
    </div>
  );
}
