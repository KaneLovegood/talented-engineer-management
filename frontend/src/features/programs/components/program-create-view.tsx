'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Lightbulb,
  LoaderCircle,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { FormSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createProgram } from '@/features/programs/api/programs.api';
import { CoordinatorModal } from '@/features/programs/components/coordinator-modal';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { MajorOption } from '@/features/programs/types/programs.types';
import { deriveProgramSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { assignCoordinatorDelegation } from '@/features/users/api/users.api';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

function deriveClassCodePrefix(majorName?: string): string {
  if (!majorName) {
    return '';
  }
  const abbreviation = majorName
    .replace(/[Đđ]/g, (letter) => (letter === 'Đ' ? 'D' : 'd'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return abbreviation ? `DH${abbreviation}` : '';
}

function generateDefaultClassCode(
  classCodePrefix: string,
  cohortNumber: string,
  index: number,
): string {
  if (!classCodePrefix || !cohortNumber) {
    return '';
  }
  const letter = String.fromCharCode(65 + index);
  return `${classCodePrefix}${cohortNumber}${letter}KSTN`;
}

export function ProgramCreateView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, canCreate } = useRbac();
  const canCreateProgram = canCreate('PROGRAM');

  const optionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });
  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());

  const [facultyCode, setFacultyCode] = useState('');
  const [name, setName] = useState('');
  const [customCode, setCustomCode] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [entryCohortNumber, setEntryCohortNumber] = useState('21');
  const [targetStudentsPerClass, setTargetStudentsPerClass] = useState('30');
  const [targetClasses, setTargetClasses] = useState('2');
  const [customClassCodes, setCustomClassCodes] = useState<string[]>([]);
  const [isClassCodesCustomized, setIsClassCodesCustomized] = useState(false);
  const [assignedCoordinatorIds, setAssignedCoordinatorIds] = useState<string[]>([]);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [isConfirmSaveModalOpen, setIsConfirmSaveModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const cohortInputRef = useRef<HTMLInputElement>(null);
  const facultySelectRef = useRef<HTMLButtonElement>(null);
  const majorSelectRef = useRef<HTMLSelectElement>(null);
  const targetClassesRef = useRef<HTMLInputElement>(null);
  const targetStudentsRef = useRef<HTMLInputElement>(null);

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
      router.push(`/dashboard/programs/${created.id}`);
      router.refresh();
    },
  });

  const options = optionsQuery.data;
  const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

  const faculties = options?.faculties;
  const facultyOptions = useMemo(
    () =>
      faculties?.map((f) => ({
        value: f.code,
        label: f.name,
        sublabel: f.code,
      })) ?? [],
    [faculties],
  );

  const effectiveFacultyCode = useMemo(() => {
    if (facultyCode) {
      return facultyCode;
    }
    if (!faculties?.length) {
      return '';
    }

    if (isSystemAdministrator) {
      const fit = faculties.find(
        (f) => f.code === 'FIT' || f.name.toLowerCase().includes('công nghệ thông tin'),
      );
      return fit?.code ?? faculties[0]?.code ?? '';
    }

    const userFacCode = user.facultyCodes?.[0];
    const match = faculties.find(
      (f) =>
        (userFacCode && f.code === userFacCode) ||
        f.code === 'FIT' ||
        f.name.toLowerCase().includes('công nghệ thông tin'),
    );
    return match?.code ?? faculties[0]?.code ?? 'FIT';
  }, [facultyCode, faculties, isSystemAdministrator, user.facultyCodes]);

  const majors = options?.majors;
  const availableMajors = useMemo<MajorOption[]>(() => {
    if (!majors) {
      return [];
    }
    if (!effectiveFacultyCode) {
      return majors;
    }
    return majors.filter((major) => major.facultyCode === effectiveFacultyCode);
  }, [majors, effectiveFacultyCode]);

  const selectedMajor = useMemo(
    () => majors?.find((m) => m.code === majorCode),
    [majors, majorCode],
  );

  const selectedMajorName = selectedMajor?.name ?? majorCode ?? '';
  const effectiveClassCodePrefix = useMemo(
    () => selectedMajor?.classCodePrefix ?? deriveClassCodePrefix(selectedMajor?.name),
    [selectedMajor],
  );
  const effectiveCohortNumber = useMemo(
    () => entryCohortNumber.trim().replace(/^K/i, ''),
    [entryCohortNumber],
  );

  const suggestedClassCodes = useMemo(() => {
    const num = Number(targetClasses);
    if (!Number.isInteger(num) || num < 1 || num > 26) {
      return [];
    }
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      return [];
    }
    return Array.from({ length: num }, (_, i) =>
      generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
    );
  }, [targetClasses, effectiveClassCodePrefix, effectiveCohortNumber]);

  const effectiveClassCodes = useMemo(() => {
    const num = Number(targetClasses);
    if (!Number.isInteger(num) || num < 1 || num > 26) {
      return [];
    }
    if (!isClassCodesCustomized) {
      return suggestedClassCodes;
    }
    return Array.from({ length: num }, (_, i) => {
      if (customClassCodes[i] !== undefined && customClassCodes[i] !== '') {
        return customClassCodes[i];
      }
      return generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i);
    });
  }, [
    isClassCodesCustomized,
    customClassCodes,
    suggestedClassCodes,
    targetClasses,
    effectiveClassCodePrefix,
    effectiveCohortNumber,
  ]);

  const handleClassCodeChange = (index: number, value: string) => {
    const normalized = value.toUpperCase().replace(/\s+/g, '_');
    const base = effectiveClassCodes.slice();
    base[index] = normalized;
    setCustomClassCodes(base);
    setIsClassCodesCustomized(true);
    setError(null);
  };

  const handleResetClassCodes = () => {
    setIsClassCodesCustomized(false);
    setCustomClassCodes([]);
    setError(null);
  };

  const availableCoordinators = useMemo(() => {
    if (!coordinatorsQuery.data) {
      return [];
    }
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

  // Auto-generate program code e.g. FIT_SE_K21
  const autoGeneratedCode = useMemo(() => {
    return effectiveFacultyCode && majorCode && entryCohortNumber
      ? `${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`
      : '';
  }, [effectiveFacultyCode, majorCode, entryCohortNumber]);

  const code = customCode ?? autoGeneratedCode;
  const isCodeCustomized = customCode !== null;

  const suggestions = useMemo(() => {
    return deriveProgramSuggestions({
      cohortInput: entryCohortNumber,
      code,
      name,
      facultyCode: effectiveFacultyCode,
      majorCode,
    });
  }, [entryCohortNumber, code, name, effectiveFacultyCode, majorCode]);

  const numClasses = Number(targetClasses) || 0;
  const avgStudentsPerClass = Number(targetStudentsPerClass) || 0;
  const numStudents = numClasses * avgStudentsPerClass;

  const resetToAutoCode = () => {
    setCustomCode(null);
    setError(null);
  };

  function validateBusinessRules(): boolean {
    if (!name.trim()) {
      setError('Vui lòng nhập tên chương trình.');
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameInputRef.current?.focus();
      return false;
    }
    if (!effectiveFacultyCode) {
      setError('Vui lòng chọn khoa / đơn vị quản lý.');
      facultySelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      facultySelectRef.current?.focus();
      return false;
    }
    if (!majorCode) {
      setError('Vui lòng chọn ngành áp dụng.');
      majorSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      majorSelectRef.current?.focus();
      return false;
    }
    if (!/^[1-9][0-9]*$/.test(entryCohortNumber)) {
      setError('Vui lòng nhập khóa áp dụng hợp lệ.');
      cohortInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      cohortInputRef.current?.focus();
      return false;
    }

    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      setError('Vui lòng nhập mã chương trình.');
      codeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      codeInputRef.current?.focus();
      return false;
    }
    if (options?.existingCodes?.some((c) => c.toUpperCase() === normalizedCode)) {
      setError(`Mã chương trình "${normalizedCode}" đã tồn tại trên hệ thống.`);
      codeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      codeInputRef.current?.focus();
      return false;
    }

    const num = Number(targetClasses);
    if (!Number.isInteger(num) || num < 1 || num > 26) {
      setError('Số lớp học phải là số nguyên từ 1 đến 26.');
      targetClassesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetClassesRef.current?.focus();
      return false;
    }
    const perClass = Number(targetStudentsPerClass);
    if (!Number.isInteger(perClass) || perClass < 1) {
      setError('Số sinh viên mỗi lớp phải là số nguyên dương.');
      targetStudentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetStudentsRef.current?.focus();
      return false;
    }
    if (!effectiveClassCodes.length) {
      setError('Chưa có danh sách mã lớp. Vui lòng kiểm tra lại ngành và khóa tuyển sinh.');
      return false;
    }
    const CLASS_CODE_PATTERN = /^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/;
    for (let i = 0; i < effectiveClassCodes.length; i++) {
      const classCode = effectiveClassCodes[i]?.trim();
      if (
        !classCode ||
        classCode.length < 2 ||
        classCode.length > 50 ||
        !CLASS_CODE_PATTERN.test(classCode)
      ) {
        setError(
          `Mã lớp thứ ${i + 1} ("${classCode || ''}") không hợp lệ. Chỉ gồm chữ in hoa, số, dấu gạch dưới và gạch nối (2-50 ký tự).`,
        );
        return false;
      }
    }
    const normalizedClassCodes = effectiveClassCodes.map((c) => c.trim().toUpperCase());
    if (new Set(normalizedClassCodes).size !== normalizedClassCodes.length) {
      setError('Mã các lớp học không được trùng nhau.');
      return false;
    }

    setError(null);
    return true;
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
    skipSuggestionCheck = false,
    overrides?: {
      name?: string;
      code?: string;
      entryCohortNumber?: string;
      classCodes?: string[];
    },
  ) {
    event.preventDefault();
    setError(null);

    const targetName = (overrides?.name ?? name).trim();
    const targetCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = overrides?.classCodes ?? effectiveClassCodes;

    if (!validateBusinessRules()) {
      return;
    }

    if (!skipSuggestionCheck) {
      const mismatchedClassesCount = isClassCodesCustomized
        ? targetClassesList.filter((c, i) => suggestedClassCodes[i] && c !== suggestedClassCodes[i])
            .length
        : 0;

      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== targetName) ||
        (suggestions.suggestedCode && suggestions.suggestedCode !== targetCode) ||
        (suggestions.suggestedCohort && suggestions.suggestedCohort !== targetCohort) ||
        mismatchedClassesCount > 0,
      );

      if (hasUnsynced) {
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    try {
      await mutation.mutateAsync({
        classes: targetClassesList.map((c) => ({ code: c.trim().toUpperCase() })),
        code: targetCode,
        description: description.trim(),
        entryCohortCode: `K${targetCohort}`,
        majorCode,
        name: targetName,
        studentsPerClass: Number(targetStudentsPerClass),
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

  if (optionsQuery.isPending) {
    return (
      <main className="mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center bg-[#f7f9fc] py-3 text-[#191c1e] transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
          <FormSkeleton />
        </div>
      </main>
    );
  }

  if (!options) {
    return (
      <main className="mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center bg-[#f7f9fc] py-3 transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
          <p className="p-6 text-sm text-[#ba1a1a]">{getApiErrorMessage(optionsQuery.error)}</p>
        </div>
      </main>
    );
  }

  let majorSelectPlaceholder = 'Chọn ngành';
  if (!effectiveFacultyCode) {
    majorSelectPlaceholder = 'Vui lòng chọn khoa / đơn vị trước';
  } else if (availableMajors.length === 0) {
    majorSelectPlaceholder = 'Không có ngành thuộc khoa này';
  }

  return (
    <main className="mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center bg-[#f7f9fc] py-6 text-[#191c1e] transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="grid size-9 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b] sm:size-10">
              <Plus className="size-4.5 sm:size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#002b6b] sm:text-2xl">
                Tạo chương trình
              </h1>
            </div>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/programs" />}
            variant="outline"
            className="h-8.5 shrink-0 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
          >
            <ArrowLeft className="mr-1.5 size-3.5 sm:size-4" />
            Quay lại
          </Button>
        </div>

        {/* 2-Column Balanced Minimalist Form */}
        <form onSubmit={handleSubmit} className="mt-5">
          <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Column: Thông tin chương trình (7 cols) */}
            <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
              <div className="flex flex-1 flex-col justify-between gap-4 sm:gap-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  <FormField label="TÊN CHƯƠNG TRÌNH" required className="sm:col-span-2">
                    <div className="relative">
                      <Input
                        ref={nameInputRef}
                        required
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError(null);
                        }}
                        placeholder="Ví dụ: Chương trình KSTN Kỹ thuật Phần mềm K21"
                        className={`h-10 text-sm font-semibold transition-colors ${
                          suggestions.suggestedName && suggestions.suggestedName !== name
                            ? 'border-slate-300 bg-amber-50/20 pr-9 focus:border-[#002b6b] focus:bg-white'
                            : ''
                        }`}
                      />
                      {suggestions.suggestedName && suggestions.suggestedName !== name && (
                        <div className="group/nameBulb absolute top-1/2 right-2 z-20 -translate-y-1/2">
                          <button
                            type="button"
                            className="flex size-7 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                            title="Xem gợi ý tên chương trình"
                          >
                            <Lightbulb className="size-4" />
                          </button>
                          <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex max-w-[340px] min-w-[260px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/nameBulb:pointer-events-auto group-focus-within/nameBulb:opacity-100 group-hover/nameBulb:pointer-events-auto group-hover/nameBulb:opacity-100">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                              <span className="truncate">
                                Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                                <strong className="font-semibold text-slate-900">
                                  {suggestions.suggestedName}
                                </strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (suggestions.suggestedName) {
                                  setName(suggestions.suggestedName);
                                  setError(null);
                                }
                              }}
                              className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#002b6b] hover:bg-slate-100"
                            >
                              Áp dụng
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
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
                      onChange={(newFaculty) => {
                        setFacultyCode(newFaculty);
                        setError(null);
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
                      value={majorCode}
                      onChange={(e) => {
                        setMajorCode(e.target.value);
                        setError(null);
                      }}
                      disabled={!effectiveFacultyCode || availableMajors.length === 0}
                      className="h-10 text-sm"
                    >
                      <option
                        value=""
                        disabled={!effectiveFacultyCode || availableMajors.length === 0}
                      >
                        {majorSelectPlaceholder}
                      </option>
                      {availableMajors.map((major) => (
                        <option key={major.code} value={major.code}>
                          {major.name} ({major.code})
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField label="KHÓA ÁP DỤNG" required>
                    <div className="relative">
                      <InputGroup
                        className={`transition-colors ${
                          suggestions.suggestedCohort &&
                          suggestions.suggestedCohort !== entryCohortNumber
                            ? 'border-slate-300 bg-amber-50/20'
                            : ''
                        }`}
                      >
                        <InputAddon className="text-sm font-semibold">K</InputAddon>
                        <InputGroupInput
                          ref={cohortInputRef}
                          required
                          type="number"
                          min="1"
                          value={entryCohortNumber}
                          onChange={(e) => {
                            setEntryCohortNumber(e.target.value);
                            setError(null);
                          }}
                          placeholder="21"
                          aria-label="Số khóa áp dụng"
                          className={`h-10 text-sm font-semibold ${
                            suggestions.suggestedCohort &&
                            suggestions.suggestedCohort !== entryCohortNumber
                              ? 'bg-transparent pr-9'
                              : ''
                          }`}
                        />
                      </InputGroup>
                      {suggestions.suggestedCohort &&
                        suggestions.suggestedCohort !== entryCohortNumber && (
                          <div className="group/cohortBulb absolute top-1/2 right-2 z-20 -translate-y-1/2">
                            <button
                              type="button"
                              className="flex size-7 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                              title="Xem gợi ý khóa áp dụng"
                            >
                              <Lightbulb className="size-4" />
                            </button>
                            <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex min-w-[220px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/cohortBulb:pointer-events-auto group-focus-within/cohortBulb:opacity-100 group-hover/cohortBulb:pointer-events-auto group-hover/cohortBulb:opacity-100">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                                <span>
                                  Gợi ý: Khóa{' '}
                                  <strong className="font-semibold text-slate-900">
                                    {suggestions.suggestedCohort}
                                  </strong>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (suggestions.suggestedCohort) {
                                    setEntryCohortNumber(suggestions.suggestedCohort);
                                    setError(null);
                                  }
                                }}
                                className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#002b6b] hover:bg-slate-100"
                              >
                                Áp dụng
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  </FormField>

                  <FormField label="MÃ CHƯƠNG TRÌNH" required>
                    <div className="relative">
                      <Input
                        ref={codeInputRef}
                        required
                        value={code}
                        onChange={(e) => {
                          setCustomCode(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                          setError(null);
                        }}
                        placeholder="Tự sinh khi đủ thông tin"
                        className={`h-10 font-mono text-sm font-semibold tracking-wider transition-colors ${
                          suggestions.suggestedCode && suggestions.suggestedCode !== code
                            ? 'border-slate-300 bg-amber-50/20 focus:border-[#002b6b] focus:bg-white'
                            : ''
                        } ${
                          isCodeCustomized
                            ? suggestions.suggestedCode && suggestions.suggestedCode !== code
                              ? 'pr-16'
                              : 'pr-9'
                            : suggestions.suggestedCode && suggestions.suggestedCode !== code
                              ? 'pr-9'
                              : ''
                        }`}
                      />
                      <div className="absolute top-1/2 right-2 z-20 flex -translate-y-1/2 items-center gap-0.5">
                        {isCodeCustomized && (
                          <button
                            type="button"
                            onClick={resetToAutoCode}
                            title="Đặt lại mã tự động sinh (Khoa_Ngành_K)"
                            className="p-1 text-slate-400 transition-colors hover:text-[#002b6b]"
                          >
                            <RefreshCw className="size-4" />
                          </button>
                        )}
                        {suggestions.suggestedCode && suggestions.suggestedCode !== code && (
                          <div className="group/codeBulb relative flex items-center">
                            <button
                              type="button"
                              className="flex size-7 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                              title="Xem gợi ý mã chương trình"
                            >
                              <Lightbulb className="size-4" />
                            </button>
                            <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex min-w-[240px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/codeBulb:pointer-events-auto group-focus-within/codeBulb:opacity-100 group-hover/codeBulb:pointer-events-auto group-hover/codeBulb:opacity-100">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                                <span className="truncate">
                                  Gợi ý:{' '}
                                  <strong className="font-mono font-semibold text-slate-900">
                                    {suggestions.suggestedCode}
                                  </strong>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (suggestions.suggestedCode) {
                                    setCustomCode(suggestions.suggestedCode);
                                    setError(null);
                                  }
                                }}
                                className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#002b6b] hover:bg-slate-100"
                              >
                                Áp dụng
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </FormField>
                </div>

                <FormField label="MÔ TẢ" className="flex flex-1 flex-col">
                  <Textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
                    className="min-h-[80px] flex-1 text-sm"
                  />
                </FormField>
              </div>
            </div>

            {/* Right Column: Quy mô & Người phụ trách (5 cols) */}
            <div className="flex h-full flex-col gap-5 lg:col-span-5">
              {/* Section 2: Scale & Classes */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <FormField label="SỐ LỚP DỰ KIẾN" required>
                      <Input
                        ref={targetClassesRef}
                        type="number"
                        min="1"
                        max="26"
                        required
                        value={targetClasses}
                        onChange={(e) => {
                          setTargetClasses(e.target.value);
                          setError(null);
                        }}
                        placeholder="Ví dụ: 2"
                        className="h-10 text-sm"
                      />
                    </FormField>

                    <FormField label="SỐ SV MỖI LỚP" required>
                      <Input
                        ref={targetStudentsRef}
                        type="number"
                        min="1"
                        required
                        value={targetStudentsPerClass}
                        onChange={(e) => {
                          setTargetStudentsPerClass(e.target.value);
                          setError(null);
                        }}
                        placeholder="Ví dụ: 30"
                        className="h-10 text-sm"
                      />
                    </FormField>
                  </div>

                  {numStudents > 0 && (
                    <div className="flex items-center gap-2.5 rounded-xl bg-[#f4f7ff] px-3.5 py-2 text-xs font-medium text-[#002b6b] sm:text-sm">
                      <Users className="size-4 shrink-0 text-[#395ca5]" />
                      <span>
                        Chỉ tiêu dự kiến:{' '}
                        <strong className="font-bold">{numStudents} sinh viên</strong>
                      </span>
                    </div>
                  )}

                  {/* Class Codes List */}
                  <div className="border-t border-slate-100 pt-3">
                    <div className="mb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                          DANH SÁCH MÃ LỚP ({effectiveClassCodes.length})
                        </span>
                        {isClassCodesCustomized && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            Đã sửa
                          </span>
                        )}
                      </div>
                      {isClassCodesCustomized && (
                        <button
                          type="button"
                          onClick={handleResetClassCodes}
                          className="flex items-center gap-1 text-xs font-semibold text-[#002b6b] hover:underline"
                        >
                          <RefreshCw className="size-3" />
                          Đặt lại
                        </button>
                      )}
                    </div>

                    {effectiveClassCodes.length > 0 ? (
                      <div className="grid h-[108px] [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] grid-cols-1 content-start gap-2 overflow-y-auto pr-1 sm:grid-cols-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 [&::-webkit-scrollbar-track]:bg-transparent">
                        {effectiveClassCodes.map((classCode, index) => {
                          const hasMismatch = Boolean(
                            suggestedClassCodes[index] && classCode !== suggestedClassCodes[index],
                          );
                          return (
                            <div key={index} className="flex items-center gap-2">
                              <span className="w-12 shrink-0 font-mono text-xs font-semibold text-slate-500">
                                Lớp {index + 1}:
                              </span>
                              <div className="relative flex-1">
                                <Input
                                  value={classCode}
                                  onChange={(e) => handleClassCodeChange(index, e.target.value)}
                                  placeholder={generateDefaultClassCode(
                                    effectiveClassCodePrefix,
                                    effectiveCohortNumber,
                                    index,
                                  )}
                                  className={`h-9 font-mono text-xs font-semibold tracking-wider uppercase transition-colors sm:text-sm ${
                                    hasMismatch
                                      ? 'border-slate-300 bg-amber-50/20 pr-8 focus:border-[#002b6b] focus:bg-white'
                                      : ''
                                  }`}
                                />
                                {hasMismatch && (
                                  <div className="group/clsBulb absolute top-1/2 right-1 z-20 -translate-y-1/2">
                                    <button
                                      type="button"
                                      className="flex size-6 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                                      title="Xem gợi ý mã lớp"
                                    >
                                      <Lightbulb className="size-3.5" />
                                    </button>
                                    <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex min-w-[200px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                                      <span className="truncate">
                                        Gợi ý:{' '}
                                        <strong className="font-mono font-semibold text-slate-900">
                                          {suggestedClassCodes[index]}
                                        </strong>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const suggested = suggestedClassCodes[index];
                                          if (suggested) {
                                            handleClassCodeChange(index, suggested);
                                          }
                                        }}
                                        className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#002b6b] hover:bg-slate-100"
                                      >
                                        Áp dụng
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex h-[108px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
                        {!selectedMajor
                          ? 'Vui lòng chọn ngành để hiển thị mã lớp.'
                          : 'Nhập số lớp hợp lệ (1–26) để hiển thị danh sách mã lớp.'}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 3: Coordinators */}
              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      NGƯỜI PHỤ TRÁCH{' '}
                      {selectedCoordinators.length > 0 ? `(${selectedCoordinators.length})` : ''}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCoordinatorModalOpen(true)}
                      className="h-7.5 border-slate-300 px-2.5 text-xs font-semibold text-[#002b6b] hover:bg-slate-50"
                    >
                      <UserPlus className="mr-1 size-3.5" />
                      {selectedCoordinators.length > 0 ? 'Thay đổi' : '+ Phân công'}
                    </Button>
                  </div>

                  {selectedCoordinators.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedCoordinators.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50 py-1 pr-2.5 pl-1.5 text-xs font-medium text-slate-800 shadow-2xs"
                        >
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#002b6b] text-[10px] font-bold text-white">
                            {c.name.charAt(0)}
                          </span>
                          <span className="max-w-[150px] truncate" title={c.name}>
                            {c.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAssignedCoordinatorIds((prev) => prev.filter((id) => id !== c.id))
                            }
                            title="Xóa người phụ trách này"
                            className="cursor-pointer rounded-full p-0.5 text-slate-400 transition-colors hover:bg-rose-100 hover:text-rose-600"
                          >
                            <X className="size-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-400 sm:text-sm">
                      <span className="flex items-center gap-2">
                        <Users className="size-4 text-slate-400" />
                        Chưa phân công cán bộ phụ trách
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-200/80 pt-4 sm:flex-row sm:items-center sm:justify-end">
            {error && (
              <p
                role="alert"
                className="self-center text-xs font-medium text-rose-600 sm:mr-auto sm:text-sm"
              >
                {error}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/programs" />}
              disabled={mutation.isPending}
              className="h-10 px-5 text-sm font-semibold text-slate-700"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="h-10 bg-[#002b6b] px-6 text-sm font-semibold text-white hover:bg-[#1a428a]"
            >
              {mutation.isPending && <LoaderCircle className="mr-2 size-4 animate-spin" />}
              Tạo chương trình
            </Button>
          </div>
        </form>
      </div>

      {/* Warning Modal Before Submit if suggestions unresolved */}
      <ConfirmationModal
        isOpen={isConfirmSaveModalOpen}
        onClose={() => setIsConfirmSaveModalOpen(false)}
        onConfirm={() => {
          setIsConfirmSaveModalOpen(false);
          void handleSubmit({ preventDefault: () => {} } as React.FormEvent<HTMLFormElement>, true);
        }}
        isLoading={mutation.isPending}
        variant="warning"
        title="Lưu ý đồng bộ thông tin"
        description="Một số thông tin tên, mã hoặc lớp học chưa đồng bộ theo khóa tuyển sinh KSTN. Bạn có muốn tiếp tục tạo chương trình mà không áp dụng gợi ý?"
        confirmText="Vẫn tạo chương trình"
        cancelText="Quay lại chỉnh sửa"
        maxWidth="md"
      >
        <div className="mt-3.5 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs text-slate-700">
          <div className="font-semibold text-slate-800">Chi tiết các mục chưa đồng bộ:</div>
          <ul className="space-y-2.5">
            {suggestions.suggestedName && suggestions.suggestedName !== name.trim() && (
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div>
                  <span className="text-slate-600">Tên chương trình: </span>
                  <strong className="text-slate-900">{name || '(Chưa nhập)'}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-semibold text-slate-700">
                      {suggestions.suggestedName}
                    </strong>
                  </div>
                </div>
              </li>
            )}
            {suggestions.suggestedCode &&
              suggestions.suggestedCode !== code.trim().toUpperCase() && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Mã chương trình: </span>
                    <strong className="font-mono text-slate-900">{code || '(Chưa có)'}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                      <strong className="font-mono font-semibold text-slate-700">
                        {suggestions.suggestedCode}
                      </strong>
                    </div>
                  </div>
                </li>
              )}
            {suggestions.suggestedCohort &&
              suggestions.suggestedCohort !== entryCohortNumber.trim() && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Khóa áp dụng: </span>
                    <strong className="text-slate-900">K{entryCohortNumber}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý:{' '}
                      <strong className="font-semibold text-slate-700">
                        K{suggestions.suggestedCohort}
                      </strong>
                    </div>
                  </div>
                </li>
              )}
            {isClassCodesCustomized &&
              effectiveClassCodes.some(
                (c, i) => suggestedClassCodes[i] && c !== suggestedClassCodes[i],
              ) && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Mã lớp học: </span>
                    <strong className="text-slate-900">
                      {
                        effectiveClassCodes.filter(
                          (c, i) => suggestedClassCodes[i] && c !== suggestedClassCodes[i],
                        ).length
                      }{' '}
                      lớp
                    </strong>{' '}
                    chưa đồng bộ theo khóa K{suggestions.targetCohort}
                  </div>
                </li>
              )}
          </ul>

          <div className="border-t border-slate-200/80 pt-3">
            <button
              type="button"
              onClick={async () => {
                setIsConfirmSaveModalOpen(false);
                const finalName = (suggestions.suggestedName || name).trim();
                const finalCode = (suggestions.suggestedCode || code).trim().toUpperCase();
                const finalCohort = (suggestions.suggestedCohort || entryCohortNumber).trim();
                const finalClasses = suggestedClassCodes.length
                  ? suggestedClassCodes
                  : effectiveClassCodes;

                if (suggestions.suggestedName) {
                  setName(suggestions.suggestedName);
                }
                if (suggestions.suggestedCode) {
                  setCustomCode(suggestions.suggestedCode);
                }
                if (suggestions.suggestedCohort) {
                  setEntryCohortNumber(suggestions.suggestedCohort);
                }
                handleResetClassCodes();

                await handleSubmit(
                  { preventDefault: () => {} } as React.FormEvent<HTMLFormElement>,
                  true,
                  {
                    name: finalName,
                    code: finalCode,
                    entryCohortNumber: finalCohort,
                    classCodes: finalClasses,
                  },
                );
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#002b6b] shadow-2xs transition-colors hover:bg-slate-50"
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              Đồng bộ tất cả & Tạo ngay
            </button>
          </div>
        </div>
      </ConfirmationModal>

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
