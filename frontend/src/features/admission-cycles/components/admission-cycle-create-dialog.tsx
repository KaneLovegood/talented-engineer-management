'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpenCheck,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Info,
  Layers,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  admissionCycleErrorMessage,
  createAdmissionCycle,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  cycleCreationOptionsQueryOptions,
  cycleRosterPreviewQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleType,
  type CreateAdmissionCycleInput,
  type CycleCreationOption,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface AdmissionCycleCreateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (cycleId: string) => void;
}

const CYCLE_TYPE_HINTS: Record<AdmissionCycleType, string> = {
  ADMISSION: 'Sinh viên tự đăng ký hồ sơ. Sinh viên đạt sẽ được ghi nhận và xếp lớp.',
  COMPLETION:
    'Toàn bộ sinh viên đang học của chương trình được đưa vào danh sách. Sinh viên đạt chuyển sang trạng thái hoàn thành.',
  PROMOTION:
    'Toàn bộ sinh viên đang học của chương trình được đưa vào danh sách. Sinh viên đạt tiếp tục học, không đổi lớp hay khóa.',
};

function getDefaultAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${year + 1}`;
}

function toLocalDatetimeString(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const yyyy = date.getFullYear();
  const MM = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${yyyy}-${MM}-${dd}T${hh}:${mm}`;
}

