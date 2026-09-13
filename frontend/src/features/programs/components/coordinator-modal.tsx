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
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
      >
        <div className="flex items-center justify-between border-b border-[#e0e3e6] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 pr-2 sm:gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#d9e2ff] text-[#002b6b] sm:size-10">
              <Users className="size-4.5 sm:size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#191c1e] sm:text-base">
                Chọn người phụ trách chương trình
              </h3>
              <p className="truncate text-xs text-[#747782]">
                Các cán bộ / giảng viên thuộc ngành {majorName || 'đã chọn'}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#747782] hover:bg-[#f1f3f9] hover:text-[#191c1e]"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="border-b border-[#e0e3e6] bg-[#f7f9fc] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm theo tên, mã cán bộ, email..."
                className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white pr-3 pl-9 text-xs placeholder:text-[#747782] focus:border-[#002b6b] focus:outline-none"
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
                        ? 'border-[#002b6b] bg-[#f4f7ff] shadow-xs'
                        : 'border-[#e0e3e6] bg-white hover:border-[#c4c6d2] hover:bg-[#fbfcfe]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        aria-label={`Chọn ${coordinator.name}`}
                        className="size-4.5 shrink-0 rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="truncate text-sm font-bold text-[#191c1e]">
                            {coordinator.name}
                          </span>
                          {coordinator.institutionalCode && (
                            <span className="shrink-0 rounded bg-[#e0e3e6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#434651]">
                              {coordinator.institutionalCode}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#747782]">
                          {coordinator.email}
                        </p>
                      </div>
                    </div>
                    {Boolean(coordinator.assignedPrograms?.length) && (
                      <div className="hidden shrink-0 text-right sm:block">
                        <span className="rounded-full bg-[#e8edff] px-2 py-0.5 text-[10px] font-medium text-[#002b6b]">
                          {coordinator.assignedPrograms.length} CT đang quản lý
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c4c6d2] p-6 text-center sm:p-8">
              <Users className="mx-auto size-8 text-[#747782]" />
              <p className="mt-2 text-sm font-semibold text-[#191c1e]">
                Không tìm thấy cán bộ phụ trách nào
              </p>
              <p className="mt-0.5 text-xs text-[#747782]">
                {searchTerm
                  ? 'Thử tìm kiếm với từ khóa khác.'
                  : `Chưa có cán bộ phụ trách nào được gán cho ngành ${majorName || 'này'}.`}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-[#e0e3e6] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <p className="text-center text-xs font-semibold text-[#434651] sm:text-left">
            Đã chọn: <span className="font-bold text-[#002b6b]">{tempSelected.length}</span> người
            phụ trách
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
              className="h-9 flex-1 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a] sm:flex-none"
            >
              Xác nhận ({tempSelected.length})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
