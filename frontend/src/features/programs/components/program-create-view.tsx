"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { FormSkeleton } from "@/components/ui/skeleton";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import { createProgram } from "@/features/programs/api/programs.api";
import { programCreationOptionsQueryOptions, programQueryKeys } from "@/features/programs/hooks/programs.queries";
import type { MajorOption } from "@/features/programs/types/programs.types";
import { getApiErrorMessage } from "@/lib/api-error";

export function ProgramCreateView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const optionsQuery = useQuery(programCreationOptionsQueryOptions());
  const [facultyCode, setFacultyCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [majorCode, setMajorCode] = useState("");
  const [cohortYear, setCohortYear] = useState("18");
  const [versionIds, setVersionIds] = useState<string[]>([]);
  const [adminReason, setAdminReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createProgram,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      router.push("/dashboard/programs");
      router.refresh();
    },
  });

  const options = optionsQuery.data;
  const isSystemAdministrator = user.roleCodes.includes("SYSTEM_ADMINISTRATOR");

  const effectiveFacultyCode = useMemo(() => {
    if (facultyCode) return facultyCode;
    if (!options?.faculties || options.faculties.length === 0) return "";

    if (isSystemAdministrator) {
      const fit = options.faculties.find(
        (f) => f.code === "FIT" || f.name.toLowerCase().includes("công nghệ thông tin"),
      );
      return fit?.code ?? options.faculties[0].code;
    }

    const userFacCode = user.facultyCodes?.[0];
    const match = options.faculties.find(
      (f) =>
        (userFacCode && f.code === userFacCode) ||
        f.code === "FIT" ||
        f.name.toLowerCase().includes("công nghệ thông tin"),
    );
    return match?.code ?? options.faculties[0]?.code ?? "FIT";
  }, [facultyCode, options?.faculties, isSystemAdministrator, user.facultyCodes]);

  const availableMajors = useMemo<MajorOption[]>(() => {
    if (!options?.majors) return [];
    if (!effectiveFacultyCode) return options.majors;
    return options.majors.filter((major: MajorOption) => major.facultyCode === effectiveFacultyCode);
  }, [options?.majors, effectiveFacultyCode]);

  if (optionsQuery.isPending) {return <FormSkeleton />;}
  if (!options) {return <p className="p-6 text-sm text-red-700">{getApiErrorMessage(optionsQuery.error)}</p>;}

  const toggleVersion = (id: string) => setVersionIds((current) =>
    current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!majorCode || !name.trim() || description.trim().length < 20 || !versionIds.length) {
      setError("Nhập đủ thông tin và chọn ít nhất một phiên bản bộ tiêu chí đã công bố.");
      return;
    }
    if (isSystemAdministrator && !adminReason.trim()) {
      setError("Quản trị viên hệ thống phải nêu lý do tạo chương trình.");
      return;
    }
    try {
      await mutation.mutateAsync({
        ...(isSystemAdministrator ? { adminReason: adminReason.trim() } : {}),
        code: `${majorCode}-K${cohortYear}`,
        cohortYear: Number(cohortYear),
        description: description.trim(),
        majorCode,
        name: name.trim(),
        scoringRuleSetVersionIds: versionIds,
        totalKstnYears: 3,
      });
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    }
  }

  return <main className="min-h-dvh bg-[#f7f9fc] px-4 pt-24 pb-12 lg:pl-20">
    <div className="mx-auto max-w-4xl">
      <Link href="/dashboard/programs" className="text-sm font-semibold text-[#002b6b]">← Quay lại chương trình</Link>
      <h1 className="mt-5 text-3xl font-bold text-[#191c1e]">Tạo chương trình KSTN</h1>
      <p className="mt-2 text-sm text-[#434651]">Mỗi chương trình chỉ sử dụng các phiên bản đã công bố của scoring rule sets.</p>
      <form onSubmit={submit} className="mt-6 space-y-6 rounded-xl bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium">Tên chương trình<input value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-10 w-full rounded border p-2" required /></label>
        <label className="block text-sm font-medium">Mô tả<textarea value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 min-h-24 w-full rounded border p-2" required /></label>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium">
            Khoa / viện
            <select
              value={effectiveFacultyCode}
              onChange={(event) => {
                const newFaculty = event.target.value;
                setFacultyCode(newFaculty);
                if (
                  options &&
                  !options.majors.some((m) => m.facultyCode === newFaculty && m.code === majorCode)
                ) {
                  setMajorCode("");
                }
              }}
              disabled={!isSystemAdministrator}
              className={`mt-2 h-10 w-full rounded border p-2 text-sm ${
                !isSystemAdministrator
                  ? "cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]"
                  : "bg-white"
              }`}
              required
            >
              <option value="">Chọn khoa / viện</option>
              {options.faculties.map((faculty) => (
                <option key={faculty.code} value={faculty.code}>
                  {faculty.name}
                </option>
              ))}
            </select>
            {!isSystemAdministrator ? (
              <span className="mt-1 block text-xs text-[#747782]">
                Đơn vị mặc định của tài khoản (không thể đổi).
              </span>
            ) : null}
          </label>
          <label className="block text-sm font-medium">
            Ngành
            <select
              value={majorCode}
              onChange={(event) => setMajorCode(event.target.value)}
              className="mt-2 h-10 w-full rounded border p-2 text-sm bg-white"
              required
            >
              <option value="">Chọn ngành</option>
              {availableMajors.map((major) => (
                <option key={major.code} value={major.code}>
                  {major.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            Khóa
            <input
              type="number"
              min="1"
              value={cohortYear}
              onChange={(event) => setCohortYear(event.target.value)}
              className="mt-2 h-10 w-full rounded border p-2 text-sm bg-white"
              required
            />
          </label>
        </div>
        <fieldset><legend className="text-sm font-semibold">Phiên bản bộ tiêu chí đã công bố</legend><div className="mt-3 space-y-2">{options.scoringRuleSetVersions.map((version) => <label key={version.id} className="flex cursor-pointer gap-3 rounded border p-3"><input type="checkbox" checked={versionIds.includes(version.id)} onChange={() => toggleVersion(version.id)} /><span><span className="font-medium">{version.name}</span><span className="block text-xs text-[#5d5f68]">Phiên bản {version.versionNumber} · {version.criterionCount} tiêu chí</span></span></label>)}</div></fieldset>
        {isSystemAdministrator ? <label className="block text-sm font-medium">Lý do can thiệp<textarea value={adminReason} onChange={(event) => setAdminReason(event.target.value)} className="mt-2 min-h-20 w-full rounded border p-2" required /></label> : null}
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <Button type="submit" disabled={mutation.isPending} className="bg-[#002b6b] text-white">{mutation.isPending ? "Đang tạo..." : "Tạo chương trình"}</Button>
      </form>
    </div>
  </main>;
}
