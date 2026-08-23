'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckSquare, LoaderCircle, UserCheck, UserPlus, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';
import { addCoordinator } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { AddCoordinatorInput } from '../types/users.types';

interface AddCoordinatorDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddCoordinatorDialog({ isOpen, onClose }: AddCoordinatorDialogProps) {
  const queryClient = useQueryClient();
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  const [mode, setMode] = useState<'SELECT_EXISTING' | 'CREATE_NEW'>('SELECT_EXISTING');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [name, setName] = useState('');
  const [institutionalCode, setInstitutionalCode] = useState('');
  const [email, setEmail] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [selectedRuleSets, setSelectedRuleSets] = useState<string[]>([]);

  const addMutation = useMutation({
    mutationFn: (input: AddCoordinatorInput) => addCoordinator(input),
    onSuccess: () => {
      notification.success('Phân công Người phụ trách thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      handleClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể thêm hoặc phân công Người phụ trách.' });
    },
  });

  const handleClose = () => {
    setSelectedUserId('');
    setName('');
    setInstitutionalCode('');
    setEmail('');
    setMajorCode('');
    setSelectedPrograms([]);
    setSelectedRuleSets([]);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'SELECT_EXISTING') {
      if (!selectedUserId) {
        notification.error('Vui lòng chọn cán bộ / giảng viên.');
        return;
      }
      addMutation.mutate({
        userId: selectedUserId,
        programCodes: selectedPrograms,
        scoringRuleSetIds: selectedRuleSets,
      });
    } else {
      if (!name.trim() || !institutionalCode.trim() || !email.trim()) {
        notification.error('Vui lòng điền đầy đủ họ tên, mã định danh và email.');
        return;
      }
      addMutation.mutate({
        name: name.trim(),
        institutionalCode: institutionalCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        majorCodes: majorCode ? [majorCode] : [],
        programCodes: selectedPrograms,
        scoringRuleSetIds: selectedRuleSets,
      });
    }
  };

  if (!isOpen) return null;

  const availableUsers = options?.availableUsers ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="grid size-10 place-items-center rounded-xl bg-[#002b6b] text-white shadow-md shadow-[#002b6b]/20">
              <UserPlus className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#191c1e]">
                Thêm / Phân công Người phụ trách
              </h2>
              <p className="text-xs text-[#728287]">
                Chỉ định giảng viên phụ trách chương trình KSTN và phân quyền bộ tiêu chí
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

        {/* Tab switch mode */}
        <div className="mt-4 flex gap-2 rounded-xl bg-[#f2f4f7] p-1">
          <button
            type="button"
            onClick={() => setMode('SELECT_EXISTING')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'SELECT_EXISTING'
                ? 'bg-white text-[#002b6b] shadow-xs'
                : 'text-[#5c6b73] hover:text-[#191c1e]'
            }`}
          >
            Chọn từ Cán bộ / Giảng viên hiện có
          </button>
          <button
            type="button"
            onClick={() => setMode('CREATE_NEW')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'CREATE_NEW'
                ? 'bg-white text-[#002b6b] shadow-xs'
                : 'text-[#5c6b73] hover:text-[#191c1e]'
            }`}
          >
            Tạo tài khoản Người phụ trách mới
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'SELECT_EXISTING' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Chọn Cán bộ / Giảng viên: <span className="text-red-500">*</span>
              </label>
              {availableUsers.length > 0 ? (
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#002b6b]/10"
                  required
                >
                  <option value="">-- Chọn giảng viên / người dùng --</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.code}) - {u.email}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-amber-600 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                  Không tìm thấy cán bộ nào trong khoa/ngành hoặc tất cả đã là Người phụ trách. Bạn có thể chuyển sang tab &quot;Tạo tài khoản mới&quot;.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Họ và tên <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: PGS. TS. Nguyễn Văn A"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                  required={mode === 'CREATE_NEW'}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mã định danh (MSGV) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ví dụ: GV0099"
                    value={institutionalCode}
                    onChange={(e) => setInstitutionalCode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 uppercase outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                    required={mode === 'CREATE_NEW'}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email trường <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="gv@university.edu.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                    required={mode === 'CREATE_NEW'}
                  />
                </div>
              </div>
              {options?.majors.length ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngành trực thuộc:
                  </label>
                  <select
                    value={majorCode}
                    onChange={(e) => setMajorCode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                  >
                    <option value="">-- Chọn ngành --</option>
                    {options.majors.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          )}

          {/* Section: Assigned Programs */}
          <div className="rounded-xl border border-slate-200 bg-[#f7f9fc] p-3.5">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-[#002b6b]" />
              <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                Phân công Chương trình KSTN
              </h3>
            </div>
            <div className="mt-2.5 max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
              {options?.programs.length ? (
                <div className="space-y-1">
                  {options.programs.map((program) => (
                    <label
                      key={program.code}
                      className="flex cursor-pointer items-center justify-between rounded-md p-1.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedPrograms.includes(program.code)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPrograms([...selectedPrograms, program.code]);
                            } else {
                              setSelectedPrograms(
                                selectedPrograms.filter((c) => c !== program.code),
                              );
                            }
                          }}
                          className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                        />
                        <span className="text-xs font-medium text-slate-900">
                          {program.name}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        {program.code}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="p-2 text-center text-xs text-slate-500">
                  Không có chương trình nào khả dụng trong phạm vi quản lý.
                </p>
              )}
            </div>
          </div>

          {/* Section: Delegated Rule Sets */}
          <div className="rounded-xl border border-slate-200 bg-[#f7f9fc] p-3.5">
            <div className="flex items-center gap-2">
              <CheckSquare className="size-4 text-[#002b6b]" />
              <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                Ủy quyền Bộ tiêu chí đánh giá
              </h3>
            </div>
            <div className="mt-2.5 max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
              {options?.ruleSets.length ? (
                <div className="space-y-1">
                  {options.ruleSets.map((rs) => (
                    <label
                      key={rs.id}
                      className="flex cursor-pointer items-center justify-between rounded-md p-1.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedRuleSets.includes(rs.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedRuleSets([...selectedRuleSets, rs.id]);
                            } else {
                              setSelectedRuleSets(selectedRuleSets.filter((id) => id !== rs.id));
                            }
                          }}
                          className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                        />
                        <span className="text-xs font-medium text-slate-900">{rs.name}</span>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="p-2 text-center text-xs text-slate-500">
                  Không có bộ tiêu chí nào khả dụng để phân quyền.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              className="rounded-xl px-4 text-xs font-semibold text-slate-600"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={addMutation.isPending}
              className="gap-1.5 rounded-xl bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-md hover:bg-[#002050]"
            >
              {addMutation.isPending ? (
                <>
                  <LoaderCircle className="size-3.5 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <UserCheck className="size-3.5" />
                  Xác nhận phân công
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