export function AdmissionCycleCreateDialog({
  isOpen,
  onClose,
  onCreated,
}: AdmissionCycleCreateDialogProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<AdmissionCycleType>('ADMISSION');
  const [academicYear] = useState(getDefaultAcademicYear);
  const {
    data: options = [],
    isLoading: isLoadingOptions,
    isFetching: isFetchingOptions,
    refetch: refetchOptions,
  } = useQuery(cycleCreationOptionsQueryOptions({ academicYear, type }, isOpen));

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const isRefreshing = isFetchingOptions || isManualRefreshing;

  const [programId, setProgramId] = useState('');
  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');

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
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quota, setQuota] = useState<string>('');
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);
  const [criteriaSearch, setCriteriaSearch] = useState('');

  // Default dates: start now, end in 14 days, review 14 to 28 days
  const [applicationStartAt, setApplicationStartAt] = useState(() =>
    toLocalDatetimeString(new Date()),
  );
  const [applicationEndAt, setApplicationEndAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });
  const [reviewStartAt, setReviewStartAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });
  const [reviewEndAt, setReviewEndAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 28);
    return toLocalDatetimeString(d);
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedProgram = options.find((opt) => opt.id === programId);
  const availableVersions = selectedProgram?.scoringRuleSetVersions ?? [];
  const nextRoundNumber = selectedProgram?.nextRoundNumber ?? 1;
  const isSupplementaryRound = nextRoundNumber > 1;
  const isRosterCycle = isRosterCycleType(type);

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
    cycleRosterPreviewQueryOptions(programId, isOpen && isRosterCycle && Boolean(programId)),
  );
  const rosterEntries = rosterQuery.data ?? [];

  // Keep the criteria choice valid: the option list changes with program and type.
  useEffect(() => {
    if (!availableVersions.some((version) => version.id === scoringRuleSetVersionId)) {
      setScoringRuleSetVersionId(availableVersions[0]?.id ?? '');
    }
  }, [availableVersions, scoringRuleSetVersionId]);

  useEffect(() => {
    if (selectedProgram && !name) {
      setName(
        `${REVIEW_CYCLE_TYPE_LABELS[type]} ${selectedProgram.name} - Năm học ${academicYear} (Đợt ${nextRoundNumber})`,
      );
    }
  }, [selectedProgram, academicYear, name, nextRoundNumber, type]);

  // Auto fill quota from program configuration if quota is not set yet
  useEffect(() => {
    if (selectedProgram && !quota) {
      const configuredQuota =
        selectedProgram.targetStudentCount ?? selectedProgram.studentsPerClass ?? null;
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
      onClose();
      onCreated?.(created.id);
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  if (!isOpen) {
    return null;
  }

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
      const configuredQuota = prog.targetStudentCount ?? prog.studentsPerClass ?? null;
      if (configuredQuota) {
        setQuota(String(configuredQuota));
      }
    }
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

    const appStart = new Date(applicationStartAt).getTime();
    const appEnd = new Date(applicationEndAt).getTime();
    const revStart = new Date(reviewStartAt).getTime();
    const revEnd = new Date(reviewEndAt).getTime();

    if (isNaN(appStart) || isNaN(appEnd) || isNaN(revStart) || isNaN(revEnd)) {
      setErrorMessage('Vui lòng kiểm tra lại khung thời gian.');
      return;
    }
    if (appStart >= appEnd) {
      setErrorMessage('Thời gian bắt đầu nhận hồ sơ phải trước thời gian kết thúc.');
      return;
    }
    if (appEnd > revStart) {
      setErrorMessage(
        'Thời gian kết thúc nhận hồ sơ phải trước hoặc bằng thời gian bắt đầu xét duyệt.',
      );
      return;
    }
    if (revStart > revEnd) {
      setErrorMessage(
        'Thời gian bắt đầu xét duyệt phải trước hoặc bằng thời gian kết thúc xét duyệt.',
      );
      return;
    }

    const payload: CreateAdmissionCycleInput = {
      academicYear: academicYear.trim(),
      allowPaperSubmission,
      applicationEndAt: new Date(applicationEndAt).toISOString(),
      applicationStartAt: new Date(applicationStartAt).toISOString(),
      description: description.trim() || undefined,
      minimumRequiredScore: undefined,
      name: name.trim(),
      programId,
      reviewEndAt: new Date(reviewEndAt).toISOString(),
      reviewStartAt: new Date(reviewStartAt).toISOString(),
      scoringRuleSetVersionId,
      type,
      ...(isRosterCycle
        ? {}
        : {
            eligibleUniversityYear: 1,
            quota: quota ? Number(quota) : undefined,
          }),
    };

    createMutation.mutate(payload);
  }

  function renderCriteriaContent() {
    if (isRefreshing) {
      return (
        <div className="animate-in fade-in relative overflow-hidden rounded-2xl border border-dashed border-[#002b6b]/30 bg-[#f4f7ff]/70 p-6 text-center duration-300">
          <div className="flex flex-col items-center justify-center">
            <div className="relative">
              <div className="grid size-12 place-items-center rounded-2xl bg-[#d9e2ff] text-[#002b6b] shadow-xs">
                <RefreshCw className="size-6 animate-spin text-[#002b6b]" />
              </div>
            </div>
            <p className="mt-3 text-xs font-bold text-[#002b6b]">
              Đang đồng bộ dữ liệu bộ tiêu chí...
            </p>
            <p className="mt-0.5 text-[11px] text-[#434651]">
              Hệ thống đang kiểm tra danh sách bộ tiêu chí đã công bố cho chương trình
            </p>
          </div>
          <div className="mt-4 grid gap-2.5 opacity-60 sm:grid-cols-2">
            <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-3.5 text-left">
              <div className="h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
            </div>
            <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-3.5 text-left">
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/3 rounded bg-slate-200" />
            </div>
          </div>
        </div>
      );
    }

    if (!selectedProgram) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-8 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-[#f2f4f7] text-[#747782]">
            <Layers className="size-5" />
          </span>
          <p className="mt-2 text-xs font-semibold text-[#191c1e]">Chưa chọn chương trình học</p>
          <p className="mt-0.5 text-[11px] text-[#747782]">
            Vui lòng chọn chương trình học ở trên để hệ thống tải danh sách bộ tiêu chí phù hợp.
          </p>
        </div>
      );
    }

    if (availableVersions.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center shadow-2xs sm:p-8">
          <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
            <BookOpenCheck className="size-6" />
          </span>
          <h4 className="mt-3 text-sm font-semibold text-[#191c1e]">
            Chưa có bộ tiêu chí {REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đã công bố
          </h4>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#434651]">
            Bộ tiêu chí phải được công bố, đúng loại &quot;
            <span className="font-semibold text-[#191c1e]">{REVIEW_CYCLE_TYPE_LABELS[type]}</span>
            &quot; và thuộc khóa{' '}
            <span className="font-semibold text-[#191c1e]">
              {selectedProgram.entryCohortCode}
            </span>{' '}
            cùng phạm vi áp dụng của chương trình.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleRefreshOptions}
              disabled={isRefreshing}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#c4c6d2] bg-white px-3.5 text-xs font-semibold text-[#191c1e] shadow-xs hover:bg-[#f7f9fc] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`size-3.5 ${isRefreshing ? 'animate-spin text-[#002b6b]' : ''}`}
              />
              <span>{isRefreshing ? 'Đang tải lại...' : 'Tải lại dữ liệu'}</span>
            </button>
            <a
              href={`/dashboard/scoring?action=create&templateKind=${type}&cohort=${selectedProgram.entryCohortCode?.replace(/^K/i, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1a428a]"
            >
              <Plus className="size-4" />
              <span>Tạo bộ tiêu chí mới</span>
              <ExternalLink className="size-3.5 opacity-80" />
            </a>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {availableVersions.length > 2 && (
          <div className="relative">
            <Search className="absolute top-2.5 left-3 size-4 text-slate-400" />
            <input
              type="text"
              value={criteriaSearch}
              onChange={(e) => setCriteriaSearch(e.target.value)}
              placeholder="Tìm kiếm bộ tiêu chí theo tên hoặc phiên bản..."
              className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white pr-3 pl-9 text-xs focus:border-[#002b6b] focus:outline-none"
            />
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {filteredVersions.map((version) => {
            const isSelected = scoringRuleSetVersionId === version.id;
            return (
              <div
                key={version.id}
                onClick={() => setScoringRuleSetVersionId(version.id)}
                className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all ${
                  isSelected
                    ? 'border-[#002b6b] bg-[#f4f7ff] shadow-xs ring-1 ring-[#002b6b]'
                    : 'border-[#e0e3e6] bg-white hover:border-[#002b6b]/40 hover:bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {isSelected ? (
                        <CheckCircle2 className="size-4 text-[#002b6b]" />
                      ) : (
                        <div className="size-4 rounded-full border border-slate-300" />
                      )}
                      <p className="truncate text-xs font-bold text-[#191c1e]">{version.name}</p>
                    </div>
                    <p className="mt-1 text-[11px] text-[#747782]">
                      Phiên bản v{version.versionNumber} · {version.criterionCount} tiêu chí
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSelected ? 'bg-[#002b6b] text-white' : 'bg-[#e4f4e8] text-[#0b6b3e]'
                    }`}
                  >
                    {isSelected ? 'Đang chọn' : 'Đã công bố'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {filteredVersions.length === 0 && (
          <p className="py-4 text-center text-xs text-[#747782]">
            Không tìm thấy bộ tiêu chí nào khớp với từ khóa tìm kiếm.
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-cycle-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e0e3e6] bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#e9efff] text-[#002b6b]">
              <CalendarPlus className="size-5" />
            </span>
            <div>
              <h2 id="create-cycle-title" className="text-lg font-bold text-[#191c1e]">
                Tạo đợt xét duyệt
              </h2>
              <p className="text-xs text-[#434651]">
                Điền thông tin đợt, cấu hình thời gian và chọn bộ tiêu chí xét duyệt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto p-6">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Section 1: Basic Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              Thông tin cơ bản
            </h3>

            {/* Row 1: Name and Cycle Type */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-name">
                  TÊN ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Tuyển đầu vào demo1 - Năm học 2026-2027 (Đợt 1)"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-type">
                  LOẠI ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <select
                  id="cycle-type"
                  value={type}
                  onChange={(e) => handleTypeChange(e.target.value as AdmissionCycleType)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
                >
                  {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                    <option key={value} value={value}>
                      {REVIEW_CYCLE_TYPE_LABELS[value]}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#747782]">{CYCLE_TYPE_HINTS[type]}</p>
              </div>
            </div>

            {/* Row 2: Program and Quota */}
            <div className={`grid gap-4 ${isRosterCycle ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
              <div className={isRosterCycle ? 'sm:col-span-1' : 'sm:col-span-2'}>
                <div className="flex items-center justify-between">
                  <label
                    className="block text-xs font-semibold text-[#434651]"
                    htmlFor="cycle-program"
                  >
                    ÁP DỤNG CHO CHƯƠNG TRÌNH HỌC <span className="text-rose-600">*</span>
                  </label>
                  {isRefreshing && (
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#002b6b]">
                      <RefreshCw className="size-3 animate-spin" /> Đang đồng bộ...
                    </span>
                  )}
                </div>
                <select
                  id="cycle-program"
                  value={programId}
                  onChange={(e) => handleProgramChange(e.target.value)}
                  disabled={isLoadingOptions || isRefreshing}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">-- Chọn chương trình trong phạm vi quản lý --</option>
                  {options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} ({opt.entryCohortCode})
                    </option>
                  ))}
                </select>
              </div>

              {!isRosterCycle && (
                <div>
                  <label
                    className="block text-xs font-semibold text-[#434651]"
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
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#747782]">
                    {selectedProgram?.targetStudentCount
                      ? `Tự động điền theo cấu hình (${selectedProgram.targetStudentCount} SV)`
                      : 'Bỏ trống nếu không giới hạn'}
                  </p>
                </div>
              )}
            </div>

            {/* Round info notice */}
            {selectedProgram && (
              <div
                className={`flex items-start gap-2.5 rounded-xl p-3 text-xs leading-relaxed ${
                  isSupplementaryRound
                    ? 'border border-amber-200 bg-amber-50 text-amber-900'
                    : 'border border-blue-200 bg-blue-50 text-blue-900'
                }`}
              >
                <Info className="mt-0.5 size-4 shrink-0" />
                <div>
                  <span className="font-bold">Đợt số {nextRoundNumber}: </span>
                  {isSupplementaryRound
                    ? `Đây là đợt ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} bổ sung (Đợt ${nextRoundNumber}) cho chương trình ${selectedProgram.name} trong năm học ${academicYear}.`
                    : `Đợt ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đầu tiên (Đợt 1) cho chương trình ${selectedProgram.name} trong năm học ${academicYear}.`}
                </div>
              </div>
            )}

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-note">
                MÔ TẢ / GHI CHÚ
              </label>
              <textarea
                id="cycle-note"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
                className="mt-1.5 w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm focus:border-[#002b6b] focus:outline-none"
              />
            </div>

            {/* Paper submission */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <input
                type="checkbox"
                id="allowPaperSubmission"
                checked={allowPaperSubmission}
                onChange={(e) => setAllowPaperSubmission(e.target.checked)}
                className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
              />
              <label
                htmlFor="allowPaperSubmission"
                className="cursor-pointer text-xs leading-relaxed text-slate-700"
              >
                <span className="font-bold text-slate-900">Cho phép nộp hồ sơ giấy tại Khoa:</span>{' '}
                Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa để cán bộ tiếp nhận.
              </label>
            </div>
          </div>

          {/* Section 2: Timeline */}
          <div className="space-y-3 rounded-xl border border-[#e0e3e6] bg-slate-50/50 p-4">
            <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              Khung thời gian tổ chức đợt
            </h3>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-app-start"
                >
                  BẮT ĐẦU NHẬN HỒ SƠ <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-app-start"
                  type="datetime-local"
                  value={applicationStartAt}
                  onChange={(e) => setApplicationStartAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-app-end"
                >
                  KẾT THÚC NHẬN HỒ SƠ <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-app-end"
                  type="datetime-local"
                  value={applicationEndAt}
                  onChange={(e) => setApplicationEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-review-start"
                >
                  BẮT ĐẦU XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-review-start"
                  type="datetime-local"
                  value={reviewStartAt}
                  onChange={(e) => setReviewStartAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-review-end"
                >
                  KẾT THÚC XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-review-end"
                  type="datetime-local"
                  value={reviewEndAt}
                  onChange={(e) => setReviewEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Mandatory roster preview (for Roster cycles) */}
          {isRosterCycle && selectedProgram && (
            <div className="rounded-xl border border-[#d2e1ff] bg-[#f4f7ff] p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#002b6b]">
                <Users className="size-4" />
                Danh sách sinh viên được xét duyệt
                {!rosterQuery.isPending && ` (${rosterEntries.length})`}
              </div>
              {rosterQuery.isPending ? (
                <p className="mt-2 text-xs text-[#434651]">Đang tải danh sách sinh viên...</p>
              ) : rosterQuery.isError ? (
                <p className="mt-2 text-xs text-rose-700">
                  Không tải được danh sách sinh viên. Vui lòng thử lại.
                </p>
              ) : rosterEntries.length === 0 ? (
                <p className="mt-2 text-xs text-amber-800">
                  Chương trình chưa có sinh viên đang học. Không thể mở đợt xét duyệt bắt buộc.
                </p>
              ) : (
                <>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-[#434651]">
                    {rosterEntries.map((entry) => (
                      <li
                        key={entry.enrollmentId}
                        className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5"
                      >
                        <span className="truncate">{entry.studentName ?? entry.studentId}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#747782]">
                          {entry.studentCode ?? '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-[#434651]">
                    Toàn bộ sinh viên đang học của chương trình đều nằm trong danh sách và không thể
                    chọn hoặc bỏ từng người. Danh sách được cố định tại thời điểm mở đợt lần đầu.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Section 4: Scoring Criteria at bottom */}
          <div className="space-y-3 rounded-xl border border-[#e0e3e6] bg-slate-50/50 p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                  Bộ tiêu chí áp dụng (Đã công bố) <span className="text-rose-600">*</span>
                </h3>
                <p className="mt-0.5 text-[11px] text-[#747782]">
                  Chọn bộ tiêu chí đánh giá phù hợp với chương trình và loại đợt xét duyệt
                </p>
              </div>
              {selectedProgram && (
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#e9efff] px-2.5 py-1 text-[11px] font-semibold text-[#002b6b]">
                    Khóa {selectedProgram.entryCohortCode} · {REVIEW_CYCLE_TYPE_LABELS[type]}
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshOptions}
                    disabled={isRefreshing}
                    title="Tải lại danh sách bộ tiêu chí"
                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 shadow-2xs hover:bg-slate-100 hover:text-[#002b6b] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`size-3.5 ${isRefreshing ? 'animate-spin text-[#002b6b]' : ''}`}
                    />
                    <span className="hidden sm:inline">
                      {isRefreshing ? 'Đang tải...' : 'Làm mới'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {renderCriteriaContent()}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={createMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !programId || !scoringRuleSetVersionId}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {createMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" /> Đang tạo...
                </>
              ) : (
                'Tạo đợt xét duyệt (Bản nháp)'
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
