'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, UserPlus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/searchable-select';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { notification, notifyApiError } from '@/lib/notification';

import { createUser } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import { isFacultyLevelRole, isUniversityLevelRole, ROLE_LABELS } from '../lib/profile-role-meta';
import type { UserStatus } from '../types/users.types';

interface CreateUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateUserDialog({ isOpen, onClose }: CreateUserDialogProps) {
  const { user, isSystemAdmin } = useRbac();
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

  const isAllScopeUser = isSystemAdmin || Boolean(user?.roleCodes?.some(isUniversityLevelRole));
  const isFacultyScopeUser = !isAllScopeUser && Boolean(user?.roleCodes?.some(isFacultyLevelRole));
  const isMajorScopeUser =
    !isAllScopeUser &&
    !isFacultyScopeUser &&
    Boolean(user?.roleCodes?.some((r) => r === 'MAJOR_HEAD' || r === 'KSTN_PROGRAM_COORDINATOR'));

  const defaultFaculty = !isAllScopeUser ? (user?.facultyCodes?.[0] ?? '') : '';
  const defaultMajor = isMajorScopeUser ? (user?.majorCodes?.[0] ?? '') : '';

  const allowedRoles = useMemo<RoleCode[]>(() => {
    const inactiveCodes = new Set(
      rolesList.filter((r) => r.status === 'INACTIVE').map((r) => r.code),
    );
    const activeCustomAll = rolesList
      .filter((r) => r.status === 'ACTIVE' && !(ROLE_CODES as readonly string[]).includes(r.code))
      .map((r) => r.code as RoleCode);
    const activeCustomScoped = rolesList
      .filter(
        (r) =>
          r.status === 'ACTIVE' &&
          r.scopeType !== 'ALL' &&
          !(ROLE_CODES as readonly string[]).includes(r.code),
      )
      .map((r) => r.code as RoleCode);

    if (isAllScopeUser) {
      return [...(ROLE_CODES as unknown as RoleCode[]), ...activeCustomAll].filter(
        (c) => !inactiveCodes.has(c),
      );
    }
    if (isFacultyScopeUser) {
      return [
        ...(ROLE_CODES as unknown as RoleCode[]).filter((r) => !isUniversityLevelRole(r)),
        ...activeCustomScoped,
      ].filter((c) => !inactiveCodes.has(c));
    }
    return ['STUDENT'] as RoleCode[];
  }, [isAllScopeUser, isFacultyScopeUser, rolesList]);

  const [institutionalCode, setInstitutionalCode] = useState('');
  const [name, setName] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [role, setRole] = useState<RoleCode>('STUDENT');
  const [selectedFaculty, setSelectedFaculty] = useState<string>(defaultFaculty);
  const [selectedMajor, setSelectedMajor] = useState<string>(defaultMajor);
  const [status, setStatus] = useState<UserStatus>('ACTIVE');

  useEffect(() => {
    if (isOpen) {
      if (!isAllScopeUser && user?.facultyCodes?.[0]) {
        setSelectedFaculty(user.facultyCodes[0]);
      }
      if (isMajorScopeUser && user?.majorCodes?.[0]) {
        setSelectedMajor(user.majorCodes[0]);
      }
    }
  }, [isOpen, isAllScopeUser, isMajorScopeUser, user]);

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      notification.success(
        'Tạo tài khoản người dùng thành công. Thông tin mật khẩu đã được gửi về email.',
      );
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      handleClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể tạo tài khoản người dùng.' });
    },
  });

  const facultyOptions = useMemo<SearchableSelectOption[]>(() => {
    let list = options?.faculties ?? [];
    if (!isAllScopeUser && user?.facultyCodes?.length) {
      const filtered = list.filter((f) => user.facultyCodes.includes(f.code));
      if (filtered.length > 0) {
        list = filtered;
      }
    }
    return list.map((f) => ({
      value: f.code,
      label: f.name,
      sublabel: f.code,
    }));
  }, [options?.faculties, isAllScopeUser, user?.facultyCodes]);

  const majorOptions = useMemo<SearchableSelectOption[]>(() => {
    let list = options?.majors ?? [];
    if (selectedFaculty) {
      list = list.filter((m) => m.facultyCode === selectedFaculty);
    }
    if (isMajorScopeUser && user?.majorCodes?.length) {
      const filtered = list.filter((m) => user.majorCodes.includes(m.code));
      if (filtered.length > 0) {
        list = filtered;
      }
    }
    return list.map((m) => ({
      value: m.code,
      label: m.name,
      sublabel: m.code,
    }));
  }, [options?.majors, selectedFaculty, isMajorScopeUser, user?.majorCodes]);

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

  const handleClose = () => {
    setInstitutionalCode('');
    setName('');
    setInstitutionalEmail('');
    setRole('STUDENT');
    setSelectedFaculty(defaultFaculty);
    setSelectedMajor(defaultMajor);
    setStatus('ACTIVE');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionalCode.trim() || !name.trim() || !institutionalEmail.trim()) {
      notification.error('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    createMutation.mutate({
      facultyCodes: selectedFaculty ? [selectedFaculty] : [],
      institutionalCode: institutionalCode.trim(),
      institutionalEmail: institutionalEmail.trim(),
      majorCodes: selectedMajor ? [selectedMajor] : [],
      name: name.trim(),
      programIds: [],
      role,
      status,
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tạo tài khoản mới"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="border-line flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-soft text-accent grid size-9 place-items-center rounded-lg">
              <UserPlus className="size-5" />
            </div>
            <div>
              <h2 className="text-fg text-lg font-bold">Tạo tài khoản mới</h2>
              <p className="text-fg-subtle text-xs">
                Thêm người dùng mới và phân quyền vai trò trên hệ thống
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-8 place-items-center rounded-lg transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Mã định danh (MSSV / MSG) <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: 20123456 hoặc gv.cntt"
                value={institutionalCode}
                onChange={(e) => setInstitutionalCode(e.target.value)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-1"
              />
            </div>

            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Họ và tên <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Nguyễn Văn A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-1"
              />
            </div>
          </div>

          <div>
            <label className="text-fg-muted block text-xs font-semibold">
              Email trường (@iuh.edu.vn) <span className="text-danger">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="VD: user@iuh.edu.vn"
              value={institutionalEmail}
              onChange={(e) => setInstitutionalEmail(e.target.value)}
              className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-1"
            />
            <p className="mt-1 text-xs text-slate-500">
              Mật khẩu khởi tạo sẽ được hệ thống tạo tự động và gửi về email này sau khi tạo tài
              khoản.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Vai trò hệ thống <span className="text-danger">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-1"
              >
                {allowedRoles.map((roleCode) => (
                  <option key={roleCode} value={roleCode}>
                    {roleLabelMap[roleCode] ?? ROLE_LABELS[roleCode] ?? roleCode}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-fg-muted block text-xs font-semibold">
                Trạng thái tài khoản
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'DISABLED')}
                className="border-line-strong focus:border-accent focus:ring-accent/20 mt-1 h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-1"
              >
                <option value="ACTIVE">Hoạt động</option>
                <option value="DISABLED">Khóa tài khoản</option>
              </select>
            </div>
          </div>

          {/* Faculties & Majors Selection */}
          <div className="border-line bg-bg rounded-xl border p-4">
            <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
              Phạm vi Khoa / Ngành áp dụng
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Faculties */}
              <div>
                <label className="text-fg-muted mb-1 block text-xs font-semibold">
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

              {/* Majors */}
              <div>
                <label className="text-fg-muted mb-1 block text-xs font-semibold">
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

          <div className="flex items-center justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-accent hover:bg-accent-strong text-white"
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
