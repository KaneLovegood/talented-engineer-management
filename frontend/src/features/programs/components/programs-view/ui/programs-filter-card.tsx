'use client';

import { Search } from 'lucide-react';

import type { ProgramsViewModel } from '../hooks/use-programs-view';

export function ProgramsFilterCard({ vm }: { vm: ProgramsViewModel }) {
  const {
    academicYearOptions,
    cohort,
    cohortOptions,
    effectiveFacultyFilter,
    facultiesOptions,
    isSystemAdministrator,
    query,
    setFilters,
    year,
  } = vm;

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        {/* Search Input */}
        <div className="relative sm:col-span-2 lg:col-span-6">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => void setFilters({ q: event.target.value || null })}
            placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
            aria-label="Tìm kiếm chương trình"
            className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Faculty Select */}
        <div className="lg:col-span-2">
          {isSystemAdministrator ? (
            <select
              value={effectiveFacultyFilter}
              onChange={(event) =>
                void setFilters({
                  faculty: event.target.value,
                })
              }
              title="Chọn khoa hoặc đơn vị để lọc"
              className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả khoa / đơn vị</option>
              {facultiesOptions.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700">
              {facultiesOptions.find((f) => f.code === effectiveFacultyFilter)?.name ??
                effectiveFacultyFilter}
            </div>
          )}
        </div>

        {/* Cohort Select */}
        <div className="lg:col-span-2">
          <select
            value={cohort}
            onChange={(event) =>
              void setFilters({
                cohort: event.target.value,
              })
            }
            aria-label="Lọc theo khóa"
            className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
          >
            <option value="ALL">Tất cả khóa</option>
            {cohortOptions.map((c) => (
              <option key={c} value={c}>
                {c.startsWith('K') || c.startsWith('k') ? c.toUpperCase() : `K${c}`}
              </option>
            ))}
          </select>
        </div>

        {/* Academic Year Select */}
        <div className="lg:col-span-2">
          <select
            value={year}
            onChange={(event) =>
              void setFilters({
                year: event.target.value,
              })
            }
            aria-label="Lọc theo năm học"
            className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
          >
            <option value="ALL">Tất cả năm học</option>
            {academicYearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
