'use client';

import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { cn, formatDate } from '@/lib/utils';

import {
  applicationDetails,
  applicationNextAction,
  applicationViewHref,
  APPROVED_STATUSES,
} from '../lib/student-dashboard';

export type DashboardTab = 'ALL' | 'ACTIONABLE' | 'PENDING' | 'APPROVED' | 'OPEN_CYCLES';

interface StudentDashboardTableProps {
  applications: StudentApplication[];
  openCycles: ActiveCycle[];
  cyclesById: Map<string, ActiveCycle>;
  latest: Map<string, StudentApplication>;
  actionable: Array<{
    application: StudentApplication;
    cycle: ActiveCycle;
    action: { href: string; label: string; priority: number };
  }>;
  now: number;
}

function getTabCountClass(tabId: DashboardTab, isActive: boolean) {
  if (isActive) {
    return 'bg-white/20 text-white';
  }
  if (tabId === 'ACTIONABLE') {
    return 'bg-warn-soft text-warn';
  }
  return 'bg-surface text-fg-muted';
}

function renderCycleStatusBadge(hasApp: boolean, intakePaused?: boolean) {
  if (hasApp) {
    return (
      <span className="bg-ok-soft text-ok inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
        <CheckCircle2 className="size-3" /> Đã tạo hồ sơ
      </span>
    );
  }
  if (intakePaused) {
    return (
      <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-[11px]">
        Tạm dừng nhận
      </span>
    );
  }
  return (
    <span className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5 text-[11px] font-medium">
      Đang nhận hồ sơ
    </span>
  );
}

function renderApplicationStatusBadge(status: string, isApproved: boolean) {
  if (isApproved) {
    return (
      <span className="bg-ok-soft text-ok inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
        <CheckCircle2 className="size-3" /> Đạt
      </span>
    );
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return (
      <span className="bg-warn-soft text-warn inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
        <AlertTriangle className="size-3" /> Bổ sung
      </span>
    );
  }
  if (status === 'PENDING') {
    return (
      <span className="bg-accent-soft text-accent inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
        <Clock className="size-3" /> Chờ duyệt
      </span>
    );
  }
  if (status === 'DRAFT') {
    return (
      <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-[11px]">
        Bản nháp
      </span>
    );
  }
  return (
    <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-[11px]">
      {status}
    </span>
  );
}

function getApplicationTimeline(app: StudentApplication, cycle?: ActiveCycle) {
  if (app.submittedAt) {
    return formatDate(app.submittedAt);
  }
  if (cycle) {
    return `Hạn: ${formatDate(cycle.applicationEndAt)}`;
  }
  return 'Chưa nộp';
}

