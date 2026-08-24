'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Edit3,
  GraduationCap,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  Shield,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SelectionCard } from '@/components/ui/selection-card';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { FormSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createProgram } from '@/features/programs/api/programs.api';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type {
  MajorOption,
  ScoringRuleSetVersionOption,
} from '@/features/programs/types/programs.types';
import { assignCoordinatorDelegation } from '@/features/users/api/users.api';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

function getEffectiveTemplateKind(
  version: ScoringRuleSetVersionOption,
): 'ADMISSION' | 'PROMOTION' | 'COMPLETION' {
  if (version.templateKind) return version.templateKind;
  const nameLower = version.name.toLowerCase();
  if (
    nameLower.includes('học tiếp') ||
    nameLower.includes('chuyển tiếp') ||
    nameLower.includes('promotion')
  ) {
    return 'PROMOTION';
  }
  if (
    nameLower.includes('hoàn thành') ||
    nameLower.includes('tốt nghiệp') ||
    nameLower.includes('completion')
  ) {
    return 'COMPLETION';
  }
  return 'ADMISSION';
}

interface CoordinatorModalProps {
  coordinators: CoordinatorDelegation[];
  isOpen: boolean;
  majorName: string;
  onClose: () => void;
  onSave: (ids: string[]) => void;
  selectedIds: string[];
}

