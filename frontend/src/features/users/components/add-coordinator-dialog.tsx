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
  const [password, setPassword] = useState('');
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
    setPassword('');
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
        programIds: selectedPrograms,
        scoringRuleSetIds: selectedRuleSets,
      });
    } else {
      if (!name.trim() || !institutionalCode.trim() || !email.trim()) {
        notification.error('Vui lòng điền đầy đủ họ tên, mã định danh và email.');
        return;
      }
      if (password.length < 12) {
        notification.error('Mật khẩu khởi tạo phải có ít nhất 12 ký tự.');
        return;
      }
      addMutation.mutate({
        name: name.trim(),
        institutionalCode: institutionalCode.trim().toUpperCase(),
        email: email.trim().toLowerCase(),
        password,
        majorCodes: majorCode ? [majorCode] : [],
        programIds: selectedPrograms,
        scoringRuleSetIds: selectedRuleSets,
      });
    }
  };

  if (!isOpen) {
    return null;
  }

  const availableUsers = options?.availableUsers ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="border-line flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent shadow-accent/20 grid size-10 place-items-center rounded-xl text-white shadow-md">
              <UserPlus className="size-5" />
            </div>
            <div>
              <h2 className="text-fg text-lg font-bold">Thêm / Phân công Người phụ trách</h2>
              <p className="text-fg-subtle text-xs">
                Chỉ định giảng viên phụ trách chương trình KSTN và phân quyền bộ tiêu chí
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

        {/* Tab switch mode */}
        <div className="bg-surface-2 mt-4 flex gap-2 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setMode('SELECT_EXISTING')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'SELECT_EXISTING'
                ? 'text-accent bg-white shadow-xs'
                : 'text-fg-subtle hover:text-fg'
            }`}
          >
            Chọn từ Cán bộ / Giảng viên hiện có
          </button>
          <button
            type="button"
            onClick={() => setMode('CREATE_NEW')}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'CREATE_NEW'
                ? 'text-accent bg-white shadow-xs'
                : 'text-fg-subtle hover:text-fg'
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
                  className="focus:border-accent focus:ring-accent/10 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none focus:ring-1"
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
                <p className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 text-xs text-slate-600">
                  Không tìm thấy cán bộ nào trong khoa/ngành hoặc tất cả đã là Người phụ trách. Bạn
                  có thể chuyển sang tab &quot;Tạo tài khoản mới&quot;.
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
                  className="focus:border-accent focus:ring-accent/10 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2"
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
                    className="focus:border-accent focus:ring-accent/10 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 uppercase outline-none focus:ring-2"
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
                    className="focus:border-accent focus:ring-accent/10 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2"
                    required={mode === 'CREATE_NEW'}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mật khẩu khởi tạo <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  placeholder="Ít nhất 12 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="focus:border-accent focus:ring-accent/10 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2"
                  required={mode === 'CREATE_NEW'}
                />
              </div>
              {options?.majors.length ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngành trực thuộc:
                  </label>
                  <select
                    value={majorCode}
                    onChange={(e) => setMajorCode(e.target.value)}
                    className="focus:border-accent focus:ring-accent/10 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2"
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
          <div className="bg-bg rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center gap-2">
              <BookOpen className="text-accent size-4" />
              <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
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
                          checked={selectedPrograms.includes(program.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPrograms([...selectedPrograms, program.id]);
                            } else {
                              setSelectedPrograms(
                                selectedPrograms.filter((id) => id !== program.id),
                              );
                            }
                          }}
                          className="text-accent focus:ring-accent size-4 rounded border-slate-300"
                        />
                        <span className="text-xs font-medium text-slate-900">{program.name}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">{program.code}</span>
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
          <div className="bg-bg rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center gap-2">
              <CheckSquare className="text-accent size-4" />
              <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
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
                          className="text-accent focus:ring-accent size-4 rounded border-slate-300"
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
              className="bg-accent hover:bg-accent-strong gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-md"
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