export function StudentDashboardTable({
  applications,
  openCycles,
  cyclesById,
  latest,
  actionable,
  now,
}: StudentDashboardTableProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('ALL');
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');

  const pendingApplications = useMemo(
    () => applications.filter((app) => app.status === 'PENDING'),
    [applications],
  );

  const approvedApplications = useMemo(
    () => applications.filter((app) => APPROVED_STATUSES.has(app.status)),
    [applications],
  );

  const normalizedSearch = search.trim().toLocaleLowerCase('vi');

  const filteredApplications = useMemo(() => {
    let source = applications;
    if (activeTab === 'ACTIONABLE') {
      source = actionable.map((item) => item.application);
    } else if (activeTab === 'PENDING') {
      source = pendingApplications;
    } else if (activeTab === 'APPROVED') {
      source = approvedApplications;
    }

    return source.filter((app) => {
      const cycle = cyclesById.get(app.cycleId.toLowerCase());
      const details = applicationDetails(app, cycle);
      const matchesSearch =
        !normalizedSearch ||
        `${details.name} ${details.program} ${details.faculty ?? ''} ${app.cycleId}`
          .toLocaleLowerCase('vi')
          .includes(normalizedSearch);

      const matchesYear =
        yearFilter === 'ALL' ||
        app.academicYear === yearFilter ||
        cycle?.academicYear === yearFilter;

      return matchesSearch && matchesYear;
    });
  }, [
    applications,
    activeTab,
    actionable,
    pendingApplications,
    approvedApplications,
    cyclesById,
    normalizedSearch,
    yearFilter,
  ]);

  const filteredOpenCycles = useMemo(() => {
    return openCycles.filter((cycle) => {
      const matchesSearch =
        !normalizedSearch ||
        `${cycle.name} ${cycle.programName ?? ''} ${cycle.facultyName ?? ''}`
          .toLocaleLowerCase('vi')
          .includes(normalizedSearch);
      const matchesYear = yearFilter === 'ALL' || cycle.academicYear === yearFilter;
      return matchesSearch && matchesYear;
    });
  }, [openCycles, normalizedSearch, yearFilter]);

  const tabs: Array<{ id: DashboardTab; label: string; count: number }> = [
    { id: 'ALL', label: 'Tất cả hồ sơ', count: applications.length },
    { id: 'ACTIONABLE', label: 'Cần xử lý', count: actionable.length },
    { id: 'PENDING', label: 'Đang thẩm định', count: pendingApplications.length },
    { id: 'APPROVED', label: 'Đã xét duyệt', count: approvedApplications.length },
    { id: 'OPEN_CYCLES', label: 'Đợt đang mở', count: openCycles.length },
  ];

  const renderOpenCyclesContent = () => {
    if (filteredOpenCycles.length === 0) {
      return (
        <EmptyState
          size="sm"
          title="Không có đợt xét tuyển phù hợp"
          description="Hiện tại không tìm thấy đợt xét tuyển nào theo điều kiện lọc."
        />
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-line bg-surface-2 text-fg-muted border-b font-medium">
            <tr>
              <th scope="col" className="p-4 sm:pl-6">
                Đợt xét tuyển
              </th>
              <th scope="col" className="hidden p-4 sm:table-cell">
                Chương trình & Khoa
              </th>
              <th scope="col" className="p-4">
                Hạn nộp hồ sơ
              </th>
              <th scope="col" className="p-4">
                Tình trạng
              </th>
              <th scope="col" className="p-4 text-right sm:pr-6">
                Hành động
              </th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {filteredOpenCycles.map((cycle) => {
              const existingApp = latest.get(cycle.id.toLowerCase());
              const hasApp = Boolean(existingApp?.id);
              const endMs = new Date(cycle.applicationEndAt).getTime();
              const daysLeft = Math.ceil((endMs - now) / (1000 * 60 * 60 * 24));
              const cycleBadge = renderCycleStatusBadge(hasApp, cycle.intakePaused);

              return (
                <tr key={cycle.id} className="hover:bg-surface-2/40 transition-colors">
                  <td className="text-fg p-4 font-medium sm:pl-6">
                    <div className="flex items-center gap-2">
                      <CalendarDays aria-hidden="true" className="text-accent size-4 shrink-0" />
                      <span className="line-clamp-1">{cycle.name}</span>
                    </div>
                  </td>
                  <td className="text-fg-muted hidden p-4 sm:table-cell">
                    {cycle.programName ?? 'Chương trình KSTN'}
                    {cycle.facultyName ? ` · ${cycle.facultyName}` : ''}
                  </td>
                  <td className="text-fg p-4 tabular-nums">
                    <div>{formatDate(cycle.applicationEndAt)}</div>
                    {daysLeft >= 0 && daysLeft <= 3 && (
                      <span className="text-danger text-[11px] font-medium">
                        Còn {daysLeft} ngày
                      </span>
                    )}
                  </td>
                  <td className="p-4">{cycleBadge}</td>
                  <td className="p-4 text-right sm:pr-6">
                    <Link
                      href={
                        hasApp && existingApp
                          ? applicationViewHref(existingApp)
                          : `/dashboard/cycles?cycleId=${encodeURIComponent(cycle.id)}`
                      }
                      className={cn(
                        buttonVariants({ variant: hasApp ? 'outline' : 'navy', size: 'sm' }),
                        'h-8 gap-1 px-3 text-xs',
                      )}
                    >
                      {hasApp ? 'Mở hồ sơ' : 'Nộp ngay'}
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderApplicationsContent = () => {
    if (filteredApplications.length === 0) {
      return (
        <EmptyState
          size="sm"
          title="Không tìm thấy hồ sơ phù hợp"
          description="Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm."
        />
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-line bg-surface-2 text-fg-muted border-b font-medium">
            <tr>
              <th scope="col" className="p-4 sm:pl-6">
                Tên đợt xét tuyển
              </th>
              <th scope="col" className="hidden p-4 md:table-cell">
                Khoa & Chương trình
              </th>
              <th scope="col" className="p-4">
                Ngày nộp / Hạn
              </th>
              <th scope="col" className="p-4">
                Điểm đánh giá
              </th>
              <th scope="col" className="p-4">
                Trạng thái
              </th>
              <th scope="col" className="p-4 text-right sm:pr-6">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {filteredApplications.map((app) => {
              const cycle = cyclesById.get(app.cycleId.toLowerCase());
              const details = applicationDetails(app, cycle);
              const action = applicationNextAction(app, cycle, true, now);
              const isApproved = APPROVED_STATUSES.has(app.status);
              const timelineText = getApplicationTimeline(app, cycle);
              const statusBadge = renderApplicationStatusBadge(app.status, isApproved);

              return (
                <tr key={app.id} className="hover:bg-surface-2/40 transition-colors">
                  <td className="p-4 sm:pl-6">
                    <div className="flex items-center gap-2">
                      <FileText aria-hidden="true" className="text-accent size-4 shrink-0" />
                      <div>
                        <p className="text-fg line-clamp-1 font-semibold">{details.name}</p>
                        <p className="text-fg-muted text-[11px] md:hidden">{details.program}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-fg-muted hidden p-4 md:table-cell">
                    <span>{details.program}</span>
                    {details.faculty ? ` · ${details.faculty}` : ''}
                  </td>
                  <td className="text-fg p-4 tabular-nums">{timelineText}</td>
                  <td className="text-fg p-4 font-medium tabular-nums">
                    {isApproved && app.totalScore !== null && app.totalScore !== undefined
                      ? Number(app.totalScore).toLocaleString('vi-VN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })
                      : '--'}
                  </td>
                  <td className="p-4">{statusBadge}</td>
                  <td className="p-4 text-right sm:pr-6">
                    <Link
                      href={action?.href ?? applicationViewHref(app)}
                      className={cn(
                        buttonVariants({
                          variant: action ? 'navy' : 'outline',
                          size: 'sm',
                        }),
                        'h-8 gap-1 px-3 text-xs',
                      )}
                    >
                      {action?.label ?? 'Chi tiết'}
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <section aria-labelledby="applications-table-title" className="space-y-4">
      {/* Top Segmented Controls & Filters Bar */}
      <div className="border-line bg-surface space-y-3 rounded-2xl border p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Tabs (Horizontal Pills) */}
          <div
            role="tablist"
            aria-label="Phân loại hồ sơ xét tuyển"
            className="bg-surface-2 flex flex-wrap items-center gap-1 rounded-xl p-1 text-xs"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const countClass = getTabCountClass(tab.id, isActive);

              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-all',
                    isActive
                      ? 'bg-accent text-accent-on font-semibold shadow-xs'
                      : 'text-fg-muted hover:text-fg hover:bg-surface/60',
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={cn(
                        'py-0.2 rounded-full px-1.5 text-[10px] font-semibold tabular-nums',
                        countClass,
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Year Select */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:w-60">
              <Search
                aria-hidden="true"
                className="text-fg-subtle pointer-events-none absolute top-2.5 left-3 size-4"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên đợt, khoa..."
                className="h-9 pl-9 text-xs"
              />
            </div>
            <Select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-9 min-w-[130px] text-xs"
            >
              <option value="ALL">Năm học: Tất cả</option>
              <option value="2026 - 2027">2026 - 2027</option>
              <option value="2025 - 2026">2025 - 2026</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Main Table / Data View */}
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        {activeTab === 'OPEN_CYCLES' ? renderOpenCyclesContent() : renderApplicationsContent()}
      </div>
    </section>
  );
}
