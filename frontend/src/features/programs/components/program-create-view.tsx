'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ExternalLink,
  Lightbulb,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { FormSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { SimpleTooltip } from '@/components/ui/tooltip';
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
  const [classCount, setClassCount] = useState<number>(2);
  const [customClasses, setCustomClasses] = useState<Array<{ code: string; capacity: string }>>([]);
  const [isClassCodesCustomized, setIsClassCodesCustomized] = useState(false);
  const [assignedCoordinatorIds, setAssignedCoordinatorIds] = useState<string[]>([]);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [isConfirmSaveModalOpen, setIsConfirmSaveModalOpen] = useState(false);
  const [editingClassIndex, setEditingClassIndex] = useState<number | null>(null);
  const [tempClassCode, setTempClassCode] = useState('');
  const [tempClassCapacity, setTempClassCapacity] = useState('30');
  const [error, setError] = useState<string | null>(null);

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
    if (classCount < 1 || classCount > 26) {
      return [];
    }
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      return [];
    }
    return Array.from({ length: classCount }, (_, i) =>
      generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
    );
  }, [classCount, effectiveClassCodePrefix, effectiveCohortNumber]);

  const effectiveClasses = useMemo(() => {
    if (classCount < 1 || classCount > 26) {
      return [];
    }
    return Array.from({ length: classCount }, (_, i) => {
      const customClass = customClasses[i];
      return {
        code:
          isClassCodesCustomized && customClass?.code
            ? customClass.code
            : generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
        capacity: customClass?.capacity ?? '30',
      };
    });
  }, [
    isClassCodesCustomized,
    customClasses,
    classCount,
    effectiveClassCodePrefix,
    effectiveCohortNumber,
  ]);

  const handleFormatClassCodes = (silent = false) => {
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      if (!silent) {
        notification.warning('Vui lòng chọn ngành và khóa áp dụng trước khi format mã lớp.');
      }
      return;
    }
    setIsClassCodesCustomized(false);
    setCustomClasses(
      Array.from({ length: classCount }, (_, i) => ({
        code: generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
        capacity: effectiveClasses[i]?.capacity ?? '30',
      })),
    );
    setError(null);
    if (!silent) {
      notification.success('Đã format lại mã lớp theo chuẩn ngành và khóa.');
    }
  };

  const handleResetClassCodes = () => {
    handleFormatClassCodes(true);
  };

  const handleAddClass = () => {
    if (effectiveClasses.length >= 26) {
      notification.warning('Tối đa 26 lớp học trong một chương trình.');
      return;
    }
    const nextCount = effectiveClasses.length + 1;
    setClassCount(nextCount);
    if (isClassCodesCustomized) {
      setCustomClasses((prev) => [
        ...prev,
        {
          code: generateDefaultClassCode(
            effectiveClassCodePrefix,
            effectiveCohortNumber,
            effectiveClasses.length,
          ),
          capacity: '30',
        },
      ]);
    }
    setError(null);
  };

  const handleRemoveClass = (indexToRemove: number) => {
    if (effectiveClasses.length <= 1) {
      notification.warning('Chương trình cần có ít nhất 1 lớp học.');
      return;
    }
    const nextClasses = effectiveClasses.filter((_, i) => i !== indexToRemove);
    setCustomClasses(nextClasses);
    setClassCount(nextClasses.length);
    setIsClassCodesCustomized(true);
    setError(null);
  };

  const handleOpenEditClass = (index: number) => {
    setEditingClassIndex(index);
    setTempClassCode(effectiveClasses[index]?.code || '');
    setTempClassCapacity(effectiveClasses[index]?.capacity || '30');
  };

  const handleSaveEditClass = () => {
    if (editingClassIndex === null) {
      return;
    }
    const normalized = tempClassCode.trim().toUpperCase().replace(/\s+/g, '_');
    if (!normalized) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }
    const cap = Number(tempClassCapacity);
    if (!Number.isInteger(cap) || cap < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }

    const nextClasses = effectiveClasses.map((item, idx) => {
      if (idx === editingClassIndex) {
        return {
          code: normalized,
          capacity: String(cap),
        };
      }
      return item;
    });

    setCustomClasses(nextClasses);
    setIsClassCodesCustomized(true);
    setEditingClassIndex(null);
    setError(null);
    notification.success('Đã cập nhật thông tin lớp.');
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

  const numStudents = effectiveClasses.reduce(
    (total, { capacity }) => total + (Number(capacity) || 0),
    0,
  );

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

    if (!effectiveClasses.length || effectiveClasses.length > 26) {
      setError('Chương trình cần có từ 1 đến 26 lớp học.');
      return false;
    }
    if (!effectiveClasses.length) {
      setError('Chưa có danh sách mã lớp. Vui lòng kiểm tra lại ngành và khóa tuyển sinh.');
      return false;
    }
    const CLASS_CODE_PATTERN = /^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/;
    for (let i = 0; i < effectiveClasses.length; i++) {
      const classCode = effectiveClasses[i]?.code.trim();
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
      const capacity = Number(effectiveClasses[i]?.capacity);
      if (!effectiveClasses[i]?.capacity.trim() || !Number.isInteger(capacity) || capacity < 1) {
        setError(`Sĩ số lớp thứ ${i + 1} phải là số nguyên dương.`);
        return false;
      }
    }
    const normalizedClassCodes = effectiveClasses.map(({ code }) => code.trim().toUpperCase());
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
      classes?: Array<{ code: string; capacity: string }>;
    },
  ) {
    event.preventDefault();
    setError(null);

    const targetName = (overrides?.name ?? name).trim();
    const targetCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = overrides?.classes ?? effectiveClasses;

    if (!validateBusinessRules()) {
      return;
    }

    if (!skipSuggestionCheck) {
      const mismatchedClassesCount = isClassCodesCustomized
        ? targetClassesList.filter(
            ({ code: classCode }, i) =>
              suggestedClassCodes[i] && classCode !== suggestedClassCodes[i],
          ).length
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
        classes: targetClassesList.map(({ code: classCode, capacity }) => ({
          code: classCode.trim().toUpperCase(),
          capacity: Number(capacity),
        })),
        code: targetCode,
        description: description.trim(),
        entryCohortCode: `K${targetCohort}`,
        majorCode,
        name: targetName,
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
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-3 transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
          <FormSkeleton />
        </div>
      </main>
    );
  }

  if (!options) {
    return (
      <main className="bg-bg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-3 transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
          <p className="text-danger p-6 text-sm">{getApiErrorMessage(optionsQuery.error)}</p>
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
    <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl sm:size-10">
              <Plus className="size-4.5 sm:size-5" />
            </div>
            <div>
              <h1 className="text-accent text-lg font-bold tracking-tight sm:text-2xl">
                Tạo chương trình
              </h1>
            </div>
          </div>
          <BackButton fallbackUrl="/dashboard/programs" />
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
                        className={`h-10 text-sm font-normal transition-colors ${
                          suggestions.suggestedName && suggestions.suggestedName !== name
                            ? 'focus:border-accent border-slate-300 bg-amber-50/20 pr-9 focus:bg-white'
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
                              className="text-accent shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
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
                        <InputAddon className="text-sm font-normal text-slate-600">K</InputAddon>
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
                          className={`h-10 text-sm font-normal ${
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
                                className="text-accent shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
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
                        className={`h-10 font-mono text-sm font-normal tracking-wider transition-colors ${
                          suggestions.suggestedCode && suggestions.suggestedCode !== code
                            ? 'focus:border-accent border-slate-300 bg-amber-50/20 focus:bg-white'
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
                            className="hover:text-accent p-1 text-slate-400 transition-colors"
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
                                className="text-accent shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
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
                  {numStudents > 0 && (
                    <div className="text-accent flex items-center gap-2.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-medium sm:text-sm">
                      <Users className="text-accent size-4 shrink-0" />
                      <span>
                        Chỉ tiêu dự kiến:{' '}
                        <strong className="font-bold">{numStudents} sinh viên</strong>
                      </span>
                    </div>
                  )}

                  {/* Class List */}
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                          DANH SÁCH LỚP HỌC ({effectiveClasses.length})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <SimpleTooltip
                          content="Tự động chuẩn hóa lại mã các lớp theo ngành và khóa"
                          side="top"
                        >
                          <button
                            type="button"
                            onClick={() => handleFormatClassCodes()}
                            aria-label="Chuẩn hóa lại mã các lớp"
                            className="hover:text-accent flex size-7.5 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                          >
                            <RefreshCw className="size-3.5" />
                          </button>
                        </SimpleTooltip>
                        <SimpleTooltip
                          content={
                            effectiveClasses.length >= 26 ? 'Tối đa 26 lớp học' : 'Thêm lớp học mới'
                          }
                          side="top"
                        >
                          <button
                            type="button"
                            onClick={handleAddClass}
                            disabled={effectiveClasses.length >= 26}
                            aria-label="Thêm lớp học mới"
                            className="bg-accent hover:bg-accent-strong flex size-7.5 items-center justify-center rounded-lg text-white shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Plus className="size-4" />
                          </button>
                        </SimpleTooltip>
                      </div>
                    </div>

                    {effectiveClasses.length > 0 ? (
                      <div className="flex max-h-[175px] min-h-[108px] flex-col gap-2 overflow-y-auto pr-1">
                        {effectiveClasses.map(({ code: classCode, capacity }, index) => {
                          const hasMismatch = Boolean(
                            suggestedClassCodes[index] && classCode !== suggestedClassCodes[index],
                          );
                          return (
                            <div
                              key={index}
                              className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                hasMismatch
                                  ? 'border-slate-300 bg-amber-50/25'
                                  : 'border-slate-200/80 bg-slate-50/60'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-accent font-mono text-xs font-bold">
                                    {classCode || (
                                      <span className="font-sans text-[11px] font-normal text-slate-400 italic">
                                        Lớp {index + 1}: Tự sinh khi chọn ngành
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-600">
                                  Sĩ số: <strong className="text-slate-800">0/{capacity} SV</strong>
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <SimpleTooltip content="Chỉnh sửa mã lớp và sĩ số" side="top">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditClass(index)}
                                    aria-label="Chỉnh sửa mã lớp và sĩ số"
                                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800"
                                  >
                                    <Pencil className="size-3.5" />
                                  </button>
                                </SimpleTooltip>
                                <SimpleTooltip
                                  content={
                                    effectiveClasses.length <= 1
                                      ? 'Chương trình cần có ít nhất 1 lớp học'
                                      : `Xóa lớp ${index + 1}`
                                  }
                                  side="top"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveClass(index)}
                                    disabled={effectiveClasses.length <= 1}
                                    aria-label={`Xóa lớp ${index + 1}`}
                                    className={`rounded p-1 transition-colors ${
                                      effectiveClasses.length <= 1
                                        ? 'cursor-not-allowed text-slate-300'
                                        : 'text-rose-500 hover:bg-rose-100 hover:text-rose-700'
                                    }`}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </SimpleTooltip>
                                <SimpleTooltip
                                  content="Danh sách sinh viên (khả dụng sau khi tạo chương trình)"
                                  side="top"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      notification.info(
                                        'Danh sách sinh viên sẽ khả dụng sau khi chương trình được tạo thành công.',
                                      )
                                    }
                                    aria-label="Danh sách sinh viên"
                                    className="border-accent/30 text-accent hover:bg-accent flex items-center gap-1 rounded border bg-white px-2 py-1 text-[11px] font-semibold hover:text-white"
                                  >
                                    <ExternalLink className="size-3" /> SV
                                  </button>
                                </SimpleTooltip>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex h-[108px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
                        {!selectedMajor
                          ? 'Vui lòng chọn ngành để hiển thị lớp học.'
                          : 'Chưa có lớp nào. Nhấn "+ Thêm lớp" để tạo lớp học.'}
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
                      className="text-accent h-7.5 border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50"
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
                          <span className="bg-accent flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white">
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
              className="bg-accent hover:bg-accent-strong h-10 px-6 text-sm font-semibold text-white"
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
              effectiveClasses.some(
                ({ code: classCode }, i) =>
                  suggestedClassCodes[i] && classCode !== suggestedClassCodes[i],
              ) && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Mã lớp học: </span>
                    <strong className="text-slate-900">
                      {
                        effectiveClasses.filter(
                          ({ code: classCode }, i) =>
                            suggestedClassCodes[i] && classCode !== suggestedClassCodes[i],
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
                const finalClasses = effectiveClasses.map((classItem, index) => ({
                  ...classItem,
                  code: suggestedClassCodes[index] ?? classItem.code,
                }));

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
                    classes: finalClasses,
                  },
                );
              }}
              className="text-accent inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold shadow-2xs transition-colors hover:bg-slate-50"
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

      {/* Edit Class Modal */}
      {editingClassIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                Chỉnh sửa thông tin lớp {editingClassIndex + 1}
              </h3>
              <button
                type="button"
                onClick={() => setEditingClassIndex(null)}
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <FormField label="MÃ LỚP" required>
                  <Input
                    value={tempClassCode}
                    onChange={(e) =>
                      setTempClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))
                    }
                    placeholder="Ví dụ: DHKTPM21AKSTN"
                    className="font-mono text-xs uppercase sm:text-sm"
                    autoFocus
                  />
                </FormField>
                {suggestedClassCodes[editingClassIndex] &&
                  tempClassCode !== suggestedClassCodes[editingClassIndex] && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-800">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                        <span className="truncate">
                          Gợi ý:{' '}
                          <strong className="font-mono font-semibold">
                            {suggestedClassCodes[editingClassIndex]}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTempClassCode(suggestedClassCodes[editingClassIndex])}
                        className="text-accent shrink-0 rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-100"
                      >
                        Áp dụng
                      </button>
                    </div>
                  )}
              </div>

              <div>
                <FormField label="SĨ SỐ TỐI ĐA" required>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={tempClassCapacity}
                    onChange={(e) => setTempClassCapacity(e.target.value)}
                    placeholder="30"
                    className="text-xs sm:text-sm"
                  />
                </FormField>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingClassIndex(null)}
                className="h-9 text-xs sm:text-sm"
              >
                Hủy
              </Button>
              <Button
                type="button"
                onClick={handleSaveEditClass}
                className="bg-accent hover:bg-accent-strong h-9 text-xs text-white sm:text-sm"
              >
                Lưu thay đổi
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
