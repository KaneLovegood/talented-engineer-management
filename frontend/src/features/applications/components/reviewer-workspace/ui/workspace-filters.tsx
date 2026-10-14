'use client';

import { Search } from 'lucide-react';

interface WorkspaceFiltersProps {
  cycleFilter: string;
  filteredCycles: Array<{ academicYear?: string; id: string; name: string }>;
  onCycleChange: (value: string) => void;
  onProgramChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  programFilter: string;
  programs: Array<{ facultyName?: string; id: string; name: string }>;
  searchQuery: string;
  statusFilter: string;
}

// Thanh lọc hồ sơ workspace, tách từ applications-view.tsx (không đổi UI).
export function WorkspaceFilters({
  cycleFilter,
  filteredCycles,
  onCycleChange,
  onProgramChange,
  onSearchChange,
  onStatusChange,
  programFilter,
  programs,
  searchQuery,
  statusFilter,
}: WorkspaceFiltersProps) {
  return (
    <section
      aria-label="Bộ lọc hồ sơ"
      className="border-line-strong/40 grid items-end gap-3.5 rounded-2xl border bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* Filter: Program & Faculty */}
      <label className="block min-w-0">
        <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
          CHƯƠNG TRÌNH KSTN & KHOA
        </span>
        <select
          value={programFilter}
          onChange={(e) => onProgramChange(e.target.value)}
          className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
        >
          <option value="ALL">Tất cả chương trình KSTN</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.facultyName ? `— (${p.facultyName})` : ''}
            </option>
          ))}
        </select>
      </label>

      {/* Filter: Admission Cycle */}
      <label className="block min-w-0">
        <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
          ĐỢT XÉT TUYỂN
        </span>
        <select
          value={cycleFilter}
          onChange={(e) => onCycleChange(e.target.value)}
          className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
        >
          <option value="ALL">Tất cả đợt xét tuyển</option>
          {filteredCycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.academicYear ? `(${c.academicYear})` : ''}
            </option>
          ))}
        </select>
      </label>

      {/* Filter: Application Status */}
      <label className="block min-w-0">
        <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
          TRẠNG THÁI HỒ SƠ
        </span>
        <select
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="DRAFT">Chưa nộp</option>
          <option value="PENDING">Chờ duyệt</option>
          <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
          <option value="APPROVED">Đạt</option>
          <option value="REJECTED">Không đạt</option>
          <option value="CLASS_ASSIGNED">Đã xếp lớp</option>
          <option value="CONTINUED">Tiếp tục học</option>
          <option value="COMPLETED">Hoàn thành</option>
        </select>
      </label>

      {/* Filter: Search Input */}
      <div className="block min-w-0">
        <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
          TÌM KIẾM SINH VIÊN
        </span>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm MSSV, Họ tên..."
            className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border pr-3 pl-9 text-xs transition outline-none focus:bg-white"
          />
        </div>
      </div>
    </section>
  );
}
