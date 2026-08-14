"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarDays,
  GraduationCap,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import {
  programCreationOptionsQueryOptions,
  programsQueryOptions,
} from "@/features/programs/hooks/programs.queries";
import type {
  ProgramStatus,
  ProgramSummary,
} from "@/features/programs/types/programs.types";
import { getApiErrorMessage } from "@/lib/api-error";

const statusLabels: Record<ProgramStatus, string> = {
  ACTIVE: "Đang hoạt động",
  DRAFT: "Bản nháp",
  INACTIVE: "Ngừng hoạt động",
};

const programFilterStatuses = ["ALL", "DRAFT", "ACTIVE", "INACTIVE"] as const;

function StatusBadge({ status }: { status: ProgramStatus }) {
  const className =
    status === "ACTIVE"
      ? "bg-[#e4f4e8] text-[#0b6b3e]"
      : status === "DRAFT"
        ? "bg-[#fff3e0] text-[#735a00]"
        : "bg-[#e0e3e6] text-[#434651]";

  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${className}`}>
      {statusLabels[status]}
    </span>
  );
}

export function ProgramsView() {
  const { user } = useAuthSession();
  const isSystemAdministrator = user.roleCodes.includes("SYSTEM_ADMINISTRATOR");
  const userDefaultFacultyCode = user.facultyCodes?.[0] || "FIT";

  const [{ faculty, q: query, status }, setFilters] = useQueryStates({
    faculty: parseAsString.withDefault("ALL"),
    q: parseAsString.withDefault(""),
    status: parseAsStringLiteral(programFilterStatuses).withDefault("ALL"),
  });

  const effectiveFacultyFilter = isSystemAdministrator
    ? faculty
    : userDefaultFacultyCode;

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled:
      isSystemAdministrator ||
      user.roleCodes.some((role) =>
        ["MAJOR_HEAD", "FACULTY_ADMINISTRATOR"].includes(role),
      ),
  });

  const programsQuery = useQuery(programsQueryOptions());
  const programs: ProgramSummary[] = programsQuery.data ?? [];
  const error = programsQuery.error
    ? getApiErrorMessage(programsQuery.error)
    : null;
  const isLoading = programsQuery.isPending;
  const canCreate = user.roleCodes.some((role) =>
    ["MAJOR_HEAD", "SYSTEM_ADMINISTRATOR"].includes(role),
  );

  const facultiesOptions = useMemo(() => {
    const map = new Map<string, string>();

    if (creationOptionsQuery.data?.faculties) {
      for (const f of creationOptionsQuery.data.faculties) {
        map.set(f.code, f.name);
      }
    }

    for (const p of programs) {
      if (p.facultyCode && p.facultyName) {
        map.set(p.facultyCode, p.facultyName);
      }
    }

    return Array.from(map.entries())
      .map(([code, name]) => ({ code, name }))
      .toSorted((first, second) => first.name.localeCompare(second.name, "vi"));
  }, [creationOptionsQuery.data?.faculties, programs]);

  const visiblePrograms = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("vi");

    return programs.filter((program) => {
      const matchesFaculty =
        effectiveFacultyFilter === "ALL" ||
        program.facultyCode === effectiveFacultyFilter;
      const matchesStatus = status === "ALL" || program.status === status;
      const matchesQuery =
        !normalizedQuery ||
        [
          program.code,
          program.name,
          program.majorName,
          program.facultyName,
        ].some((value) => value.toLocaleLowerCase("vi").includes(normalizedQuery));
      return matchesFaculty && matchesStatus && matchesQuery;
    });
  }, [effectiveFacultyFilter, programs, query, status]);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Chương trình KSTN
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-5 text-[#434651]">
              Quản lý chương trình theo ngành, khóa áp dụng và phiên bản bộ tiêu chí.
            </p>
          </div>
          {canCreate ? (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/programs/new" />}
              className="h-10 gap-2 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              <Plus aria-hidden="true" className="size-4" />
              Thêm chương trình
            </Button>
          ) : null}
        </div>

        <section
          aria-label="Bộ lọc chương trình"
          className="mt-6 grid gap-3 rounded-xl border border-[#c4c6d2]/40 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)] md:grid-cols-[minmax(0,1fr)_220px_220px]"
        >
          <label className="relative block">
            <span className="sr-only">Tìm chương trình</span>
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
            />
            <input
              value={query}
              onChange={(event) => void setFilters({ q: event.target.value })}
              placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
              className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] pr-3 pl-10 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
            />
          </label>
          <label className="relative block">
            <span className="sr-only">Lọc theo khoa hoặc viện</span>
            <select
              value={effectiveFacultyFilter}
              onChange={(event) =>
                void setFilters({
                  faculty: event.target.value,
                })
              }
              disabled={!isSystemAdministrator}
              title={
                !isSystemAdministrator
                  ? "Chủ nhiệm ngành và các vai trò khác cố định theo khoa của mình"
                  : "Chọn khoa hoặc viện để lọc"
              }
              className={`h-10 w-full rounded-lg border border-[#c4c6d2] px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 ${
                !isSystemAdministrator
                  ? "cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]"
                  : "bg-[#f7f9fc]"
              }`}
            >
              {isSystemAdministrator ? (
                <option value="ALL">Tất cả khoa / viện</option>
              ) : null}
              {facultiesOptions.map((fac) => (
                <option key={fac.code} value={fac.code}>
                  {fac.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Lọc theo trạng thái</span>
            <select
              value={status}
              onChange={(event) =>
                void setFilters({
                  status: event.target.value as (typeof programFilterStatuses)[number],
                })
              }
              className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="INACTIVE">Ngừng hoạt động</option>
            </select>
          </label>
        </section>

        {error ? (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a] sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void programsQuery.refetch()}
              className="h-9 border-[#ba1a1a]/40 bg-white"
            >
              Thử lại
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <TableSkeleton className="mt-6" label="Đang tải chương trình" />
        ) : visiblePrograms.length ? (
          <div className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651] uppercase">
                  <tr>
                    <th className="px-5 py-4">Chương trình</th>
                    <th className="px-5 py-4">Ngành / Khoa</th>
                    <th className="px-5 py-4">Khóa</th>
                    <th className="px-5 py-4">Thời lượng</th>
                    <th className="px-5 py-4">Bộ tiêu chí</th>
                    <th className="px-5 py-4">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e0e3e6]">
                  {visiblePrograms.map((program) => (
                    <tr key={program.id} className="hover:bg-[#f7f9fc]">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[#191c1e]">{program.name}</p>
                        <p className="mt-1 text-[12px] font-semibold text-[#002b6b]">
                          {program.code}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium">{program.majorName}</p>
                        <p className="mt-1 text-[12px] text-[#747782]">
                          {program.facultyName}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">{program.cohortYear ?? "—"}</td>
                      <td className="px-5 py-4 text-sm">
                        {program.totalKstnYears ? `${program.totalKstnYears} năm` : "—"}
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold">
                        {program.scoringRuleSetCount}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={program.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#e0e3e6] md:hidden">
              {visiblePrograms.map((program) => (
                <article key={program.id} className="space-y-4 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{program.name}</p>
                      <p className="mt-1 text-[12px] font-semibold text-[#002b6b]">
                        {program.code}
                      </p>
                    </div>
                    <StatusBadge status={program.status} />
                  </div>
                  <p className="text-[13px] leading-[18px] text-[#434651]">
                    {program.majorName} · {program.facultyName}
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#f2f4f7] p-2">
                      <CalendarDays
                        aria-hidden="true"
                        className="mx-auto size-4 text-[#747782]"
                      />
                      <p className="mt-1 text-[12px] font-semibold">
                        {program.cohortYear ?? "—"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#f2f4f7] p-2">
                      <GraduationCap
                        aria-hidden="true"
                        className="mx-auto size-4 text-[#747782]"
                      />
                      <p className="mt-1 text-[12px] font-semibold">
                        {program.totalKstnYears
                          ? `${program.totalKstnYears} năm`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#f2f4f7] p-2">
                      <BookOpenCheck
                        aria-hidden="true"
                        className="mx-auto size-4 text-[#747782]"
                      />
                      <p className="mt-1 text-[12px] font-semibold">
                        {program.scoringRuleSetCount} bộ
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <GraduationCap aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-hanken)] text-lg font-semibold">
              {programs.length ? "Không có chương trình phù hợp" : "Chưa có chương trình"}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-5 text-[#434651]">
              {programs.length
                ? "Thử thay đổi từ khóa hoặc bộ lọc trạng thái."
                : "Thêm chương trình đầu tiên và gắn phiên bản bộ tiêu chí áp dụng."}
            </p>
            {canCreate && programs.length === 0 ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/programs/new" />}
                className="mt-5 h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
              >
                <Plus aria-hidden="true" className="size-4" />
                Thêm chương trình
              </Button>
            ) : null}
          </section>
        )}

        {!isLoading && visiblePrograms.length ? (
          <p className="mt-3 text-right text-[12px] text-[#747782]">
            Hiển thị {visiblePrograms.length} / {programs.length} chương trình
          </p>
        ) : null}
      </div>
    </main>
  );
}
