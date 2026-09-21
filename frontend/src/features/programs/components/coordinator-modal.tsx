'use client';

import { Search, Users, X } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

export interface CoordinatorModalProps {
  coordinators: CoordinatorDelegation[];
  isOpen: boolean;
  majorName: string;
  onClose: () => void;
  onSave: (ids: string[]) => void;
  selectedIds: string[];
}

export function CoordinatorModal({
  isOpen,
  onClose,
  onSave,
  selectedIds,
  coordinators,
  majorName,
}: CoordinatorModalProps) {
  const [tempSelected, setTempSelected] = useState<string[]>(selectedIds);
  const [searchTerm, setSearchTerm] = useState('');
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setTempSelected(selectedIds);
      setSearchTerm('');
    }
  }

  if (!isOpen) {
    return null;
  }

  const term = searchTerm.toLowerCase().trim();
  const filtered = coordinators.filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.institutionalCode?.toLowerCase().includes(term) ||
      c.email?.toLowerCase().includes(term),
  );

  const toggleSelect = (id: string) => {
    setTempSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    const allFilteredIds = filtered.map((c) => c.id);
    const isAllSelected = allFilteredIds.every((id) => tempSelected.includes(id));
    setTempSelected((prev) =>
      isAllSelected
        ? prev.filter((id) => !allFilteredIds.includes(id))
        : Array.from(new Set([...prev, ...allFilteredIds])),
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="border-line-strong relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
      >
        <div className="border-line flex items-center justify-between border-b px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 pr-2 sm:gap-3">
            <div className="bg-accent-soft text-accent flex size-9 shrink-0 items-center justify-center rounded-full sm:size-10">
              <Users className="size-4.5 sm:size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-fg truncate text-sm font-bold sm:text-base">
                Chọn người phụ trách chương trình
              </h3>
              <p className="text-fg-subtle truncate text-xs">
                Các cán bộ / giảng viên thuộc ngành {majorName || 'đã chọn'}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-subtle hover:bg-bg hover:text-fg shrink-0 rounded-lg p-1.5"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="border-line bg-bg border-b px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1">
              <Search className="text-fg-subtle absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm theo tên, mã cán bộ, email..."
                className="border-line-strong placeholder:text-fg-subtle focus:border-accent h-9 w-full rounded-lg border bg-white pr-3 pl-9 text-xs focus:outline-none"
              />
            </div>
            {filtered.length > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSelectAll}
                className="h-9 w-full shrink-0 text-xs font-semibold sm:w-auto"
              >
                {filtered.every((c) => tempSelected.includes(c.id))
                  ? 'Bỏ chọn tất cả'
                  : 'Chọn tất cả'}
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {filtered.length > 0 ? (
            <div className="grid gap-2 sm:gap-2.5">
              {filtered.map((coordinator) => {
                const isSelected = tempSelected.includes(coordinator.id);
                return (
                  <div
                    key={coordinator.id}
                    onClick={() => toggleSelect(coordinator.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-all sm:p-3.5 ${
                      isSelected
                        ? 'border-accent bg-accent-soft shadow-xs'
                        : 'border-line hover:border-line-strong hover:bg-bg bg-white'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        aria-label={`Chọn ${coordinator.name}`}
                        className="border-line-strong text-accent focus:ring-accent size-4.5 shrink-0 rounded"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-fg truncate text-sm font-bold">
                            {coordinator.name}
                          </span>
                          {coordinator.institutionalCode && (
                            <span className="bg-line text-fg-muted shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                              {coordinator.institutionalCode}
                            </span>
                          )}
                        </div>
                        <p className="text-fg-subtle mt-0.5 truncate text-xs">
                          {coordinator.email}
                        </p>
                      </div>
                    </div>
                    {Boolean(coordinator.assignedPrograms?.length) && (
                      <div className="hidden shrink-0 text-right sm:block">
                        <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[10px] font-medium">
                          {coordinator.assignedPrograms.length} CT đang quản lý
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border-line-strong rounded-xl border border-dashed p-6 text-center sm:p-8">
              <Users className="text-fg-subtle mx-auto size-8" />
              <p className="text-fg mt-2 text-sm font-semibold">
                Không tìm thấy cán bộ phụ trách nào
              </p>
              <p className="text-fg-subtle mt-0.5 text-xs">
                {searchTerm
                  ? 'Thử tìm kiếm với từ khóa khác.'
                  : `Chưa có cán bộ phụ trách nào được gán cho ngành ${majorName || 'này'}.`}
              </p>
            </div>
          )}
        </div>

        <div className="border-line flex flex-col-reverse gap-3 border-t px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <p className="text-fg-muted text-center text-xs font-semibold sm:text-left">
            Đã chọn: <span className="text-accent font-bold">{tempSelected.length}</span> người phụ
            trách
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 flex-1 px-3 text-xs sm:flex-none"
            >
              Hủy
            </Button>
            <Button
              type="button"
              onClick={() => {
                onSave(tempSelected);
                onClose();
              }}
              className="bg-accent hover:bg-accent-strong h-9 flex-1 px-4 text-xs font-semibold text-white sm:flex-none"
            >
              Xác nhận ({tempSelected.length})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
