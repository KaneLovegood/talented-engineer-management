'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpenCheck,
  CalendarPlus,
  CheckCircle2,
  Eye,
  Layers,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  admissionCycleErrorMessage,
  createAdmissionCycle,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { CriteriaDetailModal } from '@/features/admission-cycles/components/criteria-detail-modal';
import {
  admissionCycleQueryKeys,
  cycleCreationOptionsQueryOptions,
  cycleRosterPreviewQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleType,
  type CreateAdmissionCycleInput,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification } from '@/lib/notification';
import { cn, toLocalDatetimeString } from '@/lib/utils';

function getScopeLabel(scope?: string | null): string {
  if (scope === 'SECTOR') {
    return 'Nội bộ ngành';
  }
  if (scope === 'DEPARTMENT') {
    return 'Khoa / Viện';
  }
  return 'Toàn trường';
}

function getDefaultAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${year + 1}`;
}

const ELIGIBLE_UNIVERSITY_YEAR_OPTIONS = [1, 2, 3, 4, 5, 6];

function clampEligibleYear(value: unknown): number {
  const parsed = typeof value === 'string' ? Number(value) : (value as number);
  if (Number.isInteger(parsed) && (parsed as number) >= 1 && (parsed as number) <= 6) {
    return parsed as number;
  }
  return 1;
}

function getSmartEligibleYear(program?: CycleCreationOption | null): number {
  return clampEligibleYear(program?.talentedEngineerYear ?? 1);
}

function buildAutoCycleName(
  program: CycleCreationOption,
  cycleType: AdmissionCycleType,
  academicYearValue: string,
  roundNumber: number,
  eligibleYear: number,
): string {
  const base = `${REVIEW_CYCLE_TYPE_LABELS[cycleType]} ${program.name} - Năm học ${academicYearValue} (Đợt ${roundNumber})`;
  if (isRosterCycleType(cycleType)) {
    return base;
  }
  return `${REVIEW_CYCLE_TYPE_LABELS[cycleType]} ${program.name} - Năm ${eligibleYear} - Năm học ${academicYearValue} (Đợt ${roundNumber})`;
}

export function AdmissionCycleCreateView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramProgramId = searchParams.get('programId') ?? '';
  const queryClient = useQueryClient();
  const { canCreate } = useRbac();
  const hasCreatePermission = canCreate('ADMISSION_CYCLE');

  const [type, setType] = useState<AdmissionCycleType>('ADMISSION');
  const [academicYear] = useState(getDefaultAcademicYear);

  const {
    data: options = [],
    isLoading: isLoadingOptions,
    isFetching: isFetchingOptions,
    refetch: refetchOptions,
  } = useQuery(cycleCreationOptionsQueryOptions({ academicYear, type }, hasCreatePermission));

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const isRefreshing = isFetchingOptions || isManualRefreshing;

  const [programId, setProgramId] = useState(paramProgramId);
  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quota, setQuota] = useState<string>('');
  const [eligibleUniversityYear, setEligibleUniversityYear] = useState<number>(1);
  const [isEligibleYearTouched, setIsEligibleYearTouched] = useState(false);
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);
  const [criteriaSearch, setCriteriaSearch] = useState('');
  const [inspectingVersion, setInspectingVersion] = useState<CycleCriteriaVersionOption | null>(
    null,
  );

  // Default dates: đợt diễn ra trong 14 ngày
  const [startDate, setStartDate] = useState(() => toLocalDatetimeString(new Date()));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedProgram = options.find((opt) => opt.id === programId);
  const availableVersions = selectedProgram?.scoringRuleSetVersions ?? [];
  const nextRoundNumber = selectedProgram?.nextRoundNumber ?? 1;
  const isRosterCycle = isRosterCycleType(type);
  const programQuota = selectedProgram?.targetStudentCount ?? null;
  const isQuotaBelowProgram =
    programQuota !== null &&
    quota !== '' &&
    !Number.isNaN(Number(quota)) &&
    Number(quota) < programQuota;

  const filteredVersions = useMemo(() => {
    if (!criteriaSearch.trim()) {
      return availableVersions;
    }
    const query = criteriaSearch.toLowerCase();
    return availableVersions.filter(
      (v) =>
        v.name.toLowerCase().includes(query) || `v${v.versionNumber}`.toLowerCase().includes(query),
    );
  }, [availableVersions, criteriaSearch]);

  const rosterQuery = useQuery(
    cycleRosterPreviewQueryOptions(
      programId,
      hasCreatePermission && isRosterCycle && Boolean(programId),
    ),
  );
  const rosterEntries = rosterQuery.data ?? [];

  useEffect(() => {
    if (paramProgramId && !programId) {
      setProgramId(paramProgramId);
    }
  }, [paramProgramId, programId]);

  useEffect(() => {
    if (
      scoringRuleSetVersionId &&
      !availableVersions.some((version) => version.id === scoringRuleSetVersionId)
    ) {
      setScoringRuleSetVersionId('');
    }
  }, [availableVersions, scoringRuleSetVersionId]);

  useEffect(() => {
    if (selectedProgram && !isEligibleYearTouched) {
      setEligibleUniversityYear(getSmartEligibleYear(selectedProgram));
    }
  }, [selectedProgram, isEligibleYearTouched]);

  useEffect(() => {
    if (selectedProgram && !name) {
      setName(
        buildAutoCycleName(
          selectedProgram,
          type,
          academicYear,
          nextRoundNumber,
          getSmartEligibleYear(selectedProgram),
        ),
      );
    }
  }, [selectedProgram, academicYear, name, nextRoundNumber, type]);

  useEffect(() => {
    if (selectedProgram && !quota) {
      const configuredQuota = selectedProgram.targetStudentCount ?? null;
      if (configuredQuota) {
        setQuota(String(configuredQuota));
      }
    }
  }, [selectedProgram, quota]);

  const createMutation = useMutation({
    mutationFn: createAdmissionCycle,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã tạo đợt xét duyệt thành công.');
      router.push(`/dashboard/admission-cycles/${created.id}`);
      router.refresh();
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  const handleRefreshOptions = async () => {
    setIsManualRefreshing(true);
    try {
      const [refetchResult] = await Promise.all([
        refetchOptions(),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);

      const updatedOptions = (refetchResult?.data as CycleCreationOption[] | undefined) ?? options;
      const currentProg = updatedOptions.find((opt) => opt.id === programId);
      const count = currentProg?.scoringRuleSetVersions?.length ?? 0;

      if (count > 0) {
        notification.success(`Đã làm mới: Tìm thấy ${count} bộ tiêu chí phù hợp.`);
      } else {
        notification.info('Đã làm mới dữ liệu. Chưa có bộ tiêu chí mới nào được công bố.');
      }
    } catch {
      notification.error('Không thể làm mới danh sách. Vui lòng thử lại.');
    } finally {
      setIsManualRefreshing(false);
    }
  };

  function handleTypeChange(nextType: AdmissionCycleType) {
    setType(nextType);
    setScoringRuleSetVersionId('');
    setName('');
    setCriteriaSearch('');
    setErrorMessage(null);
  }

  function handleProgramChange(nextProgramId: string) {
    setProgramId(nextProgramId);
    setScoringRuleSetVersionId('');
    setName('');
    setCriteriaSearch('');
    const prog = options.find((opt) => opt.id === nextProgramId);
    if (prog) {
      const configuredQuota = prog.targetStudentCount ?? null;
      if (configuredQuota) {
        setQuota(String(configuredQuota));
      }
      setIsEligibleYearTouched(false);
      setEligibleUniversityYear(getSmartEligibleYear(prog));
    }
  }

  function handleEligibleYearChange(nextYear: number) {
    setEligibleUniversityYear(clampEligibleYear(nextYear));
    setIsEligibleYearTouched(true);
    setName((prev) => {
      if (!prev || !selectedProgram) {
        return prev;
      }
      const yearPattern = / - Năm \d+(?= - Năm học )/;
      if (yearPattern.test(prev)) {
        return prev.replace(yearPattern, ` - Năm ${clampEligibleYear(nextYear)}`);
      }
      return prev;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!programId) {
      setErrorMessage('Vui lòng chọn chương trình học.');
      return;
    }
    if (!scoringRuleSetVersionId) {
      setErrorMessage('Vui lòng chọn bộ tiêu chí phù hợp với loại đợt xét duyệt.');
      return;
    }
    if (!name.trim()) {
      setErrorMessage('Vui lòng nhập tên đợt xét duyệt.');
      return;
    }

    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();

    if (isNaN(start) || isNaN(end)) {
      setErrorMessage('Vui lòng kiểm tra lại khung thời gian.');
      return;
    }
    if (start >= end) {
      setErrorMessage('Thời gian bắt đầu phải trước thời gian kết thúc.');
      return;
    }

    const payload: CreateAdmissionCycleInput = {
      academicYear: academicYear.trim(),
      allowPaperSubmission,
      applicationEndAt: new Date(endDate).toISOString(),
      applicationStartAt: new Date(startDate).toISOString(),
      description: description.trim() || undefined,
      minimumRequiredScore: undefined,
      name: name.trim(),
      programId,
      reviewEndAt: new Date(endDate).toISOString(),
      reviewStartAt: new Date(startDate).toISOString(),
      scoringRuleSetVersionId,
      type,
      ...(isRosterCycle
        ? {}
        : {
            eligibleUniversityYear: clampEligibleYear(eligibleUniversityYear),
            quota: quota ? Number(quota) : undefined,
          }),
    };

    createMutation.mutate(payload);
  }

  if (!hasCreatePermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl sm:size-10">
              <CalendarPlus className="size-4.5 sm:size-5" />
            </div>
            <div>
              <h1 className="text-accent text-lg font-bold tracking-tight sm:text-2xl">
                Tạo đợt xét duyệt
              </h1>
            </div>
          </div>
          <BackButton fallbackUrl="/dashboard/admission-cycles" />
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 2-Column Balanced Minimalist Form */}
        <form id="create-cycle-form" onSubmit={handleSubmit} className="mt-5">
          <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Column: Thông tin đợt (7 cols) */}
            <div className="flex h-full flex-col lg:col-span-7">
              {/* Card: Thông tin cơ bản */}
              <div
                className={`flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 ${
                  isRosterCycle && selectedProgram ? '' : 'h-full'
                }`}
              >
                <div>
                  <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                    Thông tin cơ bản
                  </h2>

                  <div className="mt-4 space-y-4 sm:space-y-4.5">
                    {/* Row 1: Chương trình & Loại đợt */}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between">
                          <label
                            className="block text-xs font-semibold text-slate-700"
                            htmlFor="cycle-program"
                          >
                            ÁP DỤNG CHO CHƯƠNG TRÌNH HỌC <span className="text-rose-600">*</span>
                          </label>
                          {isRefreshing && (
                            <span className="text-accent flex items-center gap-1 text-[11px] font-medium">
                              <RefreshCw className="size-3 animate-spin" /> Đang đồng bộ...
                            </span>
                          )}
                        </div>
                        <select
                          id="cycle-program"
                          value={programId}
                          onChange={(e) => handleProgramChange(e.target.value)}
                          disabled={isLoadingOptions || isRefreshing}
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none disabled:bg-slate-50 disabled:text-slate-400"
                        >
                          <option value="">-- Chọn chương trình trong phạm vi quản lý --</option>
                          {options.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name} ({opt.entryCohortCode})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          className="block text-xs font-semibold text-slate-700"
                          htmlFor="cycle-type"
                        >
                          LOẠI ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                        </label>
                        <select
                          id="cycle-type"
                          value={type}
                          onChange={(e) => handleTypeChange(e.target.value as AdmissionCycleType)}
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none"
                        >
                          {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map(
                            (value) => (
                              <option key={value} value={value}>
                                {REVIEW_CYCLE_TYPE_LABELS[value]}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                    </div>

                    {/* Row 2: Tên & Chỉ tiêu */}
                    <div
                      className={`grid gap-4 ${isRosterCycle ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}
                    >
                      <div className={isRosterCycle ? 'sm:col-span-1' : 'sm:col-span-2'}>
                        <label
                          className="block text-xs font-semibold text-slate-700"
                          htmlFor="cycle-name"
                        >
                          TÊN ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="cycle-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Tự sinh khi chọn chương trình"
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none"
                        />
                      </div>

                      {!isRosterCycle && (
                        <div>
                          <label
                            className="block text-xs font-semibold text-slate-700"
                            htmlFor="cycle-quota"
                          >
                            CHỈ TIÊU TUYỂN (SV)
                          </label>
                          <input
                            id="cycle-quota"
                            type="number"
                            min={1}
                            value={quota}
                            onChange={(e) => setQuota(e.target.value)}
                            placeholder="VD: 30"
                            className={`mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 outline-none ${
                              isQuotaBelowProgram
                                ? 'border-amber-400 focus:border-amber-500'
                                : 'focus:border-accent border-slate-200'
                            }`}
                          />
                          {isQuotaBelowProgram ? (
                            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-600">
                              <AlertCircle className="size-3.5 shrink-0" />
                              <span>
                                Chỉ tiêu thấp hơn chỉ tiêu chương trình ({programQuota} SV)
                              </span>
                            </p>
                          ) : (
                            <p className="mt-1 text-[11px] text-slate-500">
                              Tự sinh theo chỉ tiêu của chương trình
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Đối tượng năm đại học (chỉ đợt tuyển đầu vào) */}
                    {!isRosterCycle && (
                      <div>
                        <label
                          className="block text-xs font-semibold text-slate-700"
                          htmlFor="cycle-eligible-year"
                        >
                          NĂM ĐẠI HỌC ĐƯỢC XÉT TUYỂN <span className="text-rose-600">*</span>
                        </label>
                        <select
                          id="cycle-eligible-year"
                          value={String(eligibleUniversityYear)}
                          onChange={(e) => handleEligibleYearChange(Number(e.target.value))}
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none"
                        >
                          {ELIGIBLE_UNIVERSITY_YEAR_OPTIONS.map((yearOption) => (
                            <option key={yearOption} value={String(yearOption)}>
                              Năm {yearOption}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {selectedProgram?.talentedEngineerYear
                            ? `Tự động gợi ý Năm ${getSmartEligibleYear(selectedProgram)} theo Năm KSTN hiện tại của chương trình (Năm ${selectedProgram.talentedEngineerYear}). Bạn có thể đổi lại Năm 1, Năm 2, Năm 3 tùy đợt.`
                            : 'Chọn Năm 1, Năm 2, Năm 3 (hoặc năm cao hơn) phù hợp với đối tượng của đợt này.'}
                        </p>
                      </div>
                    )}

                    {/* Mô tả / ghi chú */}
                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700"
                        htmlFor="cycle-note"
                      >
                        MÔ TẢ / GHI CHÚ
                      </label>
                      <textarea
                        id="cycle-note"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
                        className="focus:border-accent mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none"
                      />
                    </div>

                    {/* Paper submission */}
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
                      <input
                        type="checkbox"
                        id="allowPaperSubmission"
                        checked={allowPaperSubmission}
                        onChange={(e) => setAllowPaperSubmission(e.target.checked)}
                        className="text-accent focus:ring-accent size-4 rounded border-slate-300"
                      />
                      <label
                        htmlFor="allowPaperSubmission"
                        className="cursor-pointer text-xs leading-relaxed text-slate-700 sm:text-sm"
                      >
                        <span className="font-bold text-slate-900">
                          Cho phép nộp hồ sơ giấy tại Khoa:
                        </span>{' '}
                        Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa để cán bộ tiếp
                        nhận.
                      </label>
                    </div>

                    {/* Roster Preview (chỉ khi là đợt Roster) */}
                    {isRosterCycle && selectedProgram && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs sm:text-sm">
                        <div className="text-accent flex items-center gap-2 font-bold">
                          <Users className="size-4" />
                          Danh sách sinh viên được xét duyệt
                          {!rosterQuery.isPending && ` (${rosterEntries.length})`}
                        </div>
                        {rosterQuery.isPending ? (
                          <p className="mt-1.5 text-slate-600">Đang tải danh sách sinh viên...</p>
                        ) : rosterQuery.isError ? (
                          <p className="mt-1.5 text-rose-700">
                            Không tải được danh sách sinh viên.
                          </p>
                        ) : rosterEntries.length === 0 ? (
                          <p className="mt-1.5 text-amber-800">
                            Chương trình chưa có sinh viên đang học.
                          </p>
                        ) : (
                          <ul className="mt-2.5 max-h-32 space-y-1.5 overflow-y-auto pr-1">
                            {rosterEntries.map((entry) => (
                              <li
                                key={entry.enrollmentId}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700"
                              >
                                <span className="truncate font-medium">
                                  {entry.studentName ?? entry.studentId}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] text-slate-500">
                                  {entry.studentCode ?? '—'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Bộ tiêu chí & Khung thời gian (5 cols) */}
            <div className="flex h-full flex-col gap-5 lg:col-span-5">
              {/* Card 1: Bộ tiêu chí áp dụng */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                <div>
                  <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                    Bộ tiêu chí áp dụng <span className="text-rose-600">*</span>
                  </h2>
                </div>

                {/* Criteria Content */}
                <div className="mt-3">
                  {isRefreshing ? (
                    <div className="border-accent/30 bg-accent-soft/70 rounded-xl border border-dashed p-4 text-center">
                      <RefreshCw className="text-accent mx-auto size-5 animate-spin" />
                      <p className="text-accent mt-2 text-xs font-bold">
                        Đang đồng bộ dữ liệu bộ tiêu chí...
                      </p>
                    </div>
                  ) : !selectedProgram ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-6 text-center">
                      <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-500">
                        <Layers className="size-4.5" />
                      </span>
                      <p className="mt-2 text-xs font-semibold text-slate-800 sm:text-sm">
                        Chưa chọn chương trình học
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                        Vui lòng chọn chương trình ở cột bên trái để tải các bộ tiêu chí phù hợp.
                      </p>
                    </div>
                  ) : availableVersions.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center">
                      <span className="bg-accent-soft text-accent grid size-9 place-items-center rounded-full">
                        <BookOpenCheck className="size-4.5" />
                      </span>
                      <h3 className="mt-2 text-xs font-semibold text-slate-900 sm:text-sm">
                        Chưa có bộ tiêu chí {REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đã công
                        bố
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Yêu cầu bộ tiêu chí thuộc loại &quot;{REVIEW_CYCLE_TYPE_LABELS[type]}&quot;,
                        khóa {selectedProgram.entryCohortCode} và cùng phạm vi của chương trình.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleRefreshOptions}
                          disabled={isRefreshing}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                        >
                          <RefreshCw
                            className={`size-3.5 ${isRefreshing ? 'text-accent animate-spin' : ''}`}
                          />
                          Làm mới
                        </button>
                        <Link
                          href={`/dashboard/scoring?${new URLSearchParams({
                            action: 'create',
                            templateKind: type,
                            cohort: selectedProgram.entryCohortCode?.replace(/^K/i, '') ?? '',
                            name: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type]} - ${selectedProgram.name}`,
                            description: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} áp dụng cho ${selectedProgram.name}.`,
                          }).toString()}`}
                          className="bg-accent hover:bg-accent-strong inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-2xs"
                        >
                          <Plus className="size-3.5" />
                          <span>Tạo mới</span>
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {!scoringRuleSetVersionId && availableVersions.length > 0 && (
                        <p className="rounded-lg border border-amber-200/80 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700">
                          Vui lòng chọn 1 bộ tiêu chí áp dụng từ danh sách bên dưới.
                        </p>
                      )}

                      {availableVersions.length > 2 && (
                        <div className="relative">
                          <Search className="absolute top-2.5 left-2.5 size-4 text-slate-400" />
                          <input
                            type="text"
                            value={criteriaSearch}
                            onChange={(e) => setCriteriaSearch(e.target.value)}
                            placeholder="Tìm kiếm bộ tiêu chí..."
                            className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none sm:text-sm"
                          />
                        </div>
                      )}

                      <div className="max-h-[220px] space-y-2 overflow-y-auto pr-0.5">
                        {filteredVersions.map((version) => {
                          const isSelected = scoringRuleSetVersionId === version.id;
                          return (
                            <div
                              key={version.id}
                              onClick={() => setScoringRuleSetVersionId(version.id)}
                              className={cn(
                                'group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all select-none',
                                isSelected
                                  ? 'border-accent bg-surface'
                                  : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    {isSelected ? (
                                      <CheckCircle2 className="text-accent size-4 shrink-0" />
                                    ) : (
                                      <div className="border-line-strong group-hover:border-accent size-4 shrink-0 rounded-full border transition-colors" />
                                    )}
                                    <p className="text-fg truncate text-xs font-semibold sm:text-sm">
                                      {version.name}
                                    </p>
                                  </div>
                                  <p className="text-fg-muted mt-1 text-[11px] sm:text-xs">
                                    Phiên bản v{version.versionNumber} · {version.criterionCount}{' '}
                                    tiêu chí
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
                                    isSelected
                                      ? 'bg-accent text-accent-on shadow-2xs'
                                      : 'border-line bg-surface-2 text-fg-muted border',
                                  )}
                                >
                                  {isSelected ? 'Đang chọn' : 'Chưa chọn'}
                                </span>
                              </div>

                              <div className="border-line mt-2.5 flex items-center justify-between border-t pt-2">
                                <span className="text-fg-subtle text-[11px] font-medium">
                                  {getScopeLabel(version.publicationScope)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInspectingVersion(version);
                                  }}
                                  className="text-fg-muted hover:text-accent hover:bg-surface-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors"
                                  title="Xem chi tiết các tiêu chí"
                                >
                                  <Eye className="size-3.5" />
                                  <span>Xem chi tiết</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {filteredVersions.length === 0 && (
                        <p className="py-2.5 text-center text-xs text-slate-500">
                          Không tìm thấy bộ tiêu chí nào khớp.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Khung thời gian tổ chức đợt */}
              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                <div>
                  <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                    Khung thời gian tổ chức đợt
                  </h2>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700 uppercase"
                        htmlFor="cycle-start"
                      >
                        BẮT ĐẦU <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="cycle-start"
                        type="datetime-local"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm"
                      />
                    </div>

                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700 uppercase"
                        htmlFor="cycle-end"
                      >
                        KẾT THÚC <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="cycle-end"
                        type="datetime-local"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Bar (đồng bộ tạo chương trình) */}
          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/admission-cycles" />}
              disabled={createMutation.isPending}
              className="h-10 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !programId || !scoringRuleSetVersionId}
              className="bg-accent hover:bg-accent-strong h-10 px-6 text-sm font-semibold text-white shadow-2xs transition-all"
            >
              {createMutation.isPending && <LoaderCircle className="mr-2 size-4 animate-spin" />}
              Tạo đợt xét duyệt
            </Button>
          </div>
        </form>

        {/* Modal xem chi tiết bộ tiêu chí */}
        <CriteriaDetailModal
          version={inspectingVersion}
          isOpen={Boolean(inspectingVersion)}
          isSelected={scoringRuleSetVersionId === inspectingVersion?.id}
          onClose={() => setInspectingVersion(null)}
          onSelect={(selectedId) => setScoringRuleSetVersionId(selectedId)}
        />
      </div>
    </main>
  );
}
