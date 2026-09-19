'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckSquare, LoaderCircle, Sliders, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';

import { assignCoordinatorDelegation } from '../api/users.api';
import { userCreationOptionsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { CoordinatorDelegation, UserCreationOptions } from '../types/users.types';

interface CoordinatorAssignmentDialogProps {
  coordinator: CoordinatorDelegation | null;
  isOpen: boolean;
  onClose: () => void;
}

interface CoordinatorAssignmentContentProps {
  coordinator: CoordinatorDelegation;
  onClose: () => void;
  options: UserCreationOptions | undefined;
}

function CoordinatorAssignmentContent({
  coordinator,
  onClose,
  options,
}: CoordinatorAssignmentContentProps) {
  const queryClient = useQueryClient();
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>(() =>
    coordinator.assignedPrograms.map((p) => p.id),
  );
  const [selectedRuleSets, setSelectedRuleSets] = useState<string[]>(() =>
    coordinator.delegatedRuleSets.map((rs) => rs.id),
  );

  const assignMutation = useMutation({
    mutationFn: (input: { programIds: string[]; scoringRuleSetIds: string[] }) => {
      return assignCoordinatorDelegation(coordinator.id, input);
    },
    onSuccess: () => {
      notification.success('Phân quyền Người phụ trách thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể phân quyền cho Người phụ trách.' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    assignMutation.mutate({
      programIds: selectedPrograms,
      scoringRuleSetIds: selectedRuleSets,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-4">
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b]">
              <Sliders className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#191c1e]">Phân quyền Người phụ trách</h2>
              <p className="text-xs text-[#728287]">
                Gán quyền quản lý chương trình và bộ tiêu chí cho{' '}
                <span className="font-semibold text-[#002b6b]">{coordinator.name}</span> (
                {coordinator.institutionalCode})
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {/* Section 1: Assigned Programs */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-[#002b6b]" />
              <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                1. Phân công chương trình học KSTN
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#728287]">
              Người phụ trách được phân công chương trình sẽ có quyền quản lý chương trình và bộ
              tiêu chí gắn liền.
            </p>

            <div className="mt-3 max-h-44 overflow-y-auto rounded-lg border border-[#c4c6d2] bg-white p-2">
              {options?.programs.length ? (
                <div className="space-y-1">
                  {options.programs.map((program) => (
                    <label
                      key={program.code}
                      className="flex cursor-pointer items-center justify-between rounded-md p-2 transition-colors hover:bg-[#f2f4f7]"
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
                          className="rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
                        />
                        <div>
                          <div className="text-xs font-semibold text-[#191c1e]">{program.name}</div>
                          <div className="text-[11px] text-[#728287]">Mã: {program.code}</div>
                        </div>
                      </div>
                      <span className="rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-medium text-purple-700">
                        Ngành {program.majorCode}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-gray-400">
                  Không có chương trình nào trong phạm vi quản lý của bạn.
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Delegated Criteria Sets */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4">
            <div className="flex items-center gap-2">
              <CheckSquare className="size-4 text-[#002b6b]" />
              <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                2. Ủy quyền trực tiếp bộ tiêu chí đánh giá
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#728287]">
              Cấp quyền cho Người phụ trách được CRUD bộ tiêu chí do bạn tạo hoặc trong ngành bạn
              quản lý.
            </p>

            <div className="mt-3 max-h-44 overflow-y-auto rounded-lg border border-[#c4c6d2] bg-white p-2">
              {options?.ruleSets.length ? (
                <div className="space-y-1">
                  {options.ruleSets.map((rs) => (
                    <label
                      key={rs.id}
                      className="flex cursor-pointer items-center justify-between rounded-md p-2 transition-colors hover:bg-[#f2f4f7]"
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
                          className="rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
                        />
                        <div>
                          <div className="text-xs font-semibold text-[#191c1e]">{rs.name}</div>
                          <div className="text-[11px] text-[#728287]">Mã CT: {rs.programId}</div>
                        </div>
                      </div>
                      {rs.majorCode && (
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                          Ngành {rs.majorCode}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-gray-400">
                  Chưa có bộ tiêu chí nào khả dụng để phân quyền.
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={assignMutation.isPending}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {assignMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Đang lưu phân quyền...
                </>
              ) : (
                'Xác nhận phân quyền'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CoordinatorAssignmentDialog({
  coordinator,
  isOpen,
  onClose,
}: CoordinatorAssignmentDialogProps) {
  const optionsQuery = useQuery(userCreationOptionsQueryOptions());
  const options = optionsQuery.data;

  if (!isOpen || !coordinator) {
    return null;
  }

  return (
    <CoordinatorAssignmentContent
      key={coordinator.id}
      coordinator={coordinator}
      onClose={onClose}
      options={options}
    />
  );
}
