'use client';

import { ArrowUpDown, ChevronDown, ChevronUp, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface Application {
  cycle: string;
  faculty: string;
  id: string;
  lecturer: string;
  name: string;
  program: string;
  status: 'Chờ phân công' | 'Đang đánh giá';
}

const applications: Application[] = [
  {
    id: '20123456',
    name: 'Nguyễn Văn A',
    faculty: 'Khoa học Máy tính',
    program: 'Kỹ sư tài năng CNTT',
    cycle: 'Học kỳ 1 - 2024',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123457',
    name: 'Trần Thị B',
    faculty: 'Kỹ thuật Phần mềm',
    program: 'Kỹ sư tài năng CNTT',
    cycle: 'Học kỳ 1 - 2024',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123458',
    name: 'Lê Văn C',
    faculty: 'Hệ thống Thông tin',
    program: 'Kỹ sư tài năng Cơ khí',
    cycle: 'Học kỳ 2 - 2024',
    status: 'Đang đánh giá',
    lecturer: 'TS. Nguyễn Hữu D',
  },
  {
    id: '20123459',
    name: 'Phạm Thị E',
    faculty: 'Khoa học Máy tính',
    program: 'Kỹ sư tài năng Cơ khí',
    cycle: 'Học kỳ 1 - 2024',
    status: 'Đang đánh giá',
    lecturer: 'PGS. Trần Văn F',
  },
];

function MetricCard({ accent, label, value }: { accent?: 'danger'; label: string; value: string }) {
  return (
    <article
      className={`border-line-strong/40 relative rounded-2xl border bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] ${accent === 'danger' ? 'overflow-hidden' : ''}`}
    >
      <p className="text-fg-muted text-[11px] leading-4 font-semibold tracking-[0.04em] uppercase">
        {label}
      </p>
      <p
        className={`mt-2 font-[family-name:var(--font-hanken)] text-[28px] leading-10 font-bold tracking-[-0.02em] sm:text-[32px] ${accent === 'danger' ? 'text-danger' : label === 'Tổng giảng viên tham gia' ? 'text-accent' : 'text-fg'}`}
      >
        {value}
      </p>
      {accent === 'danger' ? <span className="bg-danger absolute inset-y-0 left-0 w-1.5" /> : null}
    </article>
  );
}

function ReviewerAssignmentsContent() {
  const [selectedIds, setSelectedIds] = useState<string[]>(['20123456', '20123457']);
  const [searchQuery, setSearchQuery] = useState('');
  const [programFilter, setProgramFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [facultyFilter, setFacultyFilter] = useState('ALL');

  const selectedCount = selectedIds.length;
  const toggleApplication = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((currentId) => currentId !== id) : [...current, id],
    );

  const programs = Array.from(new Set(applications.map((a) => a.program)));
  const cycles = Array.from(new Set(applications.map((a) => a.cycle)));
  const faculties = Array.from(new Set(applications.map((a) => a.faculty)));

  const filteredApplications = applications.filter((app) => {
    if (programFilter !== 'ALL' && app.program !== programFilter) {
      return false;
    }
    if (cycleFilter !== 'ALL' && app.cycle !== cycleFilter) {
      return false;
    }
    if (statusFilter !== 'ALL' && app.status !== statusFilter) {
      return false;
    }
    if (facultyFilter !== 'ALL' && app.faculty !== facultyFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchId = app.id.toLowerCase().includes(q);
      const matchName = app.name.toLowerCase().includes(q);
      const matchLecturer = app.lecturer.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchLecturer) {
        return false;
      }
    }
    return true;
  });

  const isFilterActive =
    searchQuery.trim() !== '' ||
    programFilter !== 'ALL' ||
    cycleFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    facultyFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setProgramFilter('ALL');
    setCycleFilter('ALL');
    setStatusFilter('ALL');
    setFacultyFilter('ALL');
  };

  type ReviewerSortField = 'id' | 'name' | 'faculty' | 'status' | 'lecturer';
  const [sortField, setSortField] = useState<ReviewerSortField>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: ReviewerSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: ReviewerSortField) => {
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

  const sortedApplications = useMemo(() => {
    if (!filteredApplications.length) {
      return [];
    }
    const list = [...filteredApplications];
    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'id':
          comparison = a.id.localeCompare(b.id, 'vi');
          break;
        case 'name':
          comparison = a.name.localeCompare(b.name, 'vi');
          break;
        case 'faculty':
          comparison = a.faculty.localeCompare(b.faculty, 'vi');
          break;
        case 'status':
          comparison = a.status.localeCompare(b.status, 'vi');
          break;
        case 'lecturer':
          comparison = a.lecturer.localeCompare(b.lecturer, 'vi');
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredApplications, sortField, sortDirection]);

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section
          aria-labelledby="reviewer-assignments-title"
          className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
        >
          <div className="space-y-5">
            <div>
              <h1
                id="reviewer-assignments-title"
                className="text-accent font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10"
              >
                Phân công giảng viên đánh giá
              </h1>
              <p className="text-fg-muted mt-1 text-xs sm:text-sm">
                Phân bổ hội đồng giảng viên thẩm định và chấm điểm hồ sơ xét tuyển.
              </p>
            </div>

            <section
              aria-label="Tổng quan phân công"
              className="grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
              <MetricCard label="Tổng giảng viên tham gia" value="15" />
              <MetricCard accent="danger" label="Hồ sơ chưa phân công" value="45" />
              <MetricCard label="Hồ sơ đã phân công" value="80" />
            </section>
            {/* Filter Bar: Unified card layout */}
            <section className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
              {/* Status Pills & Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      statusFilter === 'ALL'
                        ? 'bg-accent text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span>Tất cả</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatusFilter('Chờ phân công')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      statusFilter === 'Chờ phân công'
                        ? 'bg-accent text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        statusFilter === 'Chờ phân công' ? 'bg-white' : 'bg-amber-500'
                      }`}
                    />
                    <span>Chờ phân công</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatusFilter('Đang đánh giá')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      statusFilter === 'Đang đánh giá'
                        ? 'bg-accent text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        statusFilter === 'Đang đánh giá' ? 'bg-white' : 'bg-blue-500'
                      }`}
                    />
                    <span>Đang đánh giá</span>
                  </button>
                </div>

                {isFilterActive && (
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
                <div className="relative sm:col-span-2 lg:col-span-6">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo MSSV, Họ tên, Giảng viên..."
                    className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <select
                    value={programFilter}
                    onChange={(e) => setProgramFilter(e.target.value)}
                    aria-label="Lọc theo chương trình"
                    className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả chương trình</option>
                    {programs.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <select
                    value={cycleFilter}
                    onChange={(e) => setCycleFilter(e.target.value)}
                    aria-label="Lọc theo đợt tuyển sinh"
                    className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả đợt</option>
                    {cycles.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <select
                    value={facultyFilter}
                    onChange={(e) => setFacultyFilter(e.target.value)}
                    aria-label="Lọc theo khoa"
                    className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả khoa</option>
                    {faculties.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
            <section
              aria-label="Danh sách hồ sơ"
              className="border-line-strong min-h-[488px] overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[790px] border-collapse text-left">
                  <thead className="table-header-brand border-line-strong bg-surface-2 text-fg-muted border-b text-[12px] font-bold tracking-[0.05em]">
                    <tr>
                      <th scope="col" className="w-12 px-4 py-4">
                        <span className="sr-only">Chọn</span>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleSort('id')}
                          className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                        >
                          <span>MSSV</span>
                          {renderSortIcon('id')}
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleSort('name')}
                          className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                        >
                          <span>Họ tên</span>
                          {renderSortIcon('name')}
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleSort('faculty')}
                          className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                        >
                          <span>Khoa</span>
                          {renderSortIcon('faculty')}
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleSort('status')}
                          className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                        >
                          <span>Trạng thái</span>
                          {renderSortIcon('status')}
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => handleSort('lecturer')}
                          className="group inline-flex items-center gap-1 font-bold transition-colors hover:text-slate-800"
                        >
                          <span>Giảng viên phụ trách</span>
                          {renderSortIcon('lecturer')}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-line-strong divide-y">
                    {sortedApplications.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-400">
                          Không tìm thấy hồ sơ nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      sortedApplications.map((application) => {
                        const isSelected = selectedIds.includes(application.id);
                        return (
                          <tr
                            key={application.id}
                            className={isSelected ? 'bg-danger-soft/10' : ''}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Chọn hồ sơ ${application.id}`}
                                checked={isSelected}
                                onChange={() => toggleApplication(application.id)}
                                className="accent-accent size-[18px]"
                              />
                            </td>
                            <td className="px-4 py-3 text-sm font-semibold">{application.id}</td>
                            <td className="px-4 py-3 text-sm">{application.name}</td>
                            <td className="text-fg-muted px-4 py-3 text-sm">
                              {application.faculty}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-1 text-[12px] font-semibold ${application.status === 'Chờ phân công' ? 'bg-danger-soft text-danger' : 'bg-ok-soft text-fg-muted'}`}
                              >
                                {application.status}
                              </span>
                            </td>
                            <td className="text-fg-muted px-4 py-3 text-sm">
                              {application.lecturer}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <aside className="border-line-strong rounded-xl border bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] xl:sticky xl:top-20 xl:self-start">
            <div className="border-line-strong flex items-center justify-between gap-3 border-b pb-2">
              <h2 className="text-base leading-6 font-semibold">Phân công giảng viên</h2>
              <span className="bg-accent-strong rounded px-2 py-1 text-[12px] font-semibold text-white">
                {selectedCount} đã chọn
              </span>
            </div>
            <label className="text-fg-muted mt-5 block text-[12px] font-semibold tracking-[0.05em]">
              Chọn giảng viên
              <span className="relative mt-2 block">
                <Search
                  aria-hidden="true"
                  className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                />
                <input
                  defaultValue="TS. Nguyễn Hữu D"
                  className="border-line-strong focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white py-1 pr-3 pl-9 text-sm outline-none focus:ring-1"
                />
              </span>
            </label>
            <section
              aria-label="Thông tin giảng viên được chọn"
              className="border-line-strong bg-surface-2 mt-3 rounded-lg border p-4"
            >
              <div className="flex items-center gap-3">
                <span className="bg-accent-strong text-accent-line grid size-8 place-items-center rounded-full text-sm">
                  D
                </span>
                <div>
                  <p className="text-sm">TS. Nguyễn Hữu D</p>
                  <p className="text-fg-muted text-[13px]">Khoa KHMT</p>
                </div>
              </div>
              <div className="border-line-strong mt-3 border-t pt-3">
                <div className="text-fg-muted flex items-center justify-between text-[13px]">
                  <span>Hồ sơ đang phụ trách</span>
                  <strong className="text-fg text-sm">5 / 10</strong>
                </div>
                <div className="bg-line mt-3 h-1.5 overflow-hidden rounded-full">
                  <div className="bg-accent h-full w-1/2 rounded-full" />
                </div>
              </div>
            </section>
            <label className="text-fg-muted mt-4 block text-[12px] font-semibold tracking-[0.05em]">
              Hạn đánh giá
              <input
                placeholder="mm/dd/yyyy"
                className="border-line-strong placeholder:text-fg-muted focus:border-accent focus:ring-accent/20 mt-2 h-8 w-full rounded-md border bg-white px-3 text-sm outline-none focus:ring-1"
              />
            </label>
            <div className="mt-90 space-y-3">
              <Button
                type="button"
                className="bg-accent hover:bg-accent-strong h-10 w-full rounded-md text-[12px] font-semibold tracking-[0.05em] text-white"
              >
                Phân công ({selectedCount} hồ sơ)
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="border-line-strong text-fg hover:bg-surface-2 h-8 rounded-md text-[12px] font-semibold"
                >
                  Phân công lại
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-danger text-danger hover:bg-danger-soft h-8 rounded-md text-[12px] font-semibold"
                >
                  Gỡ phân công
                </Button>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}

export function ReviewerAssignmentsView() {
  const { canApprove, canRead } = useRbac();
  const hasPermission = canApprove('PROGRAM_CYCLE') || canRead('PROGRAM_CYCLE');

  if (!hasPermission) {
    return <AccessDeniedView />;
  }

  return <DashboardSession>{() => <ReviewerAssignmentsContent />}</DashboardSession>;
}
