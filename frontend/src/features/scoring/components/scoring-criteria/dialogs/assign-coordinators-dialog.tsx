'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, LoaderCircle, UserCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { delegateRuleSetCoordinators } from '@/features/scoring/api/scoring.api';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import { notification, notifyApiError } from '@/lib/notification';

interface AssignCoordinatorsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  ruleSet: ScoringRuleSet | null;
}

export function AssignCoordinatorsDialog({
  isOpen,
  onClose,
  ruleSet,
}: AssignCoordinatorsDialogProps) {
  const queryClient = useQueryClient();
  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());
  const coordinators = coordinatorsQuery.data ?? [];

  const [selectedCoordinatorIds, setSelectedCoordinatorIds] = useState<string[]>([]);

  useEffect(() => {
    if (ruleSet) {
      setSelectedCoordinatorIds(ruleSet.allowedCoordinatorIds ?? []);
    }
  }, [ruleSet]);

  const delegateMutation = useMutation({
    mutationFn: (coordinatorIds: string[]) => {
      if (!ruleSet) {
        throw new Error('No ruleSet selected');
      }
      return delegateRuleSetCoordinators(ruleSet.id, coordinatorIds);
    },
    onSuccess: () => {
      notification.success('Đã cập nhật phân quyền Người phụ trách cho bộ tiêu chí.');
      void queryClient.invalidateQueries({ queryKey: ['rule-sets'] });
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật phân quyền cho bộ tiêu chí.' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleSet) {
      return;
    }
    delegateMutation.mutate(selectedCoordinatorIds);
  };

  if (!isOpen || !ruleSet) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="border-line flex items-center justify-between border-b pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-accent-soft text-accent grid size-9 place-items-center rounded-lg">
              <UserCheck className="size-5" />
            </div>
            <div>
              <h2 className="text-fg text-lg font-bold">Ủy quyền bộ tiêu chí</h2>
              <p className="text-fg-subtle text-xs">
                Bộ: <span className="text-accent font-semibold">{ruleSet.name}</span>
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
          <p className="text-fg-subtle text-xs">
            Chọn các Người phụ trách KSTN trong ngành được phép xem, cấu hình và cập nhật bộ tiêu
            chí này:
          </p>

          <div className="border-line-strong max-h-60 overflow-y-auto rounded-xl border bg-white p-2">
            {coordinatorsQuery.isLoading ? (
              <div className="space-y-2 p-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-100" />
                ))}
              </div>
            ) : coordinators.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                Không tìm thấy Người phụ trách nào trong ngành của bạn.
              </div>
            ) : (
              <div className="space-y-1">
                {coordinators.map((c) => {
                  const isChecked = selectedCoordinatorIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center justify-between rounded-lg p-2.5 transition-colors ${
                        isChecked ? 'bg-accent-soft/40 text-accent' : 'hover:bg-surface-2'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCoordinatorIds([...selectedCoordinatorIds, c.id]);
                            } else {
                              setSelectedCoordinatorIds(
                                selectedCoordinatorIds.filter((id) => id !== c.id),
                              );
                            }
                          }}
                          className="border-line-strong text-accent focus:ring-accent rounded"
                        />
                        <div>
                          <div className="text-fg text-xs font-semibold">{c.name}</div>
                          <div className="text-fg-subtle text-[11px]">
                            {c.institutionalCode} • {c.email}
                          </div>
                        </div>
                      </div>
                      {isChecked && <Check className="text-accent size-4" />}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={delegateMutation.isPending}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              {delegateMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                'Lưu phân quyền'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
