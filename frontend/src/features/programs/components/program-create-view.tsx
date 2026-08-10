"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Check,
  ChevronDown,
  CircleCheck,
  Eye,
  LoaderCircle,
  Search,
  Send,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import { FormSkeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import { createProgram } from "@/features/programs/api/programs.api";
import { CriteriaProfileDetailDialog } from "@/features/programs/components/criteria-profile-detail-dialog";
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from "@/features/programs/hooks/programs.queries";
import type {
  CreatedProgram,
  ProgramCreationOptions,
  ScoringRuleSetVersionOption,
} from "@/features/programs/types/programs.types";

const fieldClassName =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm text-[#191c1e] outline-none transition-colors placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#eceef1] disabled:text-[#747782]";

export const FACULTIES_AND_INSTITUTES = [
  "Khoa Công nghệ Cơ khí",
  "Khoa Công nghệ thông tin",
  "Khoa Công nghệ Điện",
  "Khoa Công nghệ Điện tử",
  "Khoa Công nghệ Động lực",
  "Khoa Công nghệ Nhiệt - Lạnh",
  "Khoa Công nghệ May - Thời trang",
  "Khoa Công nghệ Hóa học",
  "Khoa Khoa học Cơ bản",
  "Khoa Luật và Khoa học chính trị",
  "Khoa Ngoại ngữ",
  "Khoa Quản trị Kinh doanh",
  "Khoa Thương mại - Du lịch",
  "Khoa Kỹ thuật Xây dựng",
  "Khoa Khoa học Sức khỏe",
  "Viện Tài chính – Kế toán",
  "Viện Công nghệ Sinh học và Thực phẩm",
  "Viện Khoa học Công nghệ và Quản lý Môi trường",
] as const;

interface ProgramForm {
  adminReason: string;
  code: string;
  cohortYear: string;
  criteriaProfileIds: string[];
  description: string;
  facultyName: string;
  majorInput: string;
  majorCode: string;
  name: string;
  scoringRuleSetVersionIds: string[];
}

type ConfirmationStep = "review" | "final" | "success" | null;

const initialForm: ProgramForm = {
  adminReason: "",
  code: "",
  cohortYear: "18",
  criteriaProfileIds: [],
  description: "",
  facultyName: "",
  majorInput: "",
  majorCode: "",
  name: "",
  scoringRuleSetVersionIds: [],
};

function generateProgramCode(name: string, majorInput: string): string {
  const cleanStr = (name + " " + majorInput)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const prefix = cleanStr.slice(0, 6) || "KSTN";
  const uniqueId = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${uniqueId}`;
}

function FormField({
  children,
  error,
  hint,
  label,
  required = false,
}: {
  children: ReactNode;
  error?: string;
  hint?: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[13px] font-semibold leading-[18px] text-[#434651]">
        {label}
        {required ? <span className="ml-1 text-[#ba1a1a]">*</span> : null}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-[12px] leading-4 text-[#ba1a1a]">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[12px] leading-4 text-[#747782]">{hint}</span>
      ) : null}
    </label>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="border-b border-[#c4c6d2]/70 pb-2 font-[family-name:var(--font-hanken)] text-lg font-semibold leading-6 text-[#002b6b]">
      {children}
    </h2>
  );
}

function SearchableFacultySelect({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (val: string) => void;
  error?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return FACULTIES_AND_INSTITUTES;
    return FACULTIES_AND_INSTITUTES.filter((item) =>
      item.toLowerCase().includes(term),
    );
  }, [search]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`${fieldClassName} flex items-center justify-between text-left cursor-pointer ${
          error ? "border-[#ba1a1a]" : ""
        }`}
      >
        <span className={value ? "text-[#191c1e] font-medium truncate" : "text-[#747782] truncate"}>
          {value || "Chọn Khoa / Viện quản lý..."}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-[#747782]" />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-64 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white shadow-lg">
          <div className="border-b border-[#e0e3e6] p-2 bg-[#f7f9fc]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#747782]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm khoa / viện..."
                autoFocus
                className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white pl-8 pr-2.5 text-xs text-[#191c1e] outline-none focus:border-[#002b6b]"
              />
            </div>
          </div>
          <ul className="max-h-48 overflow-y-auto py-1 text-xs">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const isSelected = item === value;
                return (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(item);
                        setIsOpen(false);
                        setSearch("");
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[#e9efff] ${
                        isSelected
                          ? "bg-[#e9efff] font-semibold text-[#002b6b]"
                          : "text-[#191c1e]"
                      }`}
                    >
                      <span>{item}</span>
                      {isSelected ? <Check className="size-3.5 text-[#002b6b]" /> : null}
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-3 text-center text-[#747782]">
                Không tìm thấy khoa / viện phù hợp
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function ConfirmationDialog({
  createdProgram,
  form,
  isSubmitting,
  majorLabel,
  onBack,
  onClose,
  onConfirm,
  onFinish,
  selectedCriteria,
  selectedScoringRuleSetVersions,
  step,
}: {
  createdProgram: CreatedProgram | null;
  form: ProgramForm;
  isSubmitting: boolean;
  majorLabel: string;
  onBack: () => void;
  onClose: () => void;
  onConfirm: () => void;
  onFinish: () => void;
  selectedCriteria: ProgramCreationOptions["criteriaProfiles"];
  selectedScoringRuleSetVersions: ScoringRuleSetVersionOption[];
  step: Exclude<ConfirmationStep, null>;
}) {
  const primaryButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primaryButtonRef.current?.focus();
  }, [step]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting && step !== "success") {
        onClose();
      }
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isSubmitting, onClose, step]);

  if (step === "success") {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4">
        <section
          aria-labelledby="success-title"
          aria-modal="true"
          role="dialog"
          className="w-full max-w-lg rounded-xl border border-[#c4c6d2]/60 bg-white p-6 shadow-[0_8px_30px_rgba(26,66,138,0.12)]"
        >
          <span className="grid size-12 place-items-center rounded-full bg-[#e4f4e8] text-[#0b6b3e]">
            <CircleCheck aria-hidden="true" className="size-7" />
          </span>
          <h2
            id="success-title"
            className="mt-4 font-[family-name:var(--font-hanken)] text-2xl font-bold text-[#191c1e]"
          >
            Đã thêm chương trình
          </h2>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            {createdProgram?.name} đã được tạo ở trạng thái bản nháp với phiên bản cấu hình 1.0.
          </p>
          {createdProgram?.warnings.length ? (
            <div className="mt-4 rounded-lg border border-[#e8c36a] bg-[#fff8e7] p-3 text-[13px] leading-[18px] text-[#5d4600]">
              <p className="font-semibold">Lưu ý trước khi công bố</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {createdProgram.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-6 flex justify-end">
            <Button
              ref={primaryButtonRef}
              type="button"
              onClick={onFinish}
              className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
            >
              Về danh sách chương trình
            </Button>
          </div>
        </section>
      </div>
    );
  }

  const isFinal = step === "final";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4">
      <section
        aria-describedby="confirmation-description"
        aria-labelledby="confirmation-title"
        aria-modal="true"
        role="dialog"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#c4c6d2]/60 bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)]"
      >
        <div className="border-b border-[#c4c6d2]/60 p-5">
          <div className="flex items-start gap-3">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-full ${
                isFinal ? "bg-[#fff3e0] text-[#805600]" : "bg-[#d9e2ff] text-[#002b6b]"
              }`}
            >
              {isFinal ? (
                <ShieldAlert aria-hidden="true" className="size-5" />
              ) : (
                <BookOpenCheck aria-hidden="true" className="size-5" />
              )}
            </span>
            <div>
              <p className="text-[12px] font-semibold tracking-[0.05em] text-[#747782] uppercase">
                Xác nhận {isFinal ? "2/2" : "1/2"}
              </p>
              <h2
                id="confirmation-title"
                className="font-[family-name:var(--font-hanken)] text-xl font-bold text-[#191c1e]"
              >
                {isFinal ? "Xác nhận tạo chương trình" : "Kiểm tra thông tin chương trình"}
              </h2>
            </div>
          </div>
          <p id="confirmation-description" className="mt-3 text-sm leading-5 text-[#434651]">
            {isFinal
              ? "Sau bước này hệ thống sẽ lưu chương trình và phiên bản tiêu chí đã chọn."
              : "Đối chiếu thông tin dưới đây trước khi chuyển sang xác nhận cuối cùng."}
          </p>
        </div>

        <div className="space-y-5 p-5">
          <dl className="grid gap-4 rounded-lg bg-[#f7f9fc] p-4 sm:grid-cols-2">
            {[
              ["Tên chương trình", form.name],
              ["Khoa / Viện quản lý", form.facultyName],
              ["Ngành áp dụng", form.majorInput],
              ["Khóa áp dụng", form.cohortYear ? `K${form.cohortYear}` : "—"],
              ["Trạng thái ban đầu", "Bản nháp"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12px] font-semibold tracking-[0.05em] text-[#747782] uppercase">
                  {label}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#191c1e]">{value}</dd>
              </div>
            ))}
          </dl>

          <div>
            <h3 className="text-sm font-semibold text-[#191c1e]">
              Phiên bản bộ tiêu chí ({selectedCriteria.length})
            </h3>
            <div className="mt-2 space-y-2">
              {selectedCriteria.map((criteria) => (
                <div
                  key={criteria.id}
                  className="flex items-start justify-between gap-4 rounded-lg border border-[#c4c6d2]/60 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#191c1e]">{criteria.title}</p>
                    <p className="mt-0.5 text-[12px] text-[#747782]">
                      Phiên bản {criteria.versionCode} · {criteria.criterionCount} tiêu chí
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                      criteria.validationStatus === "VALID"
                        ? "bg-[#e4f4e8] text-[#0b6b3e]"
                        : "bg-[#fff3e0] text-[#735a00]"
                    }`}
                  >
                    {criteria.validationStatus === "VALID" ? "Hợp lệ" : "Cần xác nhận"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {selectedScoringRuleSetVersions.length ? (
            <div>
              <h3 className="text-sm font-semibold text-[#191c1e]">
                Bộ tiêu chí đánh giá đã gắn ({selectedScoringRuleSetVersions.length})
              </h3>
              <div className="mt-2 space-y-2">
                {selectedScoringRuleSetVersions.map((version) => (
                  <div
                    key={version.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-[#c4c6d2]/60 p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#191c1e]">{version.name}</p>
                      <p className="mt-0.5 text-[12px] text-[#747782]">
                        Phiên bản {version.versionNumber} · {version.criterionCount} tiêu chí 
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#e4f4e8] px-2 py-1 text-[11px] font-semibold text-[#0b6b3e]">
                      Đã công bố
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {isFinal ? (
            <div className="flex gap-3 rounded-lg border border-[#e8c36a] bg-[#fff8e7] p-3 text-[13px] leading-[18px] text-[#5d4600]">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p>
                Chương trình được lưu dưới dạng bản nháp. Các bộ tiêu chí đang bị chặn
                không thể dùng để mở đợt xét cho tới khi các câu hỏi nghiệp vụ được xử lý.
              </p>
            </div>
          ) : null}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-[#c4c6d2]/60 p-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={isFinal ? onBack : onClose}
            className="h-10 border-[#002b6b]/35 text-[#002b6b] bg-white hover:bg-[#002b6b]/5 hover:border-[#002b6b]/60 hover:text-[#002b6b] transition-all px-4"
          >
            {isFinal ? (
              <span className="flex items-center gap-1.5">
                <ArrowLeft aria-hidden="true" className="size-4 transition-transform duration-200 group-hover/button:-translate-x-1" />
                Quay lại
              </span>
            ) : (
              "Chỉnh sửa"
            )}
          </Button>
          <Button
            ref={primaryButtonRef}
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Đang tạo
              </>
            ) : isFinal ? (
              <>
                <Send aria-hidden="true" className="size-4" />
                Tạo chương trình
              </>
            ) : (
              <>
                Tiếp tục
                <Check aria-hidden="true" className="size-4" />
              </>
            )}
          </Button>
        </footer>
      </section>
    </div>
  );
}

export function ProgramCreateView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const [pageError, setPageError] = useState<string | null>(null);
  const [confirmationStep, setConfirmationStep] = useState<ConfirmationStep>(null);
  const [detailCriteriaProfileId, setDetailCriteriaProfileId] = useState<string | null>(
    null,
  );
  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const checkScrollable = () => {
      setIsScrollable(
        document.documentElement.scrollHeight >
          document.documentElement.clientHeight + 100,
      );
    };
    checkScrollable();
    window.addEventListener("resize", checkScrollable);
    const observer = new MutationObserver(checkScrollable);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", checkScrollable);
      observer.disconnect();
    };
  }, []);

  const isSystemAdministrator = user.roleCodes.includes("SYSTEM_ADMINISTRATOR");
  const {
    clearErrors,
    formState: { errors },
    handleSubmit,
    setError,
    setValue,
    watch,
  } = useForm<ProgramForm>({ defaultValues: initialForm });
  const form = watch();
  const optionsQuery = useQuery(programCreationOptionsQueryOptions());
  const options = optionsQuery.data ?? null;
  const createMutation = useMutation({
    mutationFn: createProgram,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
    },
  });
  const createdProgram = createMutation.data ?? null;
  const isLoading = optionsQuery.isPending;
  const isSubmitting = createMutation.isPending;
  const visiblePageError = pageError ??
    (optionsQuery.error ? getApiErrorMessage(optionsQuery.error) : null);

  useEffect(() => {
    if (!options) return;

    if (form.majorInput) return;

    setValue(
      "criteriaProfileIds",
      options.criteriaProfiles.map((profile) => profile.id),
    );
    if (options.majors[0]) {
      setValue("majorInput", options.majors[0].name);
      setValue("majorCode", options.majors[0].code);
      const faculty = options.faculties.find(
        (f) => f.code === options.majors[0].facultyCode,
      );
      if (faculty) {
        setValue("facultyName", faculty.name);
      } else {
        setValue("facultyName", FACULTIES_AND_INSTITUTES[0]);
      }
    }
  }, [form.majorInput, options, setValue]);

  const selectedCriteria = useMemo(
    () =>
      options?.criteriaProfiles.filter((profile) =>
        form.criteriaProfileIds.includes(profile.id),
      ) ?? [],
    [form.criteriaProfileIds, options?.criteriaProfiles],
  );
  const selectedScoringRuleSetVersions = useMemo(
    () =>
      options?.scoringRuleSetVersions.filter((version) =>
        form.scoringRuleSetVersionIds.includes(version.id),
      ) ?? [],
    [form.scoringRuleSetVersionIds, options?.scoringRuleSetVersions],
  );

  function updateField<Key extends keyof ProgramForm>(key: Key, value: ProgramForm[Key]) {
    setValue(key, value as never, { shouldDirty: true });
    clearErrors(key);
  }

  function validate(): boolean {
    const nextErrors: Partial<Record<keyof ProgramForm, string>> = {};
    if (form.name.trim().length < 5) nextErrors.name = "Tên phải có ít nhất 5 ký tự.";
    if (!form.majorInput.trim()) nextErrors.majorInput = "Vui lòng nhập ngành áp dụng.";
    if (!form.facultyName.trim()) nextErrors.facultyName = "Vui lòng chọn Khoa / Viện quản lý.";
    if (+form.cohortYear < 1 || +form.cohortYear > 200) {
      nextErrors.cohortYear = "Khóa áp dụng phải là số khóa hợp lệ (ví dụ: 18).";
    }
    if (form.description.trim().length < 20) {
      nextErrors.description = "Mô tả phải có ít nhất 20 ký tự.";
    }
    if (form.criteriaProfileIds.length === 0) {
      nextErrors.criteriaProfileIds = "Chọn ít nhất một phiên bản bộ tiêu chí.";
    }
    if (isSystemAdministrator && !form.adminReason.trim()) {
      nextErrors.adminReason = "Quản trị viên hệ thống phải nhập lý do.";
    }
    clearErrors();
    Object.entries(nextErrors).forEach(([field, message]) => {
      setError(field as keyof ProgramForm, { message, type: "manual" });
    });
    return Object.keys(nextErrors).length === 0;
  }

  const handleReview = handleSubmit(() => {
    setPageError(null);
    if (validate()) setConfirmationStep("review");
  });

  async function handleCreate() {
    setPageError(null);

    const matchedMajor = options?.majors.find(
      (m) =>
        m.name.toLowerCase() === form.majorInput.trim().toLowerCase() ||
        m.code.toLowerCase() === form.majorInput.trim().toLowerCase() ||
        form.majorInput.trim().toLowerCase().includes(m.name.toLowerCase()),
    );
    const effectiveMajorCode = matchedMajor?.code || options?.majors[0]?.code || "SE";
    const effectiveCode = form.code || generateProgramCode(form.name, form.majorInput);

    try {
      await createMutation.mutateAsync({
        ...(isSystemAdministrator ? { adminReason: form.adminReason.trim() } : {}),
        code: effectiveCode,
        cohortYear: Number(form.cohortYear),
        criteriaProfileIds: form.criteriaProfileIds,
        description: form.description.trim(),
        majorCode: effectiveMajorCode,
        name: form.name.trim(),
        scoringRuleSetVersionIds: form.scoringRuleSetVersionIds,
        totalKstnYears: 3,
      });
      setConfirmationStep("success");
    } catch (error) {
      setPageError(getApiErrorMessage(error));
      setConfirmationStep(null);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pl-16 lg:pb-8">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <Link
          href="/dashboard/programs"
          className="group/link inline-flex items-center gap-2 rounded-lg border border-[#002b6b]/20 bg-white px-3 py-2 text-sm font-semibold text-[#002b6b] transition-all hover:bg-[#002b6b]/5 hover:border-[#002b6b]/40 hover:shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <ArrowLeft aria-hidden="true" className="size-4 transition-transform duration-200 group-hover/link:-translate-x-1" />
          Quay lại danh sách chương trình
        </Link>

        <section aria-labelledby="program-create-title" className="mt-5">
          <div className="max-w-3xl">
            <h1
              id="program-create-title"
              className="font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-9 tracking-[-0.02em] sm:text-[32px] sm:leading-10"
            >
              Thêm chương trình KSTN
            </h1>
            <p className="mt-2 text-sm leading-5 text-[#434651]">
              Khai báo chương trình theo ngành và gắn các phiên bản bộ tiêu chí áp
              dụng. Chương trình mới luôn bắt đầu ở trạng thái bản nháp.
            </p>
          </div>

          {visiblePageError ? (
            <div
              role="alert"
              className="mt-5 flex max-w-4xl gap-3 rounded-lg border border-[#ba1a1a]/30 bg-[#ffdad6] p-3 text-sm text-[#93000a]"
            >
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              <span>{visiblePageError}</span>
            </div>
          ) : null}

          {isLoading ? (
            <FormSkeleton className="mt-6" label="Đang tải dữ liệu cấu hình" />
          ) : options ? (
            <form onSubmit={handleReview} className="mt-6">
              <div className="grid items-start gap-6 xl:grid-cols-12">
                <div className="space-y-6 xl:col-span-8">
                  <section className="space-y-4 rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                    <SectionTitle>Thông tin chung</SectionTitle>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <FormField label="Tên chương trình" required error={errors.name?.message}>
                          <input
                            value={form.name}
                            onChange={(event) => updateField("name", event.target.value)}
                            className={fieldClassName}
                            placeholder="Ví dụ: Kỹ sư tài năng Kỹ thuật phần mềm"
                            autoComplete="off"
                          />
                        </FormField>
                      </div>
                      <FormField label="Khoa / Viện quản lý" required error={errors.facultyName?.message}>
                        <SearchableFacultySelect
                          value={form.facultyName}
                          onChange={(val) => updateField("facultyName", val)}
                          error={errors.facultyName?.message}
                        />
                      </FormField>
                      <FormField label="Ngành áp dụng" required error={errors.majorInput?.message}>
                        <input
                          value={form.majorInput}
                          onChange={(event) => updateField("majorInput", event.target.value)}
                          className={fieldClassName}
                          placeholder="Nhập chuyên ngành (ví dụ: Kỹ thuật phần mềm)"
                          autoComplete="off"
                        />
                      </FormField>
                      
                      <div className="md:col-span-2">
                        <FormField
                          label="KHÓA ÁP DỤNG"
                          required
                          error={errors.cohortYear?.message}
                          hint="Nhập số khóa, ví dụ 18 tương ứng K18."
                        >
                          <span className="relative flex h-10 w-full overflow-hidden rounded-lg border border-[#aeb8ca] bg-white shadow-[0_1px_2px_rgba(25,28,30,0.05)] transition focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
                            <span
                              aria-hidden="true"
                              className="flex px-3 shrink-0 items-center justify-center border-r border-[#aeb8ca] bg-[#f7f9fc] text-sm font-medium text-[#002b6b]"
                            >
                              K
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={form.cohortYear}
                              onChange={(event) => updateField("cohortYear", event.target.value)}
                              placeholder="18"
                              className="min-w-0 flex-1 bg-transparent px-2.5 text-sm text-[#191c1e] outline-none placeholder:text-[#8c909b]"
                            />
                          </span>
                        </FormField>
                      </div>

                      <div className="md:col-span-2">
                        <FormField label="Mô tả chương trình" required error={errors.description?.message}>
                          <textarea
                            value={form.description}
                            onChange={(event) =>
                              updateField("description", event.target.value)
                            }
                            className="min-h-28 w-full resize-y rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] px-3 py-2 text-sm leading-5 outline-none placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                            placeholder="Mục tiêu đào tạo, định hướng chuyên môn và đối tượng của chương trình..."
                          />
                        </FormField>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-4 rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                    <SectionTitle>Bộ tiêu chí đánh giá đã có</SectionTitle>
                    <p className="text-[13px] leading-[18px] text-[#434651]">
                      Chọn các phiên bản đã công bố để gắn vào chương trình. Phiên bản được
                      gắn sẽ không thay đổi khi bạn tiếp tục tạo bản nháp mới cho bộ tiêu chí.
                    </p>
                    {options.scoringRuleSetVersions.length ? (
                      <fieldset className="space-y-3">
                        <legend className="sr-only">Chọn bộ tiêu chí đánh giá đã có</legend>
                        {options.scoringRuleSetVersions.map((version) => {
                          const checked = form.scoringRuleSetVersionIds.includes(version.id);
                          return (
                            <label
                              key={version.id}
                              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                                checked
                                  ? "border-[#395ca5] bg-[#f4f7ff]"
                                  : "border-[#c4c6d2]/70 bg-white hover:bg-[#f7f9fc]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  updateField(
                                    "scoringRuleSetVersionIds",
                                    checked
                                      ? form.scoringRuleSetVersionIds.filter((id) => id !== version.id)
                                      : [...form.scoringRuleSetVersionIds, version.id],
                                  )
                                }
                                className="mt-1 size-4 accent-[#002b6b]"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-[#191c1e]">
                                    {version.name}
                                  </span>
                                  <span className="rounded-full bg-[#e4f4e8] px-2 py-0.5 text-[11px] font-semibold text-[#0b6b3e]">
                                    Đã công bố
                                  </span>
                                </span>
                                <span className="mt-1 block text-[13px] leading-[18px] text-[#434651]">
                                  {version.description || "Không có mô tả."}
                                </span>
                                <span className="mt-1 block text-[12px] text-[#747782]">
                                  Phiên bản {version.versionNumber} · {version.criterionCount} tiêu chí
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </fieldset>
                    ) : (
                      <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-4 text-sm text-[#434651]">
                        Chưa có bộ tiêu chí đã công bố trong phạm vi của bạn. Hãy công bố phiên
                        bản ở trang Tiêu chí đánh giá trước khi gắn vào chương trình.
                      </div>
                    )}
                  </section>

                  <section className="space-y-4 rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                    <SectionTitle>Phiên bản bộ tiêu chí áp dụng</SectionTitle>
                    <p className="text-[13px] leading-[18px] text-[#434651]">
                      Chỉ lưu liên kết tới phiên bản tiêu chí. Thay đổi tiêu chí về sau
                      không làm thay đổi phiên bản đã gắn với chương trình này.
                    </p>
                    <fieldset className="space-y-3">
                      <legend className="sr-only">Chọn bộ tiêu chí</legend>
                      {options.criteriaProfiles.map((profile) => {
                        const checked = form.criteriaProfileIds.includes(profile.id);
                        return (
                          <div
                            key={profile.id}
                            className={`flex flex-col gap-3 rounded-lg border p-4 transition-colors sm:flex-row sm:items-start ${
                              checked
                                ? "border-[#395ca5] bg-[#f4f7ff]"
                                : "border-[#c4c6d2]/70 bg-white hover:bg-[#f7f9fc]"
                            }`}
                          >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  updateField(
                                    "criteriaProfileIds",
                                    checked
                                      ? form.criteriaProfileIds.filter(
                                          (id) => id !== profile.id,
                                        )
                                      : [...form.criteriaProfileIds, profile.id],
                                  )
                                }
                                className="mt-1 size-4 accent-[#002b6b]"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-[#191c1e]">
                                    {profile.title}
                                  </span>
                                  <span className="rounded-full bg-[#e0e3e6] px-2 py-0.5 text-[11px] font-semibold text-[#434651]">
                                    v{profile.versionCode}
                                  </span>
                                  {profile.validationStatus === "BLOCKED" ? (
                                    <span className="rounded-full bg-[#fff3e0] px-2 py-0.5 text-[11px] font-semibold text-[#735a00]">
                                      Cần xác nhận
                                    </span>
                                  ) : null}
                                </span>
                                <span className="mt-1 block text-[13px] leading-[18px] text-[#434651]">
                                  {profile.summary}
                                </span>
                                <span className="mt-1 block text-[12px] text-[#747782]">
                                  {profile.criterionCount} tiêu chí
                                  {profile.unresolvedQuestionCount
                                    ? ` · ${profile.unresolvedQuestionCount} câu hỏi nghiệp vụ còn mở`
                                    : ""}
                                </span>
                              </span>
                            </label>
                            <button
                              type="button"
                              onClick={() => setDetailCriteriaProfileId(profile.id)}
                              className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#c4c6d2] bg-white px-3 text-[12px] font-semibold text-[#002b6b] outline-none hover:bg-[#e9efff] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
                            >
                              <Eye aria-hidden="true" className="size-4" />
                              Xem chi tiết
                            </button>
                          </div>
                        );
                      })}
                    </fieldset>
                    {errors.criteriaProfileIds ? (
                      <p className="text-[12px] text-[#ba1a1a]">
                        {errors.criteriaProfileIds.message}
                      </p>
                    ) : null}
                  </section>

                  {isSystemAdministrator ? (
                    <section className="space-y-4 rounded-xl border border-[#e8c36a] bg-[#fff8e7] p-5">
                      <SectionTitle>Lý do can thiệp quản trị</SectionTitle>
                      <FormField label="Lý do" required error={errors.adminReason?.message}>
                        <textarea
                          value={form.adminReason}
                          onChange={(event) =>
                            updateField("adminReason", event.target.value)
                          }
                          className="min-h-24 w-full resize-y rounded-lg border border-[#c4c6d2] bg-white px-3 py-2 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                          placeholder="Nêu lý do quản trị viên hệ thống thực hiện thay cho quản trị khoa..."
                        />
                      </FormField>
                    </section>
                  ) : null}
                </div>

                <aside className="space-y-4 xl:sticky xl:top-24 xl:col-span-4">
                  <section className="rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                    <h2 className="font-[family-name:var(--font-hanken)] text-lg font-semibold">
                      Tóm tắt cấu hình
                    </h2>
                    <dl className="mt-4 divide-y divide-[#c4c6d2]/50">
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Trạng thái</dt>
                        <dd className="rounded-full bg-[#e0e3e6] px-2 py-1 text-[11px] font-semibold text-[#434651]">
                          Bản nháp
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Khoa / Viện quản lý</dt>
                        <dd className="text-right text-sm font-semibold max-w-48 truncate">
                          {form.facultyName || "Chưa chọn"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Ngành áp dụng</dt>
                        <dd className="text-right text-sm font-semibold">
                          {form.majorInput || "Chưa nhập"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Khóa áp dụng</dt>
                        <dd className="text-right text-sm font-semibold">
                          {form.cohortYear ? `K${form.cohortYear}` : "Chưa nhập"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Hồ sơ tiêu chí hệ thống</dt>
                        <dd className="text-sm font-bold">{selectedCriteria.length}</dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Bộ tiêu chí đánh giá</dt>
                        <dd className="text-sm font-bold">
                          {selectedScoringRuleSetVersions.length}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-3">
                        <dt className="text-sm text-[#434651]">Phiên bản chương trình</dt>
                        <dd className="text-sm font-bold">1.0</dd>
                      </div>
                    </dl>
                  </section>
                  <div className="flex gap-3 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4 text-[13px] leading-[18px] text-[#1c448c]">
                    <BookOpenCheck aria-hidden="true" className="size-5 shrink-0" />
                    <p>
                      Chỉ tiêu tuyển sinh và thời gian xét tuyển được cấu hình ở từng
                      đợt xét, không lưu cố định trong chương trình.
                    </p>
                  </div>
                </aside>
              </div>

              <footer className="mt-6 flex flex-col-reverse gap-3 rounded-xl border border-[#c4c6d2]/40 bg-white p-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/dashboard/programs")}
                  className="h-10 border-[#c4c6d2] px-5"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  className="h-10 bg-[#002b6b] px-5 text-white hover:bg-[#1a428a]"
                >
                  Kiểm tra và xác nhận
                </Button>
              </footer>
            </form>
          ) : null}
        </section>
      </div>

      {confirmationStep ? (
        <ConfirmationDialog
          createdProgram={createdProgram}
          form={form}
          isSubmitting={isSubmitting}
          majorLabel={form.majorInput}
          onBack={() => setConfirmationStep("review")}
          onClose={() => setConfirmationStep(null)}
          onConfirm={() =>
            confirmationStep === "review"
              ? setConfirmationStep("final")
              : void handleCreate()
          }
          onFinish={() => {
            router.push("/dashboard/programs");
            router.refresh();
          }}
          selectedCriteria={selectedCriteria}
          selectedScoringRuleSetVersions={selectedScoringRuleSetVersions}
          step={confirmationStep}
        />
      ) : null}

      {detailCriteriaProfileId ? (
        <CriteriaProfileDetailDialog
          criteriaProfileId={detailCriteriaProfileId}
          onClose={() => setDetailCriteriaProfileId(null)}
        />
      ) : null}

      {isScrollable ? (
        <div className="mt-8 flex justify-end border-t border-[#c4c6d2]/40 pt-6 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard/programs"
            className="group/link inline-flex items-center gap-2 rounded-lg border border-[#002b6b]/20 bg-white px-4 py-2 text-sm font-semibold text-[#002b6b] transition-all hover:bg-[#002b6b]/5 hover:border-[#002b6b]/40 hover:shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <ArrowLeft aria-hidden="true" className="size-4 transition-transform duration-200 group-hover/link:-translate-x-1" />
            Quay lại danh sách chương trình
          </Link>
        </div>
      ) : null}
    </main>
  );
}
