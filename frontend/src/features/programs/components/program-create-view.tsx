"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { InputAddon, InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Select } from "@/components/ui/select";
import { SelectionCard } from "@/components/ui/selection-card";
import { FormSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import { createProgram } from "@/features/programs/api/programs.api";
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from "@/features/programs/hooks/programs.queries";
import type { MajorOption } from "@/features/programs/types/programs.types";
import { getApiErrorMessage } from "@/lib/api-error";
import { notification } from "@/lib/notification";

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
      notification.success("Đã tạo chương trình KSTN mới.");
      router.push("/dashboard/programs");
      router.refresh();
    },
  });

  const options = optionsQuery.data;
  const isSystemAdministrator = user.roleCodes.includes("SYSTEM_ADMINISTRATOR");

  const facultyOptions = useMemo(
    () =>
      options?.faculties.map((f) => ({
        value: f.code,
        label: f.name,
        sublabel: f.code,
      })) ?? [],
    [options?.faculties],
  );

  const effectiveFacultyCode = useMemo(() => {
    if (facultyCode) return facultyCode;
    if (!options?.faculties || options.faculties.length === 0) return "";

    if (isSystemAdministrator) {
      const fit = options.faculties.find(
        (f) =>
          f.code === "FIT" || f.name.toLowerCase().includes("công nghệ thông tin"),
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
    return options.majors.filter(
      (major: MajorOption) => major.facultyCode === effectiveFacultyCode,
    );
  }, [options?.majors, effectiveFacultyCode]);

  if (optionsQuery.isPending) {
    return <FormSkeleton />;
  }

  if (!options) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] px-4 pt-24 pb-12 lg:pl-20">
        <p className="p-6 text-sm text-[#ba1a1a]">
          {getApiErrorMessage(optionsQuery.error)}
        </p>
      </main>
    );
  }

  const toggleVersion = (id: string) =>
    setVersionIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (
      !majorCode ||
      !name.trim() ||
      !versionIds.length
    ) {
      setError(
        "Nhập đủ thông tin và chọn ít nhất một phiên bản bộ tiêu chí đã công bố.",
      );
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

  return (
    <main className="min-h-dvh bg-[#f7f9fc] px-4 pt-24 pb-24 text-[#191c1e] lg:pb-12 lg:pl-20">
      <div className="mx-auto max-w-4xl">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
              Quản lý chương trình
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Tạo chương trình KSTN
            </h1>
            <p className="mt-2 text-sm leading-5 text-[#434651]">
              Mỗi chương trình chỉ sử dụng các phiên bản đã công bố của scoring rule sets.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/programs" />}
            variant="outline"
            className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
          >
            <ArrowLeft
              aria-hidden="true"
              className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1"
            />
            Quay lại danh sách
          </Button>
        </div>

        {/* Main Form Card */}
        <form
          onSubmit={submit}
          className="mt-8 rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
        >
          <h2 className="text-lg font-semibold">Khởi tạo chương trình</h2>
          <p className="mt-1 text-sm text-[#434651]">
            Điền thông tin cơ bản và gắn phiên bản bộ tiêu chí áp dụng cho chương trình.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <FormField label="TÊN CHƯƠNG TRÌNH" required>
              <Input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Chương trình KSTN Kỹ thuật Phần mềm K18"
              />
            </FormField>

            <FormField
              label="KHÓA ÁP DỤNG"
              required
              helper="Nhập số khóa, ví dụ 18 tương ứng K18."
            >
              <InputGroup>
                <InputAddon>K</InputAddon>
                <InputGroupInput
                  required
                  type="number"
                  min="1"
                  value={cohortYear}
                  onChange={(event) => setCohortYear(event.target.value)}
                  placeholder="18"
                  aria-label="Số khóa áp dụng"
                />
              </InputGroup>
            </FormField>

            <FormField
              label="KHOA / ĐƠN VỊ QUẢN LÝ"
              required
              helper={
                !isSystemAdministrator
                  ? "Đơn vị mặc định của tài khoản (không thể đổi)."
                  : undefined
              }
              error={
                optionsQuery.error ? getApiErrorMessage(optionsQuery.error) : null
              }
            >
              <SearchableSelect
                options={facultyOptions}
                value={effectiveFacultyCode}
                onChange={(newFaculty) => {
                  setFacultyCode(newFaculty);
                  if (
                    options &&
                    !options.majors.some(
                      (m) => m.facultyCode === newFaculty && m.code === majorCode,
                    )
                  ) {
                    setMajorCode("");
                  }
                }}
                disabled={!isSystemAdministrator}
                placeholder="Chọn khoa / viện"
                searchPlaceholder="Tìm kiếm khoa / viện..."
                required
              />
            </FormField>

            <FormField
              label="NGÀNH ÁP DỤNG"
              required
              helper={
                !effectiveFacultyCode
                  ? "Cần chọn Khoa / Đơn vị quản lý trước để chọn ngành."
                  : undefined
              }
            >
              <Select
                required
                value={majorCode}
                onChange={(event) => setMajorCode(event.target.value)}
                disabled={!effectiveFacultyCode || availableMajors.length === 0}
              >
                {!effectiveFacultyCode ? (
                  <option value="" disabled>
                    Vui lòng chọn khoa / đơn vị quản lý trước
                  </option>
                ) : availableMajors.length === 0 ? (
                  <option value="" disabled>
                    Không có ngành thuộc khoa này
                  </option>
                ) : (
                  <>
                    <option value="">Chọn ngành</option>
                    {availableMajors.map((major) => (
                      <option key={major.code} value={major.code}>
                        {major.name} ({major.code})
                      </option>
                    ))}
                  </>
                )}
              </Select>
            </FormField>

            <FormField
              label="MÔ TẢ"
            
              helper="Mô tả mục tiêu và đối tượng đào tạo."
              className="sm:col-span-2"
            >
              <Textarea
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Mô tả về mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
              />
            </FormField>

            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                PHIÊN BẢN BỘ TIÊU CHÍ ĐÃ CÔNG BỐ <span className="text-[#ba1a1a]">*</span>
              </span>
              <p className="mb-3 text-xs text-[#747782]">
                Chọn ít nhất một phiên bản bộ tiêu chí để áp dụng cho chương trình.
              </p>
              {options.scoringRuleSetVersions.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {options.scoringRuleSetVersions.map((version) => (
                    <SelectionCard
                      key={version.id}
                      type="checkbox"
                      checked={versionIds.includes(version.id)}
                      onCheckedChange={() => toggleVersion(version.id)}
                      title={version.name}
                      description={`Phiên bản ${version.versionNumber} · ${version.criterionCount} tiêu chí`}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-sm text-[#434651]">
                  Chưa có phiên bản bộ tiêu chí nào được công bố. Vui lòng công bố một phiên bản trước.
                </p>
              )}
            </div>

            {isSystemAdministrator ? (
              <FormField
                label="LÝ DO CAN THIỆP"
                required
                helper="Quản trị viên hệ thống phải nêu lý do can thiệp khi tạo chương trình."
                className="sm:col-span-2"
              >
                <Textarea
                  required
                  rows={3}
                  value={adminReason}
                  onChange={(event) => setAdminReason(event.target.value)}
                  placeholder="Nêu lý do quản trị viên hệ thống tạo chương trình thay cho Khoa/Ngành..."
                />
              </FormField>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="mt-4 text-sm text-[#ba1a1a]">
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              nativeButton={false}
              render={<Link href="/dashboard/programs" />}
              className="h-10"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              {mutation.isPending ? (
                <LoaderCircle aria-hidden="true" className="mr-2 animate-spin" />
              ) : (
                <Plus aria-hidden="true" className="mr-2" />
              )}
              Tạo chương trình
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
