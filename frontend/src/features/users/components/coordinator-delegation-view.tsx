'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';

import { revokeCoordinatorDelegation } from '../api/users.api';
import { coordinatorsQueryOptions, usersQueryKeys } from '../hooks/users.queries';
import type { CoordinatorDelegation } from '../types/users.types';
import { AddCoordinatorDialog } from './add-coordinator-dialog';
import { CoordinatorAssignmentDialog } from './coordinator-assignment-dialog';
import {
  CoordinatorDelegationTable,
  type CoordinatorSortField,
} from './coordinator-delegation-table';

export function CoordinatorDelegationView() {
  const queryClient = useQueryClient();
  const { canCreate, canUpdate, canDelete, canRead } = useRbac();
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedMajor, setSelectedMajor] = useState<string>('ALL');
  const [selectedProgram, setSelectedProgram] = useState<string>('ALL');
  const [selectedDelegation, setSelectedDelegation] = useState<string>('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [assigningCoordinator, setAssigningCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );
  const [revokingCoordinator, setRevokingCoordinator] = useState<CoordinatorDelegation | null>(
    null,
  );

  const canReadCoordinator = canRead('COORDINATOR');
  const canCreateCoordinator = canCreate('COORDINATOR');
  const canUpdateCoordinator = canUpdate('COORDINATOR');
  const canDeleteCoordinator = canDelete('COORDINATOR');

  const coordinatorsQuery = useQuery({
    ...coordinatorsQueryOptions(),
    enabled: canReadCoordinator,
  });
  const coordinators = coordinatorsQuery.data ?? [];

  const revokeMutation = useMutation({
    mutationFn: (coordinatorId: string) => revokeCoordinatorDelegation(coordinatorId),
    onSuccess: (data) => {
      notification.success(data?.message || 'Đã hủy phân công người phụ trách thành công.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      setRevokingCoordinator(null);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể hủy phân công người phụ trách.' });
    },
  });

  const availableMajors = useMemo(() => {
    const set = new Set<string>();
    for (const c of coordinators) {
      if (c.majorCodes) {
        for (const m of c.majorCodes) {
          if (m) {
            set.add(m);
          }
        }
      }
    }
    return Array.from(set).sort();
  }, [coordinators]);

  const availablePrograms = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of coordinators) {
      if (c.assignedPrograms) {
        for (const p of c.assignedPrograms) {
          if (p.id) {
            map.set(p.id, p.name || p.code);
          }
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [coordinators]);

  const filteredCoordinators = useMemo(() => {
    return coordinators.filter((c) => {
      const matchSearch =
        !search.trim() ||
        c.name.toLowerCase().includes(search.toLowerCase().trim()) ||
        c.institutionalCode.toLowerCase().includes(search.toLowerCase().trim()) ||
        c.email.toLowerCase().includes(search.toLowerCase().trim());

      const matchStatus =
        selectedStatus === 'ALL' ||
        (selectedStatus === 'ACTIVE' && c.status === 'ACTIVE') ||
        (selectedStatus === 'BUSY' && c.status === 'BUSY') ||
        (selectedStatus === 'DISABLED' && (c.status === 'DISABLED' || c.status !== 'ACTIVE'));

      const matchMajor =
        selectedMajor === 'ALL' || (c.majorCodes && c.majorCodes.includes(selectedMajor));

      const matchProgram =
        selectedProgram === 'ALL' ||
        (c.assignedPrograms && c.assignedPrograms.some((p) => p.id === selectedProgram));

      const matchDelegation =
        selectedDelegation === 'ALL' ||
        (selectedDelegation === 'ASSIGNED' &&
          c.delegatedRuleSets &&
          c.delegatedRuleSets.length > 0) ||
        (selectedDelegation === 'UNASSIGNED' &&
          (!c.delegatedRuleSets || c.delegatedRuleSets.length === 0));

      return matchSearch && matchStatus && matchMajor && matchProgram && matchDelegation;
    });
  }, [coordinators, search, selectedStatus, selectedMajor, selectedProgram, selectedDelegation]);

  const hasActiveFilters = Boolean(
    search.trim() ||
    selectedStatus !== 'ALL' ||
    selectedMajor !== 'ALL' ||
    selectedProgram !== 'ALL' ||
    selectedDelegation !== 'ALL',
  );

  const resetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setSelectedMajor('ALL');
    setSelectedProgram('ALL');
    setSelectedDelegation('ALL');
  };

  const [sortField, setSortField] = useState<CoordinatorSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: CoordinatorSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: CoordinatorSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedCoordinators = useMemo(() => {
    if (!filteredCoordinators.length) {
      return [];
    }
    const list = [...filteredCoordinators];
    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'code':
          comparison = (a.institutionalCode || '').localeCompare(b.institutionalCode || '', 'vi');
          break;
        case 'name':
          comparison = (a.name || '').localeCompare(b.name || '', 'vi');
          break;
        case 'major':
          comparison = (a.majorCodes?.join(', ') || '').localeCompare(
            b.majorCodes?.join(', ') || '',
            'vi',
          );
          break;
        case 'program':
          comparison = (a.assignedPrograms?.[0]?.name || '').localeCompare(
            b.assignedPrograms?.[0]?.name || '',
            'vi',
          );
          break;
        case 'status':
          comparison = (a.status || '').localeCompare(b.status || '', 'vi');
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredCoordinators, sortField, sortDirection]);

  if (!canReadCoordinator) {
    return <AccessDeniedView />;
  }

  const isLoading = coordinatorsQuery.isPending;

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={UserCheck}
          title="Quản lý Người phụ trách"
          subtitle="Phân công và ủy quyền quản lý chương trình, tiêu chí xét tuyển KSTN"
          actions={
            canCreateCoordinator ? (
              <Button
                type="button"
                onClick={() => setIsAddOpen(true)}
                title="Thêm người phụ trách"
                aria-label="Thêm người phụ trách"
                className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
              >
                <UserPlus className="size-3.5" />
                <span>Thêm người phụ trách</span>
              </Button>
            ) : null
          }
        />

        {/* Filter Card: Unified card layout */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          {/* Status Pills & Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedStatus('ALL')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  selectedStatus === 'ALL'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>Tất cả</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedStatus('ACTIVE')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  selectedStatus === 'ACTIVE'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    selectedStatus === 'ACTIVE' ? 'bg-white' : 'bg-emerald-500'
                  }`}
                />
                <span>Hoạt động</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedStatus('BUSY')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  selectedStatus === 'BUSY'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    selectedStatus === 'BUSY' ? 'bg-white' : 'bg-rose-500'
                  }`}
                />
                <span>Đang bận</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedStatus('DISABLED')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  selectedStatus === 'DISABLED'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    selectedStatus === 'DISABLED' ? 'bg-white' : 'bg-slate-400'
                  }`}
                />
                <span>Ngưng hoạt động</span>
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800"
              >
                <RotateCcw className="size-3" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          {/* Search & Selects */}
          <div className="grid grid-cols-1 items-center gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-6">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên, mã định danh, email..."
                aria-label="Tìm kiếm người phụ trách"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
              />
            </div>

            {/* Major Select */}
            <div className="lg:col-span-2">
              <select
                value={selectedMajor}
                onChange={(e) => setSelectedMajor(e.target.value)}
                aria-label="Lọc theo ngành"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả ngành</option>
                {availableMajors.map((m) => (
                  <option key={m} value={m}>
                    Ngành {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Program Select */}
            <div className="lg:col-span-2">
              <select
                value={selectedProgram}
                onChange={(e) => setSelectedProgram(e.target.value)}
                aria-label="Lọc theo chương trình"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả chương trình</option>
                {availablePrograms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Delegation Select */}
            <div className="lg:col-span-2">
              <select
                value={selectedDelegation}
                onChange={(e) => setSelectedDelegation(e.target.value)}
                aria-label="Lọc theo ủy quyền"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả ủy quyền</option>
                <option value="ASSIGNED">Đã có bộ tiêu chí</option>
                <option value="UNASSIGNED">Chưa có bộ tiêu chí</option>
              </select>
            </div>
          </div>
        </section>

        {/* Data Table View */}
        <CoordinatorDelegationTable
          canDeleteCoordinator={canDeleteCoordinator}
          canUpdateCoordinator={canUpdateCoordinator}
          coordinators={sortedCoordinators}
          hasActiveFilters={hasActiveFilters}
          isLoading={isLoading}
          onAssign={(c) => setAssigningCoordinator(c)}
          onResetFilters={resetFilters}
          onRevoke={(c) => setRevokingCoordinator(c)}
          onSort={handleSort}
          renderSortIcon={renderSortIcon}
          totalCoordinatorsCount={coordinators.length}
        />
      </div>

      {/* Add / Appoint Coordinator Dialog */}
      <AddCoordinatorDialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />

      {/* Assignment / Update Dialog */}
      <CoordinatorAssignmentDialog
        isOpen={Boolean(assigningCoordinator)}
        onClose={() => setAssigningCoordinator(null)}
        coordinator={assigningCoordinator}
      />

      {/* Revoke / Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(revokingCoordinator)}
        onClose={() => setRevokingCoordinator(null)}
        variant="destructive"
        title="Xác nhận hủy phân công"
        description={
          revokingCoordinator ? (
            <>
              Bạn có chắc chắn muốn hủy phân công người phụ trách{' '}
              <strong>{revokingCoordinator.name}</strong> ({revokingCoordinator.institutionalCode})?
              Tất cả các chương trình và bộ tiêu chí đã ủy quyền cho người này sẽ được thu hồi.
            </>
          ) : (
            ''
          )
        }
        confirmText="Xác nhận hủy phân công"
        cancelText="Không, giữ lại"
        isLoading={revokeMutation.isPending}
        onConfirm={() => {
          if (revokingCoordinator) {
            revokeMutation.mutate(revokingCoordinator.id);
          }
        }}
      />
    </main>
  );
}