function CoordinatorModal({
  isOpen,
  onClose,
  onSave,
  selectedIds,
  coordinators,
  majorName,
}: CoordinatorModalProps) {
  const [tempSelected, setTempSelected] = useState<string[]>(selectedIds);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTempSelected(selectedIds);
      setSearchTerm('');
    }
  }, [isOpen, selectedIds]);

  if (!isOpen) return null;

  const filteredCoordinators = coordinators.filter((c) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      c.name.toLowerCase().includes(term) ||
      (c.institutionalCode && c.institutionalCode.toLowerCase().includes(term)) ||
      (c.email && c.email.toLowerCase().includes(term))
    );
  });

  const toggleSelect = (id: string) => {
    setTempSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    const allFilteredIds = filteredCoordinators.map((c) => c.id);
    const isAllSelected = allFilteredIds.every((id) => tempSelected.includes(id));
    if (isAllSelected) {
      setTempSelected((prev) => prev.filter((id) => !allFilteredIds.includes(id)));
    } else {
      setTempSelected((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e0e3e6] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <Users className="size-4.5 sm:size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#191c1e] truncate">
                Chọn người phụ trách chương trình
              </h3>
              <p className="text-xs text-[#747782] truncate">
                Các cán bộ / giảng viên thuộc ngành {majorName || 'đã chọn'}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#747782] hover:bg-[#f1f3f9] hover:text-[#191c1e]"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Search & Actions Bar */}
        <div className="border-b border-[#e0e3e6] bg-[#f7f9fc] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm theo tên, mã cán bộ, email..."
                className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white pr-3 pl-9 text-xs placeholder:text-[#747782] focus:border-[#002b6b] focus:outline-none"
              />
            </div>
            {filteredCoordinators.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleSelectAll}
                className="h-9 w-full sm:w-auto shrink-0 text-xs font-semibold"
              >
                {filteredCoordinators.every((c) => tempSelected.includes(c.id))
                  ? 'Bỏ chọn tất cả'
                  : 'Chọn tất cả'}
              </Button>
            ) : null}
          </div>
        </div>

        {/* Coordinators List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {filteredCoordinators.length > 0 ? (
            <div className="grid gap-2 sm:gap-2.5">
              {filteredCoordinators.map((coordinator) => {
                const isSelected = tempSelected.includes(coordinator.id);
                return (
                  <div
                    key={coordinator.id}
                    onClick={() => toggleSelect(coordinator.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 sm:p-3.5 transition-all ${
                      isSelected
                        ? 'border-[#002b6b] bg-[#f4f7ff] shadow-xs'
                        : 'border-[#e0e3e6] bg-white hover:border-[#c4c6d2] hover:bg-[#fbfcfe]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        aria-label={`Chọn ${coordinator.name}`}
                        className="size-4.5 shrink-0 rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-sm font-bold text-[#191c1e] truncate">
                            {coordinator.name}
                          </span>
                          {coordinator.institutionalCode ? (
                            <span className="shrink-0 rounded bg-[#e0e3e6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#434651]">
                              {coordinator.institutionalCode}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-[#747782] truncate">{coordinator.email}</p>
                      </div>
                    </div>

                    {coordinator.assignedPrograms?.length ? (
                      <div className="hidden shrink-0 text-right sm:block">
                        <span className="rounded-full bg-[#e8edff] px-2 py-0.5 text-[10px] font-medium text-[#002b6b]">
                          {coordinator.assignedPrograms.length} CT đang quản lý
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c4c6d2] p-6 sm:p-8 text-center">
              <Users className="mx-auto size-8 text-[#747782]" />
              <p className="mt-2 text-sm font-semibold text-[#191c1e]">
                Không tìm thấy cán bộ phụ trách nào
              </p>
              <p className="mt-0.5 text-xs text-[#747782]">
                {searchTerm
                  ? 'Thử tìm kiếm với từ khóa khác.'
                  : `Chưa có cán bộ phụ trách nào được gán cho ngành ${majorName || 'này'}.`}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[#e0e3e6] px-4 py-3.5 sm:px-6 sm:py-4">
          <p className="text-xs font-semibold text-[#434651] text-center sm:text-left">
            Đã chọn: <span className="font-bold text-[#002b6b]">{tempSelected.length}</span> người
            phụ trách
          </p>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button type="button" variant="outline" onClick={onClose} className="h-9 flex-1 sm:flex-none px-3 text-xs">
              Hủy
            </Button>
            <Button
              type="button"
              onClick={() => {
                onSave(tempSelected);
                onClose();
              }}
              className="h-9 flex-1 sm:flex-none bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a]"
            >
              Xác nhận ({tempSelected.length})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProgramCreateView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canCreate } = useRbac();
  const canCreateProgram = canCreate('PROGRAM');

  const optionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });
  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [facultyCode, setFacultyCode] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isCodeCustomized, setIsCodeCustomized] = useState(false);
  const [description, setDescription] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [entryCohortNumber, setEntryCohortNumber] = useState('18');
  const [versionIds, setVersionIds] = useState<string[]>([]);
  const [targetStudentsPerClass, setTargetStudentsPerClass] = useState('20');
  const [targetClasses, setTargetClasses] = useState('2');
  const [assignedCoordinatorIds, setAssignedCoordinatorIds] = useState<string[]>([]);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: boolean;
    code?: boolean;
    entryCohortNumber?: boolean;
    facultyCode?: boolean;
    majorCode?: boolean;
  }>({});

  const nameInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const cohortInputRef = useRef<HTMLInputElement>(null);
  const facultySelectRef = useRef<HTMLButtonElement>(null);
  const majorSelectRef = useRef<HTMLSelectElement>(null);

  const mutation = useMutation({
    mutationFn: createProgram,
    onSuccess: async (created) => {
      if (assignedCoordinatorIds.length > 0) {
        await Promise.allSettled(
          assignedCoordinatorIds.map(async (coordId) => {
            const coordinator = coordinatorsQuery.data?.find((c) => c.id === coordId);
            const currentProgramIds = coordinator?.programIds ?? [];
            await assignCoordinatorDelegation(coordId, {
              programIds: Array.from(new Set([...currentProgramIds, created.id])),
            });
          }),
        );
      }
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã tạo chương trình KSTN mới.');
      router.push('/dashboard/programs');
      router.refresh();
    },
  });

  const options = optionsQuery.data;
  const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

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
    if (!options?.faculties || options.faculties.length === 0) return '';

    if (isSystemAdministrator) {
      const fit = options.faculties.find(
        (f) => f.code === 'FIT' || f.name.toLowerCase().includes('công nghệ thông tin'),
      );
      return fit?.code ?? options.faculties[0].code;
    }

    const userFacCode = user.facultyCodes?.[0];
    const match = options.faculties.find(
      (f) =>
        (userFacCode && f.code === userFacCode) ||
        f.code === 'FIT' ||
        f.name.toLowerCase().includes('công nghệ thông tin'),
    );
    return match?.code ?? options.faculties[0]?.code ?? 'FIT';
  }, [facultyCode, options?.faculties, isSystemAdministrator, user.facultyCodes]);

  const selectedFaculty = useMemo(
    () => options?.faculties.find((f) => f.code === effectiveFacultyCode),
    [options?.faculties, effectiveFacultyCode],
  );

  const availableMajors = useMemo<MajorOption[]>(() => {
    if (!options?.majors) return [];
    if (!effectiveFacultyCode) return options.majors;
    return options.majors.filter(
      (major: MajorOption) => major.facultyCode === effectiveFacultyCode,
    );
  }, [options?.majors, effectiveFacultyCode]);

  const availableCoordinators = useMemo(() => {
    if (!coordinatorsQuery.data) return [];
    return coordinatorsQuery.data.filter((coord) => {
      if (majorCode && coord.majorCodes?.length) {
        return coord.majorCodes.includes(majorCode);
      }
      if (effectiveFacultyCode && coord.facultyCodes?.length) {
        return coord.facultyCodes.includes(effectiveFacultyCode);
      }
      return true;
    });
  }, [coordinatorsQuery.data, majorCode, effectiveFacultyCode]);

  const selectedCoordinators = useMemo(
    () => availableCoordinators.filter((c) => assignedCoordinatorIds.includes(c.id)),
    [availableCoordinators, assignedCoordinatorIds],
  );

  // Auto-generate code formatted as: KHOA_NGANH_K[entryCohortNumber] e.g. FIT_SE_K18
  useEffect(() => {
    if (!isCodeCustomized) {
      if (effectiveFacultyCode && majorCode && entryCohortNumber) {
        setCode(`${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`);
      } else {
        setCode('');
      }
    }
  }, [effectiveFacultyCode, majorCode, entryCohortNumber, isCodeCustomized]);

  const applicableVersions = useMemo(() => {
    if (!options?.scoringRuleSetVersions) return [];
    if (!effectiveFacultyCode) return options.scoringRuleSetVersions;

    const facultyNameLower = selectedFaculty?.name.toLowerCase();
    const facultyCodeLower = effectiveFacultyCode.toLowerCase();

    return options.scoringRuleSetVersions.filter((version) => {
      if (version.isSystemTemplate || version.publicationScope === 'SCHOOL_WIDE') {
        return true;
      }

      if (version.managingDepartment) {
        const deptLower = version.managingDepartment.toLowerCase();
        if (
          deptLower === facultyCodeLower ||
          (facultyNameLower &&
            (deptLower.includes(facultyNameLower) || facultyNameLower.includes(deptLower)))
        ) {
          if (version.publicationScope === 'SECTOR' && version.majorCode) {
            return !majorCode || version.majorCode === majorCode;
          }
          return true;
        }
        return false;
      }

      if (version.majorCode) {
        return !majorCode || version.majorCode === majorCode;
      }

      return true;
    });
  }, [options?.scoringRuleSetVersions, effectiveFacultyCode, selectedFaculty?.name, majorCode]);

  const admissionVersions = useMemo(
    () => applicableVersions.filter((v) => getEffectiveTemplateKind(v) === 'ADMISSION'),
    [applicableVersions],
  );

  const promotionVersions = useMemo(
    () => applicableVersions.filter((v) => getEffectiveTemplateKind(v) === 'PROMOTION'),
    [applicableVersions],
  );

  const completionVersions = useMemo(
    () => applicableVersions.filter((v) => getEffectiveTemplateKind(v) === 'COMPLETION'),
    [applicableVersions],
  );

  const selectedVersions = useMemo(
    () => options?.scoringRuleSetVersions.filter((v) => versionIds.includes(v.id)) ?? [],
    [options?.scoringRuleSetVersions, versionIds],
  );

  if (optionsQuery.isPending) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-12 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
          <FormSkeleton />
        </div>
      </main>
    );
  }

  if (!options) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-12 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
          <p className="p-6 text-sm text-[#ba1a1a]">{getApiErrorMessage(optionsQuery.error)}</p>
        </div>
      </main>
    );
  }

  const toggleVersion = (id: string) =>
    setVersionIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );

  const removeCoordinator = (id: string) => {
    setAssignedCoordinatorIds((prev) => prev.filter((item) => item !== id));
  };

  function resetToAutoCode() {
    setIsCodeCustomized(false);
    if (effectiveFacultyCode && majorCode && entryCohortNumber) {
      setCode(`${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`);
    } else {
      setCode('');
    }
    if (fieldErrors.code) {
      setFieldErrors((prev) => ({ ...prev, code: false }));
    }
  }

  function validateStep1(): boolean {
    const newFieldErrors: typeof fieldErrors = {};
    let firstErrorMsg: string | null = null;
    let focusTarget: { focus: () => void } | null = null;

    if (!name.trim()) {
      newFieldErrors.name = true;
      if (!firstErrorMsg) {
        firstErrorMsg = 'Vui lòng nhập tên chương trình.';
        focusTarget = nameInputRef.current;
      }
    }
    if (!effectiveFacultyCode) {
      newFieldErrors.facultyCode = true;
      if (!firstErrorMsg) {
        firstErrorMsg = 'Vui lòng chọn khoa / đơn vị quản lý.';
        if (!focusTarget) focusTarget = facultySelectRef.current;
      }
    }
    if (!majorCode) {
      newFieldErrors.majorCode = true;
      if (!firstErrorMsg) {
        firstErrorMsg = 'Vui lòng chọn ngành áp dụng.';
        if (!focusTarget) focusTarget = majorSelectRef.current;
      }
    }
    if (!Number.isInteger(Number(entryCohortNumber)) || Number(entryCohortNumber) < 1) {
      newFieldErrors.entryCohortNumber = true;
      if (!firstErrorMsg) {
        firstErrorMsg = 'Vui lòng nhập khóa áp dụng hợp lệ.';
        if (!focusTarget) focusTarget = cohortInputRef.current;
      }
    }
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      newFieldErrors.code = true;
      if (!firstErrorMsg) {
        firstErrorMsg = 'Vui lòng nhập mã chương trình.';
        if (!focusTarget) focusTarget = codeInputRef.current;
      }
    } else if (options?.existingCodes?.some((c) => c.toUpperCase() === normalizedCode)) {
      newFieldErrors.code = true;
      if (!firstErrorMsg) {
        firstErrorMsg = `Mã chương trình "${normalizedCode}" đã tồn tại trên hệ thống.`;
        if (!focusTarget) focusTarget = codeInputRef.current;
      }
    }


    setFieldErrors(newFieldErrors);
    setError(firstErrorMsg);

    if (focusTarget) {
      setTimeout(() => focusTarget?.focus(), 0);
    }

    return !firstErrorMsg;
  }

  function validateStep2(): boolean {
    const hasAdmissionCriteria = versionIds.some((id) =>
      admissionVersions.some((version) => version.id === id),
    );
    if (!hasAdmissionCriteria) {
      setError('Vui lòng chọn ít nhất một bộ tiêu chí xét tuyển (bắt buộc).');
      return false;
    }
    setError(null);
    return true;
  }

  function handleNextStep1() {
    if (validateStep1()) {
      setError(null);
      setCurrentStep(2);
    }
  }

  function handleNextStep2() {
    if (validateStep2()) {
      setError(null);
      setCurrentStep(3);
    }
  }

  function handleNextStep3() {
    setError(null);
    setCurrentStep(4);
  }

  async function handleFinalSubmit() {
    setError(null);
    if (!validateStep1()) {
      setCurrentStep(1);
      return;
    }
    if (!validateStep2()) {
      setCurrentStep(2);
      return;
    }

    const finalCode = code.trim().toUpperCase();
    try {
      await mutation.mutateAsync({
        code: finalCode,
        entryCohortCode: `K${entryCohortNumber}`,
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

  if (!canCreateProgram) {
    return (
      <AccessDeniedView
        backHref="/dashboard/programs"
        backLabel="Quay lại danh sách chương trình"
      />
    );
  }

  if (optionsQuery.isPending || !options) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-12 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
          <FormSkeleton />
        </div>
      </main>
    );
  }

  const selectedMajorName =
    options?.majors.find((m) => m.code === majorCode)?.name ?? (majorCode || '');

  const numClasses = Number(targetClasses) || 0;
  const avgStudentsPerClass = Number(targetStudentsPerClass) || 0;
  const numStudents = numClasses * avgStudentsPerClass;

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-12 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
              Tạo chương trình
            </h1>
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

        {/* Circular Dot Stepper Bar (4 Steps) */}
        <nav
          aria-label="Các bước tạo chương trình"
          className="mt-6 rounded-xl border border-[#c4c6d2]/60 bg-white p-3 sm:p-4 md:p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] overflow-x-auto no-scrollbar"
        >
          <ol className="flex min-w-max sm:min-w-0 items-center justify-between sm:justify-center gap-1 sm:gap-3 md:gap-6">
            {/* Step 1 */}
            <li className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setCurrentStep(1);
                }}
                className="group flex items-center gap-1.5 sm:gap-2 rounded-lg text-left transition-opacity hover:opacity-90 focus:outline-none cursor-pointer"
              >
                <div
                  className={`flex size-7.5 sm:size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all sm:text-sm ${
                    currentStep > 1
                      ? 'bg-[#002b6b] text-white shadow-xs'
                      : currentStep === 1
                        ? 'bg-[#002b6b] text-white shadow-md ring-4 ring-[#d9e2ff]'
                        : 'border-2 border-[#c4c6d2] bg-white text-[#747782]'
                  }`}
                >
                  {currentStep > 1 ? <Check className="size-3.5 sm:size-4" /> : '1'}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold tracking-wider uppercase sm:text-xs ${
                      currentStep === 1 ? 'text-[#002b6b]' : 'text-[#747782]'
                    }`}
                  >
                    Bước 1
                  </p>
                  <p
                    className={`hidden md:block text-xs font-semibold sm:text-sm truncate ${
                      currentStep === 1 ? 'text-[#191c1e]' : 'text-[#434651]'
                    }`}
                  >
                    Thông tin cơ bản
                  </p>
                </div>
              </button>
            </li>

            {/* Connecting Arrow 1 */}
            <li aria-hidden="true" className="flex shrink-0 items-center text-[#c4c6d2] px-0.5 sm:px-1">
              <ArrowRight
                className={`size-3 transition-colors sm:size-4 ${
                  currentStep > 1 ? 'text-[#002b6b]' : 'text-[#c4c6d2]'
                }`}
              />
            </li>

            {/* Step 2 */}
            <li className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1) {
                    handleNextStep1();
                  } else {
                    setError(null);
                    setCurrentStep(2);
                  }
                }}
                className="group flex items-center gap-1.5 sm:gap-2 rounded-lg text-left transition-opacity hover:opacity-90 focus:outline-none cursor-pointer"
              >
                <div
                  className={`flex size-7.5 sm:size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all sm:text-sm ${
                    currentStep > 2
                      ? 'bg-[#002b6b] text-white shadow-xs'
                      : currentStep === 2
                        ? 'bg-[#002b6b] text-white shadow-md ring-4 ring-[#d9e2ff]'
                        : 'border-2 border-[#c4c6d2] bg-white text-[#747782]'
                  }`}
                >
                  {currentStep > 2 ? <Check className="size-3.5 sm:size-4" /> : '2'}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold tracking-wider uppercase sm:text-xs ${
                      currentStep === 2 ? 'text-[#002b6b]' : 'text-[#747782]'
                    }`}
                  >
                    Bước 2
                  </p>
                  <p
                    className={`hidden md:block text-xs font-semibold sm:text-sm truncate ${
                      currentStep === 2 ? 'text-[#191c1e]' : 'text-[#747782]'
                    }`}
                  >
                    Lựa chọn tiêu chí
                  </p>
                </div>
              </button>
            </li>

            {/* Connecting Arrow 2 */}
            <li aria-hidden="true" className="flex shrink-0 items-center text-[#c4c6d2] px-0.5 sm:px-1">
              <ArrowRight
                className={`size-3 transition-colors sm:size-4 ${
                  currentStep > 2 ? 'text-[#002b6b]' : 'text-[#c4c6d2]'
                }`}
              />
            </li>

            {/* Step 3 */}
            <li className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1) {
                    if (validateStep1()) setCurrentStep(2);
                  } else if (currentStep === 2) {
                    handleNextStep2();
                  } else {
                    setError(null);
                    setCurrentStep(3);
                  }
                }}
                className="group flex items-center gap-1.5 sm:gap-2 rounded-lg text-left transition-opacity hover:opacity-90 focus:outline-none cursor-pointer"
              >
                <div
                  className={`flex size-7.5 sm:size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all sm:text-sm ${
                    currentStep > 3
                      ? 'bg-[#002b6b] text-white shadow-xs'
                      : currentStep === 3
                        ? 'bg-[#002b6b] text-white shadow-md ring-4 ring-[#d9e2ff]'
                        : 'border-2 border-[#c4c6d2] bg-white text-[#747782]'
                  }`}
                >
                  {currentStep > 3 ? <Check className="size-3.5 sm:size-4" /> : '3'}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold tracking-wider uppercase sm:text-xs ${
                      currentStep === 3 ? 'text-[#002b6b]' : 'text-[#747782]'
                    }`}
                  >
                    Bước 3
                  </p>
                  <p
                    className={`hidden md:block text-xs font-semibold sm:text-sm truncate ${
                      currentStep === 3 ? 'text-[#191c1e]' : 'text-[#747782]'
                    }`}
                  >
                    Quy mô & Phân công
                  </p>
                </div>
              </button>
            </li>

            {/* Connecting Arrow 3 */}
            <li aria-hidden="true" className="flex shrink-0 items-center text-[#c4c6d2] px-0.5 sm:px-1">
              <ArrowRight
                className={`size-3 transition-colors sm:size-4 ${
                  currentStep > 3 ? 'text-[#002b6b]' : 'text-[#c4c6d2]'
                }`}
              />
            </li>

            {/* Step 4: Xác nhận thông tin */}
            <li className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 1) {
                    if (validateStep1()) setCurrentStep(2);
                  } else if (currentStep === 2) {
                    if (validateStep2()) setCurrentStep(3);
                  } else if (currentStep === 3) {
                    handleNextStep3();
                  }
                }}
                className="group flex items-center gap-1.5 sm:gap-2 rounded-lg text-left transition-opacity hover:opacity-90 focus:outline-none cursor-pointer"
              >
                <div
                  className={`flex size-7.5 sm:size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all sm:text-sm ${
                    currentStep === 4
                      ? 'bg-[#002b6b] text-white shadow-md ring-4 ring-[#d9e2ff]'
                      : 'border-2 border-[#c4c6d2] bg-white text-[#747782]'
                  }`}
                >
                  4
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[10px] font-bold tracking-wider uppercase sm:text-xs ${
                      currentStep === 4 ? 'text-[#002b6b]' : 'text-[#747782]'
                    }`}
                  >
                    Bước 4
                  </p>
                  <p
                    className={`hidden md:block text-xs font-semibold sm:text-sm truncate ${
                      currentStep === 4 ? 'text-[#191c1e]' : 'text-[#747782]'
                    }`}
                  >
                    Xác nhận thông tin
                  </p>
                </div>
              </button>
            </li>
          </ol>
        </nav>

        {/* Dynamic Display: Split View (Steps 1, 2, 3) OR Centered Review View (Step 4) */}
        {currentStep <= 3 ? (
          <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left Column: Form Configuration */}
            <form
              onSubmit={(e) => e.preventDefault()}
              className="rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)] lg:col-span-7"
            >
              {currentStep === 1 ? (
                <div>
                  <div className="border-b border-[#e0e3e6] pb-4">
                    <h2 className="text-lg font-semibold">Bước 1: Thông tin cơ bản</h2>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <FormField label="TÊN CHƯƠNG TRÌNH" required className="sm:col-span-2">
                      <Input
                        ref={nameInputRef}
                        required
                        error={fieldErrors.name}
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          if (fieldErrors.name)
                            setFieldErrors((prev) => ({ ...prev, name: false }));
                        }}
                        placeholder="Ví dụ: Chương trình KSTN Kỹ thuật Phần mềm K18"
                      />
                    </FormField>

                    <FormField
                      label="KHOA / ĐƠN VỊ QUẢN LÝ"
                      required
                      error={optionsQuery.error ? getApiErrorMessage(optionsQuery.error) : null}
                    >
                      <SearchableSelect
                        ref={facultySelectRef}
                        options={facultyOptions}
                        value={effectiveFacultyCode}
                        error={fieldErrors.facultyCode}
                        onChange={(newFaculty) => {
                          setFacultyCode(newFaculty);
                          if (fieldErrors.facultyCode)
                            setFieldErrors((prev) => ({ ...prev, facultyCode: false }));
                          if (
                            options &&
                            !options.majors.some(
                              (m) => m.facultyCode === newFaculty && m.code === majorCode,
                            )
                          ) {
                            setMajorCode('');
                          }
                        }}
                        disabled={!isSystemAdministrator}
                        placeholder="Chọn khoa / viện"
                        searchPlaceholder="Tìm kiếm khoa / viện..."
                        required
                      />
                    </FormField>

                    <FormField label="NGÀNH ÁP DỤNG" required>
                      <Select
                        ref={majorSelectRef}
                        required
                        error={fieldErrors.majorCode}
                        value={majorCode}
                        onChange={(event) => {
                          setMajorCode(event.target.value);
                          if (fieldErrors.majorCode)
                            setFieldErrors((prev) => ({ ...prev, majorCode: false }));
                        }}
                        disabled={!effectiveFacultyCode || availableMajors.length === 0}
                      >
                        {!effectiveFacultyCode ? (
                          <option value="" disabled>
                            Vui lòng chọn khoa / đơn vị trước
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

                    <FormField label="KHÓA ÁP DỤNG" required>
                      <InputGroup error={fieldErrors.entryCohortNumber}>
                        <InputAddon>K</InputAddon>
                        <InputGroupInput
                          ref={cohortInputRef}
                          required
                          type="number"
                          min="1"
                          value={entryCohortNumber}
                          onChange={(event) => {
                            setEntryCohortNumber(event.target.value);
                            if (fieldErrors.entryCohortNumber)
                              setFieldErrors((prev) => ({ ...prev, entryCohortNumber: false }));
                          }}
                          placeholder="18"
                          aria-label="Số khóa áp dụng"
                        />
                      </InputGroup>
                    </FormField>

                    <FormField label="MÃ CHƯƠNG TRÌNH" required>
                      <div className="relative">
                        <Input
                          ref={codeInputRef}
                          required
                          error={fieldErrors.code}
                          value={code}
                          onChange={(event) => {
                            setCode(event.target.value.toUpperCase().replace(/\s+/g, '_'));
                            setIsCodeCustomized(true);
                            if (fieldErrors.code)
                              setFieldErrors((prev) => ({ ...prev, code: false }));
                          }}
                          placeholder="Tự sinh sau khi chọn khoa và ngành"
                          className={isCodeCustomized ? 'pr-8' : ''}
                        />
                        {isCodeCustomized ? (
                          <button
                            type="button"
                            onClick={resetToAutoCode}
                            title="Đặt lại mã tự động sinh (Khoa_Ngành_K)"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#747782] hover:text-[#002b6b]"
                          >
                            <RefreshCw className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </FormField>

                    <FormField label="MÔ TẢ" className="sm:col-span-2">
                      <Textarea
                        rows={3}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
                      />
                    </FormField>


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
                      nativeButton={false}
                      render={<Link href="/dashboard/programs" />}
                      className="h-10"
                    >
                      Hủy
                    </Button>
                    <Button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNextStep1();
                      }}
                      className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                    >
                      Tiếp tục
                      <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                    </Button>
                  </div>
                </div>
              ) : currentStep === 2 ? (
                <div>
                  <div className="border-b border-[#e0e3e6] pb-4">
                    <h2 className="text-lg font-semibold">Bước 2: Lựa chọn bộ tiêu chí</h2>
                  </div>

                  <div className="mt-6 space-y-6">
                    {/* Category 1: Tiêu chí xét tuyển (Bắt buộc) */}
                    <div>
                      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-semibold tracking-[0.04em] text-[#191c1e] uppercase">
                            1. TIÊU CHÍ XÉT TUYỂN
                          </span>
                          <span className="rounded-md bg-[#ba1a1a]/10 px-2 py-0.5 text-[11px] font-semibold text-[#ba1a1a]">
                            Bắt buộc
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          nativeButton={false}
                          render={<Link href="/dashboard/evaluation-criteria" />}
                          className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                        >
                          <Plus aria-hidden="true" className="mr-1.5 size-3.5" />
                          Tạo bộ tiêu chí
                        </Button>
                      </div>

                      {admissionVersions.length ? (
                        <div className="grid gap-3">
                          {admissionVersions.map((version) => (
                            <SelectionCard
                              key={version.id}
                              type="checkbox"
                              checked={versionIds.includes(version.id)}
                              onCheckedChange={() => toggleVersion(version.id)}
                              title={version.name}
                              description={`Phiên bản ${version.versionNumber} · ${version.criterionCount} tiêu chí${
                                version.isSystemTemplate
                                  ? ' · Mẫu hệ thống'
                                  : version.managingDepartment
                                    ? ` · ${version.managingDepartment}`
                                    : ''
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-6 text-center">
                          <p className="text-sm font-medium text-[#191c1e]">
                            Chưa có bộ tiêu chí xét tuyển nào khả dụng cho {selectedFaculty?.name ?? 'khoa này'}.
                          </p>
                          <p className="mt-1 text-xs text-[#747782]">
                            Vui lòng tạo và công bố bộ tiêu chí xét tuyển trước khi tạo chương trình.
                          </p>
                          <Button
                            type="button"
                            nativeButton={false}
                            render={<Link href="/dashboard/evaluation-criteria" />}
                            className="mt-3 inline-flex h-8 items-center bg-[#002b6b] px-3.5 text-xs font-semibold text-white hover:bg-[#1a428a]"
                          >
                            <Plus aria-hidden="true" className="mr-1.5 size-3.5" />
                            Tạo bộ tiêu chí ngay
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Category 2: Tiêu chí xét học tiếp (Tùy chọn) */}
                    <div className="border-t border-[#e0e3e6] pt-5">
                      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                            2. TIÊU CHÍ XÉT HỌC TIẾP
                          </span>
                          <span className="rounded-md bg-[#747782]/10 px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                            Có thể bổ sung sau
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          nativeButton={false}
                          render={<Link href="/dashboard/evaluation-criteria" />}
                          className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                        >
                          <Plus aria-hidden="true" className="mr-1.5 size-3.5" />
                          Tạo bộ tiêu chí
                        </Button>
                      </div>

                      {promotionVersions.length ? (
                        <div className="grid gap-3">
                          {promotionVersions.map((version) => (
                            <SelectionCard
                              key={version.id}
                              type="checkbox"
                              checked={versionIds.includes(version.id)}
                              onCheckedChange={() => toggleVersion(version.id)}
                              title={version.name}
                              description={`Phiên bản ${version.versionNumber} · ${version.criterionCount} tiêu chí${
                                version.isSystemTemplate
                                  ? ' · Mẫu hệ thống'
                                  : version.managingDepartment
                                    ? ` · ${version.managingDepartment}`
                                    : ''
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-4 text-center text-xs text-[#747782]">
                          Chưa có bộ tiêu chí xét học tiếp (có thể gắn sau khi tạo chương trình).
                        </div>
                      )}
                    </div>

                    {/* Category 3: Tiêu chí hoàn thành (Tùy chọn) */}
                    <div className="border-t border-[#e0e3e6] pt-5">
                      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                            3. TIÊU CHÍ HOÀN THÀNH CHƯƠNG TRÌNH
                          </span>
                          <span className="rounded-md bg-[#747782]/10 px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                            Có thể bổ sung sau
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          nativeButton={false}
                          render={<Link href="/dashboard/evaluation-criteria" />}
                          className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                        >
                          <Plus aria-hidden="true" className="mr-1.5 size-3.5" />
                          Tạo bộ tiêu chí
                        </Button>
                      </div>

                      {completionVersions.length ? (
                        <div className="grid gap-3">
                          {completionVersions.map((version) => (
                            <SelectionCard
                              key={version.id}
                              type="checkbox"
                              checked={versionIds.includes(version.id)}
                              onCheckedChange={() => toggleVersion(version.id)}
                              title={version.name}
                              description={`Phiên bản ${version.versionNumber} · ${version.criterionCount} tiêu chí${
                                version.isSystemTemplate
                                  ? ' · Mẫu hệ thống'
                                  : version.managingDepartment
                                    ? ` · ${version.managingDepartment}`
                                    : ''
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-4 text-center text-xs text-[#747782]">
                          Chưa có bộ tiêu chí hoàn thành chương trình (có thể gắn sau khi tạo chương trình).
                        </div>
                      )}
                    </div>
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
                      onClick={() => {
                        setError(null);
                        setCurrentStep(1);
                      }}
                      className="h-10"
                    >
                      <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNextStep2();
                      }}
                      className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                    >
                      Tiếp tục
                      <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="border-b border-[#e0e3e6] pb-4">
                    <h2 className="text-lg font-semibold">Bước 3: Quy mô & Phân công</h2>
                  </div>

                  <div className="mt-6 space-y-6">
                    {/* Quota inputs */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField label="SỐ LỚP HỌC DỰ KIẾN">
                        <Input
                          type="number"
                          min="1"
                          value={targetClasses}
                          onChange={(e) => setTargetClasses(e.target.value)}
                          placeholder="Ví dụ: 2"
                        />
                      </FormField>

                      <FormField label="SỐ SINH VIÊN MỖI LỚP">
                        <Input
                          type="number"
                          min="1"
                          value={targetStudentsPerClass}
                          onChange={(e) => setTargetStudentsPerClass(e.target.value)}
                          placeholder="Ví dụ: 20"
                        />
                      </FormField>
                    </div>

                    {/* Class Size Estimation Banner */}
                    {numStudents > 0 && numClasses > 0 ? (
                      <div className="flex items-center gap-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-3.5 text-xs text-[#002b6b]">
                        <Users className="size-4 shrink-0 text-[#395ca5]" />
                        <div>
                          <p className="font-semibold">
                            Tổng quy mô tuyển sinh:{' '}
                            <span className="text-sm font-bold">{numStudents}</span> sinh viên
                          </p>
                          <p className="mt-0.5 text-[#434651]">
                            Dự kiến chia đều cho {numClasses} lớp học (~{avgStudentsPerClass} sinh viên / lớp).
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {/* Coordinator Selection Section with Modal */}
                    <div className="border-t border-[#e0e3e6] pt-5">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <span className="block text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                            NGƯỜI PHỤ TRÁCH CHƯƠNG TRÌNH (CÙNG NGÀNH)
                          </span>
                          <p className="mt-0.5 text-xs text-[#747782]">
                            Phân công một hoặc nhiều cán bộ phụ trách chương trình (tùy chọn).
                          </p>
                        </div>
                        {selectedCoordinators.length > 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsCoordinatorModalOpen(true)}
                            className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                          >
                            <UserPlus className="mr-1.5 size-3.5" />
                            Thay đổi danh sách ({selectedCoordinators.length})
                          </Button>
                        ) : null}
                      </div>

                      {selectedCoordinators.length > 0 ? (
                        <div className="grid gap-2.5">
                          {selectedCoordinators.map((coordinator) => (
                            <div
                              key={coordinator.id}
                              className="flex items-center justify-between rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-3 text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex size-8 items-center justify-center rounded-full bg-[#002b6b] font-bold text-white">
                                  {coordinator.name.charAt(0)}
                                </div>
                                <div>
                                  <p className="font-bold text-[#002b6b]">{coordinator.name}</p>
                                  <p className="text-[11px] text-[#434651]">
                                    {coordinator.institutionalCode ? `${coordinator.institutionalCode} · ` : ''}
                                    {coordinator.email}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeCoordinator(coordinator.id)}
                                title="Xóa người phụ trách này"
                                className="rounded-lg p-1.5 text-[#747782] hover:bg-white hover:text-[#ba1a1a]"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-6 text-center">
                          <Users className="mx-auto size-7 text-[#747782]" />
                          <p className="mt-2 text-sm font-semibold text-[#191c1e]">
                            Chưa phân công người phụ trách
                          </p>
                          <p className="mt-0.5 text-xs text-[#747782]">
                            Bạn có thể chọn một hoặc nhiều cán bộ cùng ngành để phụ trách hoặc phân công sau.
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsCoordinatorModalOpen(true)}
                            className="mt-3.5 inline-flex h-9 items-center border-[#002b6b]/35 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                          >
                            <UserPlus className="mr-1.5 size-4" />
                            Chọn người phụ trách
                          </Button>
                        </div>
                      )}
                    </div>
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
                      onClick={() => {
                        setError(null);
                        setCurrentStep(2);
                      }}
                      className="h-10"
                    >
                      <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNextStep3();
                      }}
                      className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                    >
                      Tiếp tục
                      <ArrowRight aria-hidden="true" className="ml-2 size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </form>

            {/* Right Column: Live Overview / Preview Panel */}
            <aside className="sticky top-24 rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)] lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-4">
                <h3 className="text-lg font-semibold text-[#191c1e]">Xem trước thông tin</h3>
              </div>

              {/* Program Name & Code Hero */}
              <div className="mt-5 rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-4">
                <p
                  className={`text-base font-bold sm:text-lg ${
                    name.trim() ? 'text-[#002b6b]' : 'text-[#747782] italic'
                  }`}
                >
                  {name.trim() || 'Chưa nhập tên chương trình...'}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  {[`Mã: ${code.trim() || '—'}`, `Khóa K${entryCohortNumber || '—'}`].map((text) => (
                    <span
                      key={text}
                      className="inline-flex items-center rounded-md bg-white px-2.5 py-1 font-medium text-[#434651] shadow-xs ring-1 ring-[#c4c6d2]/60"
                    >
                      {text}
                    </span>
                  ))}
                </div>
              </div>

              {/* Program Attributes List */}
              <div className="mt-5 space-y-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#747782]">Khoa / Đơn vị quản lý</p>
                    <p className="font-semibold text-[#191c1e]">
                      {selectedFaculty?.name ?? (effectiveFacultyCode || 'Chưa chọn')}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <GraduationCap className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#747782]">Ngành đào tạo</p>
                    <p
                      className={`font-semibold ${selectedMajorName ? 'text-[#191c1e]' : 'text-[#747782] italic'}`}
                    >
                      {selectedMajorName || 'Chưa chọn ngành áp dụng'}
                    </p>
                  </div>
                </div>

                {numStudents > 0 || numClasses > 0 ? (
                  <div className="flex items-start gap-3">
                    <Users className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#747782]">Quy mô dự kiến</p>
                      <p className="font-semibold text-[#191c1e]">
                        {numStudents > 0 ? `${numStudents} sinh viên` : ''}
                        {numStudents > 0 && numClasses > 0 ? ' · ' : ''}
                        {numClasses > 0 ? `${numClasses} lớp` : ''}
                        {avgStudentsPerClass > 0 ? ` (~${avgStudentsPerClass} SV/lớp)` : ''}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-start gap-3">
                  <UserCheck className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#747782]">
                      Người phụ trách ({selectedCoordinators.length})
                    </p>
                    {selectedCoordinators.length > 0 ? (
                      <p className="font-semibold text-[#191c1e]">
                        {selectedCoordinators.map((c) => c.name).join(', ')}
                      </p>
                    ) : (
                      <p className="text-xs text-[#747782] italic">Chưa phân công (tùy chọn)</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <BookOpen className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#747782]">Mô tả đào tạo</p>
                    <p
                      className={`line-clamp-3 text-xs leading-5 ${
                        description.trim() ? 'text-[#434651]' : 'text-[#747782] italic'
                      }`}
                    >
                      {description.trim() || 'Chưa có mô tả mục tiêu và đối tượng đào tạo.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Selected Criteria Summary */}
              <div className="mt-6 border-t border-[#e0e3e6] pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold tracking-wider text-[#434651] uppercase">
                    Bộ tiêu chí đã chọn ({selectedVersions.length})
                  </p>
                  {selectedVersions.length > 0 ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#006e33]">
                      <CheckCircle2 className="size-3.5" />
                      Đã chọn
                    </span>
                  ) : null}
                </div>

                {selectedVersions.length ? (
                  <ul className="mt-3 space-y-2">
                    {selectedVersions.map((version) => {
                      const kind = getEffectiveTemplateKind(version);
                      const kindLabel =
                        kind === 'ADMISSION'
                          ? 'Xét tuyển'
                          : kind === 'PROMOTION'
                            ? 'Xét học tiếp'
                            : 'Hoàn thành';
                      return (
                        <li
                          key={version.id}
                          className="flex items-center justify-between rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="truncate font-semibold text-[#002b6b]">{version.name}</p>
                            <p className="mt-0.5 text-[11px] text-[#434651]">
                              Phiên bản {version.versionNumber} · {version.criterionCount} tiêu chí
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#d9e2ff] px-2 py-0.5 text-[11px] font-semibold text-[#002b6b]">
                            {kindLabel}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-3.5 text-center text-xs text-[#747782]">
                    Chưa chọn bộ tiêu chí nào. Bạn sẽ chọn ở <strong>Bước 2</strong>.
                  </div>
                )}
              </div>
            </aside>
          </div>
        ) : (
          /* Step 4: Single Contiguous Card Review Screen */
          <div className="mt-6 rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            {/* Standard Step Header */}
            <div className="border-b border-[#e0e3e6] pb-4">
              <h2 className="text-lg font-semibold text-[#191c1e]">Bước 4: Xác nhận thông tin</h2>
            </div>

            {/* Review Sections */}
            <div className="mt-6 space-y-5">
              {/* Row 1: Section 1 (Full Width) - Thông tin cơ sở & Ngành đào tạo */}
              <div className="rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-4 text-xs">
                <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Building2 className="size-4 text-[#002b6b]" />
                    <h3 className="font-bold tracking-wider text-[#002b6b] uppercase">
                      1. Thông tin cơ sở & Ngành đào tạo
                    </h3>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setCurrentStep(1)}
                    className="h-6 gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5 cursor-pointer"
                  >
                    <Edit3 className="size-3" />
                    Chỉnh sửa
                  </Button>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                  <div>
                    <p className="font-medium text-[#747782]">Tên chương trình:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#191c1e]">{name.trim() || '—'}</p>
                  </div>
                  <div>
                    <p className="font-medium text-[#747782]">Khoa / Viện quản lý:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#191c1e]">
                      {selectedFaculty?.name ?? (effectiveFacultyCode || '—')}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-[#747782]">Ngành đào tạo:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#191c1e]">
                      {selectedMajorName || '—'} ({majorCode || '—'})
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-[#747782]">Khóa áp dụng:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#191c1e]">K{entryCohortNumber || '—'}</p>
                  </div>
                  <div>
                    <p className="font-medium text-[#747782]">Mã chương trình:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#002b6b]">{code.trim() || '—'}</p>
                  </div>
                </div>

                {description.trim() ? (
                  <div className="mt-3 border-t border-[#e0e3e6]/70 pt-2.5">
                    <p className="font-medium text-[#747782]">Mô tả chương trình:</p>
                    <p className="mt-0.5 leading-relaxed text-[#434651]">{description}</p>
                  </div>
                ) : null}
              </div>

              {/* Row 2: Section 2 (Bộ tiêu chí - Bước 2) and Section 3 (Quy mô & Cán bộ - Bước 3) Side-by-Side */}
              <div className="grid items-start gap-5 lg:grid-cols-2">
                {/* Section 2: Bộ tiêu chí áp dụng (Bước 2) */}
                <div className="flex flex-col justify-between space-y-4 rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-4 text-xs min-h-full">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-2.5">
                      <div className="flex items-center gap-2">
                        <BookOpen className="size-4 text-[#002b6b]" />
                        <h3 className="font-bold tracking-wider text-[#002b6b] uppercase">
                          2. Bộ tiêu chí áp dụng ({selectedVersions.length})
                        </h3>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setCurrentStep(2)}
                        className="h-6 gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5 cursor-pointer"
                      >
                        <Edit3 className="size-3" />
                        Chỉnh sửa
                      </Button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {selectedVersions.length ? (
                        selectedVersions.map((version) => {
                          const kind = getEffectiveTemplateKind(version);
                          const kindLabel =
                            kind === 'ADMISSION'
                              ? 'Xét tuyển'
                              : kind === 'PROMOTION'
                                ? 'Xét học tiếp'
                                : 'Hoàn thành';
                          return (
                            <div
                              key={version.id}
                              className="flex items-center justify-between rounded-lg border border-[#d9e2ff] bg-white p-2.5 text-xs transition-colors hover:bg-[#f4f7ff]"
                            >
                              <div className="min-w-0 flex-1 pr-2">
                                <p className="truncate font-semibold text-[#002b6b]">{version.name}</p>
                                <p className="mt-0.5 text-[11px] text-[#434651]">
                                  Phiên bản {version.versionNumber} · {version.criterionCount} tiêu chí
                                  {version.managingDepartment ? ` · ${version.managingDepartment}` : ''}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-full bg-[#d9e2ff] px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                                {kindLabel}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-md border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-xs text-[#747782]">
                          Chưa chọn bộ tiêu chí nào.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Information Alert Card */}
                  <div className="rounded-md border border-[#d2e1ff] bg-[#edf3ff] p-3 text-xs text-[#002b6b]">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="size-4 shrink-0 text-[#006e33] mt-0.5" />
                      <p className="leading-relaxed">
                        Chương trình sau khi tạo sẽ tự động gắn kết các tiêu chuẩn đánh giá từ các bộ tiêu chí đã chọn.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 3: Quy mô dự kiến & Cán bộ phụ trách (Bước 3) */}
                <div className="flex flex-col justify-between rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-4 text-xs min-h-full">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-2.5">
                      <div className="flex items-center gap-2">
                        <Users className="size-4 text-[#002b6b]" />
                        <h3 className="font-bold tracking-wider text-[#002b6b] uppercase">
                          3. Quy mô dự kiến & Cán bộ phụ trách
                        </h3>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setCurrentStep(3)}
                        className="h-6 gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5 cursor-pointer"
                      >
                        <Edit3 className="size-3" />
                        Chỉnh sửa
                      </Button>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <div className="rounded-md border border-[#e0e3e6] bg-white p-2.5 text-center">
                        <p className="font-medium text-[#747782]">Chỉ tiêu SV</p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {numStudents > 0 ? `${numStudents} SV` : 'Chưa nhập'}
                        </p>
                      </div>
                      <div className="rounded-md border border-[#e0e3e6] bg-white p-2.5 text-center">
                        <p className="font-medium text-[#747782]">Số lớp</p>
                        <p className="mt-1 text-sm font-bold text-[#191c1e]">
                          {numClasses > 0 ? `${numClasses} lớp` : 'Chưa nhập'}
                        </p>
                      </div>
                      <div className="rounded-md border border-[#d9e2ff] bg-[#f4f7ff] p-2.5 text-center">
                        <p className="font-semibold text-[#002b6b]">Ước tính quy mô</p>
                        <p className="mt-1 text-sm font-bold text-[#002b6b]">
                          {avgStudentsPerClass > 0 ? `~${avgStudentsPerClass} SV/lớp` : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-[#e0e3e6]/70 pt-2.5">
                      <p className="font-medium text-[#747782]">
                        Cán bộ phụ trách ({selectedCoordinators.length}):
                      </p>
                      {selectedCoordinators.length > 0 ? (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {selectedCoordinators.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center gap-2 rounded-md border border-[#e0e3e6] bg-white p-2 text-xs"
                            >
                              <div className="flex size-6 items-center justify-center rounded-full bg-[#002b6b] text-[10px] font-bold text-white shrink-0">
                                {c.name.charAt(0)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-[#191c1e]">{c.name}</p>
                                <p className="truncate text-[10px] text-[#747782]">{c.email}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1 text-xs text-[#747782] italic">
                          Chưa phân công cán bộ phụ trách (có thể bổ sung sau).
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Standard Step Footer Inside Card */}
            <div className="mt-6 border-t border-[#e0e3e6] pt-6 flex flex-col gap-3">
              {error ? (
                <p role="alert" className="text-sm text-[#ba1a1a] text-right">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setError(null);
                    setCurrentStep(3);
                  }}
                  className="h-10 border-[#002b6b]/35 bg-white px-4 text-[#002b6b] shadow-xs hover:bg-[#002b6b]/5 cursor-pointer"
                >
                  <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
                  Quay lại
                </Button>

                <Button
                  type="button"
                  disabled={mutation.isPending}
                  onClick={handleFinalSubmit}
                  className="h-10 bg-[#002b6b] px-6 font-semibold text-white shadow-xs hover:bg-[#1a428a] cursor-pointer"
                >
                  {mutation.isPending && (
                    <LoaderCircle aria-hidden="true" className="mr-2 size-4 animate-spin" />
                  )}
                  Tạo chương trình
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Coordinator Selection Modal */}
      <CoordinatorModal
        isOpen={isCoordinatorModalOpen}
        onClose={() => setIsCoordinatorModalOpen(false)}
        onSave={(ids) => setAssignedCoordinatorIds(ids)}
        selectedIds={assignedCoordinatorIds}
        coordinators={availableCoordinators}
        majorName={selectedMajorName}
      />
    </main>
  );
}
