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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-surface relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl min-w-0 flex-col overflow-hidden rounded-2xl p-4 shadow-xl sm:p-6">
        <div className="border-line flex shrink-0 items-start justify-between gap-2 border-b pb-4">
          <div className="flex min-w-0 items-start gap-2">
            <div className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-lg">
              <Sliders className="size-5" />
            </div>
            <div className="min-w-0 break-words">
              <h2 className="text-fg text-lg font-bold">Phân quyền Người phụ trách</h2>
              <p className="text-fg-subtle text-xs">
                Gán quyền quản lý chương trình và bộ tiêu chí cho{' '}
                <span className="text-accent font-semibold">{coordinator.name}</span> (
                {coordinator.institutionalCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-10 shrink-0 place-items-center rounded-lg transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain py-4">
            {/* Section 1: Assigned Programs */}
            <div className="border-line bg-bg rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <BookOpen className="text-accent size-4" />
                <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
                  1. Phân công chương trình học KSTN
                </h3>
              </div>
              <p className="text-fg-subtle mt-1 text-xs">
                Người phụ trách được phân công chương trình sẽ có quyền quản lý chương trình và bộ
                tiêu chí gắn liền.
              </p>

              <div className="border-line-strong mt-3 max-h-44 overflow-y-auto rounded-lg border bg-white p-2">
                {options?.programs.length ? (
                  <div className="space-y-1">
                    {options.programs.map((program) => (
                      <label
                        key={program.code}
                        className="hover:bg-surface-2 flex cursor-pointer items-center justify-between gap-2 rounded-md p-2 transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2">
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
                            className="border-line-strong text-accent focus:ring-accent shrink-0 rounded"
                          />
                          <div>
                            <div className="text-fg text-xs font-semibold break-words">
                              {program.name}
                            </div>
                            <div className="text-fg-subtle text-[11px]">Mã: {program.code}</div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-medium text-purple-700">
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
            <div className="border-line bg-bg rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <CheckSquare className="text-accent size-4" />
                <h3 className="text-accent text-xs font-bold tracking-wider uppercase">
                  2. Ủy quyền trực tiếp bộ tiêu chí đánh giá
                </h3>
              </div>
              <p className="text-fg-subtle mt-1 text-xs">
                Cấp quyền cho Người phụ trách được CRUD bộ tiêu chí do bạn tạo hoặc trong ngành bạn
                quản lý.
              </p>

              <div className="border-line-strong mt-3 max-h-44 overflow-y-auto rounded-lg border bg-white p-2">
                {options?.ruleSets.length ? (
                  <div className="space-y-1">
                    {options.ruleSets.map((rs) => (
                      <label
                        key={rs.id}
                        className="hover:bg-surface-2 flex cursor-pointer items-center justify-between gap-2 rounded-md p-2 transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2">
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
                            className="border-line-strong text-accent focus:ring-accent shrink-0 rounded"
                          />
                          <div>
                            <div className="text-fg text-xs font-semibold break-words">
                              {rs.name}
                            </div>
                            <div className="text-fg-subtle text-[11px]">
                              Khóa: {rs.entryCohortCode}
                            </div>
                          </div>
                        </div>
                        {rs.majorCode && (
                          <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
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
          </div>
          <div className="border-line flex shrink-0 flex-wrap items-center justify-end gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={assignMutation.isPending}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              {assignMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Đang lưu phân quyền...
                </>
              ) : (
                'Xác nhận phân công'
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
  const optionsQuery = useQuery({
    ...userCreationOptionsQueryOptions(),
    enabled: isOpen && Boolean(coordinator),
  });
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
