'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, Search, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { paginatedCoordinatorsQueryOptions } from '@/features/users/hooks/users.queries';

export interface SelectedCoordinator {
  code?: string;
  email: string;
  id: string;
  majorCodes?: string[];
  name: string;
}

export interface SelectCoordinatorsDialogProps {
  isOpen: boolean;
  majorCode?: string;
  onClose: () => void;
  onConfirm: (selected: SelectedCoordinator[]) => void;
  selectedCoordinators: SelectedCoordinator[];
}

export function SelectCoordinatorsDialog({
  isOpen,
  majorCode,
  onClose,
  onConfirm,
  selectedCoordinators,
}: SelectCoordinatorsDialogProps) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedMap, setSelectedMap] = useState<Map<string, SelectedCoordinator>>(new Map());

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Sync selected map whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const map = new Map<string, SelectedCoordinator>();
      for (const item of selectedCoordinators) {
        map.set(item.id, item);
      }
      setSelectedMap(map);
      setSearchInput('');
      setDebouncedSearch('');
      setPage(1);
    }
  }, [isOpen, selectedCoordinators]);

  const queryOptions = paginatedCoordinatorsQueryOptions(
    {
      page,
      limit: 8,
      majorCode: majorCode || undefined,
      search: debouncedSearch.trim() || undefined,
    },
    isOpen,
  );

  const { data, isPending } = useQuery(queryOptions);

  const coordinators = data?.items ?? [];
  const total = data?.pagination?.total ?? 0;
  const totalPages = data?.pagination?.totalPages ?? 1;

  if (!isOpen) {
    return null;
  }

  const handleToggle = (coordinator: {
    email: string;
    id: string;
    institutionalCode?: string;
    majorCodes?: string[];
    name: string;
  }) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(coordinator.id)) {
        next.delete(coordinator.id);
      } else {
        next.set(coordinator.id, {
          id: coordinator.id,
          name: coordinator.name,
          email: coordinator.email,
          code: coordinator.institutionalCode,
          majorCodes: coordinator.majorCodes,
        });
      }
      return next;
    });
  };

  const handleConfirm = () => {
    onConfirm(Array.from(selectedMap.values()));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 flex w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-5 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-sky-50 text-sky-600">
              <UserPlus className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Chọn người phụ trách KSTN</h2>
              <p className="text-xs text-slate-500">
                {majorCode ? `Thuộc ngành: ${majorCode}` : 'Danh sách người phụ trách theo ngành'}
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

        {/* Search */}
        <div className="border-b border-slate-100 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên, email, mã cán bộ..."
              className="h-9 pl-9 text-xs"
            />
          </div>
        </div>

        {/* List Content */}
        <div className="max-h-[300px] min-h-[260px] overflow-y-auto p-3">
          {isPending ? (
            <div className="space-y-2 p-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : coordinators.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center p-4 text-center">
              <p className="text-xs font-medium text-slate-500">
                Không tìm thấy người phụ trách nào
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {debouncedSearch
                  ? 'Thử tìm kiếm với từ khóa khác'
                  : 'Chưa có người phụ trách nào trong ngành này'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {coordinators.map((c) => {
                const isSelected = selectedMap.has(c.id);
                const displayCode = c.institutionalCode;
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl p-2.5 transition-colors ${
                      isSelected
                        ? 'border border-sky-200 bg-sky-50/70 text-slate-900'
                        : 'border border-transparent text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggle(c)}
                        className="accent-accent size-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{c.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {displayCode ? `${displayCode} • ` : ''}
                          {c.email}
                        </div>
                      </div>
                    </div>
                    {isSelected && <Check className="size-4 text-sky-600" />}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        <div className="border-t border-slate-100 px-5 py-2.5">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={total}
            itemLabel="người phụ trách"
            onPageChange={setPage}
            variant="compact"
            size="sm"
            disabled={isPending}
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between rounded-b-2xl border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
          <span className="text-xs font-medium text-slate-600">
            Đã chọn: <strong className="text-slate-900">{selectedMap.size}</strong> người phụ trách
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-8 text-xs"
            >
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirm}
              className="bg-accent hover:bg-accent-strong h-8 text-xs font-semibold text-white"
            >
              Xác nhận
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
