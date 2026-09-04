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
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SelectionCard } from '@/components/ui/selection-card';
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

const STEPS = [
  { id: 1 as const, title: 'Thông tin cơ bản' },
  { id: 2 as const, title: 'Lựa chọn tiêu chí' },
  { id: 3 as const, title: 'Quy mô & Phân công' },
  { id: 4 as const, title: 'Xác nhận thông tin' },
] as const;

function getEffectiveTemplateKind(
  version: ScoringRuleSetVersionOption,
): 'ADMISSION' | 'PROMOTION' | 'COMPLETION' {
  if (version.templateKind) {
    return version.templateKind;
  }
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

function getVersionKindLabel(version: ScoringRuleSetVersionOption) {
  const kind = getEffectiveTemplateKind(version);
  if (kind === 'ADMISSION') {
    return 'Xét tuyển';
  }
  if (kind === 'PROMOTION') {
    return 'Xét học tiếp';
  }
  return 'Hoàn thành';
}

function getStepCircleClass(currentStep: number, stepId: number) {
  if (currentStep > stepId) {
    return 'bg-[#002b6b] text-white shadow-xs';
  }
  if (currentStep === stepId) {
    return 'bg-[#002b6b] text-white shadow-md ring-4 ring-[#d9e2ff]';
  }
  return 'border-2 border-[#c4c6d2] bg-white text-[#747782]';
}

function CriteriaVersionList({
  versions,
  emptyText,
}: {
  versions: ScoringRuleSetVersionOption[];
  emptyText?: string;
}) {
  if (!versions.length) {
    return (
      <div className="mt-3 rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-3.5 text-center text-xs text-[#747782]">
        {emptyText || 'Chưa chọn bộ tiêu chí nào.'}
      </div>
    );
  }
  return (
    <ul className="mt-3 space-y-2">
      {versions.map((v) => (
        <li
          key={v.id}
          className="flex items-center justify-between rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-2.5 text-xs transition-colors hover:bg-[#edf3ff]"
        >
          <div className="min-w-0 flex-1 pr-2">
            <p className="truncate font-semibold text-[#002b6b]">{v.name}</p>
            <p className="mt-0.5 text-[11px] text-[#434651]">
              Phiên bản {v.versionNumber} · {v.criterionCount} tiêu chí
              {v.managingDepartment ? ` · ${v.managingDepartment}` : ''}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[#d9e2ff] px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]">
            {getVersionKindLabel(v)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StepActions({
  onBack,
  onNext,
  nextLabel = 'Tiếp tục',
  isPending = false,
  error,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  isPending?: boolean;
  error?: string | null;
}) {
  return (
    <div className="mt-6 border-t border-[#e0e3e6]/80 pt-5">
      {error && (
        <p role="alert" className="mb-3 text-right text-sm text-[#ba1a1a]">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onBack ? (
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={isPending}
            className="h-10"
          >
            <ArrowLeft className="mr-2 size-4" />
            Quay lại
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            nativeButton={false}
            render={<Link href="/dashboard/programs" />}
            className="h-10"
          >
            Hủy
          </Button>
        )}
        <Button
          type="button"
          disabled={isPending}
          onClick={(e) => {
            e.preventDefault();
            onNext();
          }}
          className="h-10 cursor-pointer bg-[#002b6b] px-5 font-semibold text-white hover:bg-[#1a428a]"
        >
          {isPending && <LoaderCircle className="mr-2 size-4 animate-spin" />}
          {nextLabel}
          {!isPending && nextLabel === 'Tiếp tục' && <ArrowRight className="ml-2 size-4" />}
        </Button>
      </div>
    </div>
  );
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

  if (!isOpen) {
    return null;
  }

  const term = searchTerm.toLowerCase().trim();
  const filtered = coordinators.filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.institutionalCode?.toLowerCase().includes(term) ||
      c.email?.toLowerCase().includes(term),
  );

  const toggleSelect = (id: string) => {
    setTempSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    const allFilteredIds = filtered.map((c) => c.id);
    const isAllSelected = allFilteredIds.every((id) => tempSelected.includes(id));
    setTempSelected((prev) =>
      isAllSelected
        ? prev.filter((id) => !allFilteredIds.includes(id))
        : Array.from(new Set([...prev, ...allFilteredIds])),
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
      >
        <div className="flex items-center justify-between border-b border-[#e0e3e6] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 pr-2 sm:gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#d9e2ff] text-[#002b6b] sm:size-10">
              <Users className="size-4.5 sm:size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#191c1e] sm:text-base">
                Chọn người phụ trách chương trình
              </h3>
              <p className="truncate text-xs text-[#747782]">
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
            {filtered.length > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSelectAll}
                className="h-9 w-full shrink-0 text-xs font-semibold sm:w-auto"
              >
                {filtered.every((c) => tempSelected.includes(c.id))
                  ? 'Bỏ chọn tất cả'
                  : 'Chọn tất cả'}
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {filtered.length > 0 ? (
            <div className="grid gap-2 sm:gap-2.5">
              {filtered.map((coordinator) => {
                const isSelected = tempSelected.includes(coordinator.id);
                return (
                  <div
                    key={coordinator.id}
                    onClick={() => toggleSelect(coordinator.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-all sm:p-3.5 ${
                      isSelected
                        ? 'border-[#002b6b] bg-[#f4f7ff] shadow-xs'
                        : 'border-[#e0e3e6] bg-white hover:border-[#c4c6d2] hover:bg-[#fbfcfe]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        aria-label={`Chọn ${coordinator.name}`}
                        className="size-4.5 shrink-0 rounded border-[#c4c6d2] text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="truncate text-sm font-bold text-[#191c1e]">
                            {coordinator.name}
                          </span>
                          {coordinator.institutionalCode && (
                            <span className="shrink-0 rounded bg-[#e0e3e6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#434651]">
                              {coordinator.institutionalCode}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#747782]">
                          {coordinator.email}
                        </p>
                      </div>
                    </div>
                    {Boolean(coordinator.assignedPrograms?.length) && (
                      <div className="hidden shrink-0 text-right sm:block">
                        <span className="rounded-full bg-[#e8edff] px-2 py-0.5 text-[10px] font-medium text-[#002b6b]">
                          {coordinator.assignedPrograms.length} CT đang quản lý
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c4c6d2] p-6 text-center sm:p-8">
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

        <div className="flex flex-col-reverse gap-3 border-t border-[#e0e3e6] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <p className="text-center text-xs font-semibold text-[#434651] sm:text-left">
            Đã chọn: <span className="font-bold text-[#002b6b]">{tempSelected.length}</span> người
            phụ trách
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 flex-1 px-3 text-xs sm:flex-none"
            >
              Hủy
            </Button>
            <Button
              type="button"
              onClick={() => {
                onSave(tempSelected);
                onClose();
              }}
              className="h-9 flex-1 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a] sm:flex-none"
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
  const { user, canCreate } = useRbac();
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
  const [customClassCodes, setCustomClassCodes] = useState<string[]>([]);
  const [isClassCodesCustomized, setIsClassCodesCustomized] = useState(false);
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
    if (facultyCode) {
      return facultyCode;
    }
    if (!options?.faculties?.length) {
      return '';
    }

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
    if (!options?.majors) {
      return [];
    }
    if (!effectiveFacultyCode) {
      return options.majors;
    }
    return options.majors.filter((major) => major.facultyCode === effectiveFacultyCode);
  }, [options?.majors, effectiveFacultyCode]);

  const selectedMajor = useMemo(
    () => options?.majors.find((m) => m.code === majorCode),
    [options?.majors, majorCode],
  );

  const selectedMajorName = selectedMajor?.name || majorCode || '';
  const effectiveClassCodePrefix = useMemo(
    () => selectedMajor?.classCodePrefix || deriveClassCodePrefix(selectedMajor?.name),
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

  // Auto-generate program code e.g. FIT_SE_K18
  useEffect(() => {
    if (!isCodeCustomized) {
      setCode(
        effectiveFacultyCode && majorCode && entryCohortNumber
          ? `${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`
          : '',
      );
    }
  }, [effectiveFacultyCode, majorCode, entryCohortNumber, isCodeCustomized]);

  const scoringRuleSetVersions = options?.scoringRuleSetVersions;
  const applicableVersions = useMemo(() => {
    if (!scoringRuleSetVersions) {
      return [];
    }
    if (!effectiveFacultyCode) {
      return scoringRuleSetVersions;
    }

    const facultyNameLower = selectedFaculty?.name.toLowerCase();
    const facultyCodeLower = effectiveFacultyCode.toLowerCase();

    return scoringRuleSetVersions.filter((version) => {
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
          return version.publicationScope === 'SECTOR' && version.majorCode
            ? !majorCode || version.majorCode === majorCode
            : true;
        }
        return false;
      }

      return !version.majorCode || !majorCode || version.majorCode === majorCode;
    });
  }, [scoringRuleSetVersions, effectiveFacultyCode, selectedFaculty?.name, majorCode]);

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

  const numClasses = Number(targetClasses) || 0;
  const avgStudentsPerClass = Number(targetStudentsPerClass) || 0;
  const numStudents = numClasses * avgStudentsPerClass;

  const toggleVersion = (id: string) =>
    setVersionIds((curr) => (curr.includes(id) ? curr.filter((v) => v !== id) : [...curr, id]));

  const resetToAutoCode = () => {
    setIsCodeCustomized(false);
    setCode(
      effectiveFacultyCode && majorCode && entryCohortNumber
        ? `${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`
        : '',
    );
    if (fieldErrors.code) {
      setFieldErrors((prev) => ({ ...prev, code: false }));
    }
  };

  function validateStep1(): boolean {
    const errs: typeof fieldErrors = {};
    let msg: string | null = null;
    let focusEl: { focus: () => void } | null = null;

    if (!name.trim()) {
      errs.name = true;
      msg = 'Vui lòng nhập tên chương trình.';
      focusEl = nameInputRef.current;
    } else if (!effectiveFacultyCode) {
      errs.facultyCode = true;
      msg = 'Vui lòng chọn khoa / đơn vị quản lý.';
      focusEl = facultySelectRef.current;
    } else if (!majorCode) {
      errs.majorCode = true;
      msg = 'Vui lòng chọn ngành áp dụng.';
      focusEl = majorSelectRef.current;
    } else if (!/^[1-9][0-9]*$/.test(entryCohortNumber)) {
      errs.entryCohortNumber = true;
      msg = 'Vui lòng nhập khóa áp dụng hợp lệ.';
      focusEl = cohortInputRef.current;
    } else {
      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) {
        errs.code = true;
        msg = 'Vui lòng nhập mã chương trình.';
        focusEl = codeInputRef.current;
      } else if (options?.existingCodes?.some((c) => c.toUpperCase() === normalizedCode)) {
        errs.code = true;
        msg = `Mã chương trình "${normalizedCode}" đã tồn tại trên hệ thống.`;
        focusEl = codeInputRef.current;
      }
    }

    setFieldErrors(errs);
    setError(msg);
    if (focusEl) {
      setTimeout(() => focusEl?.focus(), 0);
    }
    return !msg;
  }

  function validateStep2(): boolean {
    const hasAdmission = versionIds.some((id) => admissionVersions.some((v) => v.id === id));
    if (!hasAdmission) {
      setError('Vui lòng chọn ít nhất một bộ tiêu chí xét tuyển (bắt buộc).');
      return false;
    }
    setError(null);
    return true;
  }

  function validateStep3(): boolean {
    const num = Number(targetClasses);
    if (!Number.isInteger(num) || num < 1 || num > 26) {
      setError('Số lớp học phải là số nguyên từ 1 đến 26.');
      return false;
    }
    const perClass = Number(targetStudentsPerClass);
    if (!Number.isInteger(perClass) || perClass < 1) {
      setError('Số sinh viên mỗi lớp phải là số nguyên dương.');
      return false;
    }
    if (!effectiveClassCodes.length) {
      setError(
        'Chưa có danh sách mã lớp. Vui lòng kiểm tra lại ngành và khóa tuyển sinh ở Bước 1.',
      );
      return false;
    }
    const CLASS_CODE_PATTERN = /^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/;
    for (let i = 0; i < effectiveClassCodes.length; i++) {
      const code = effectiveClassCodes[i]?.trim();
      if (!code || code.length < 2 || code.length > 50 || !CLASS_CODE_PATTERN.test(code)) {
        setError(
          `Mã lớp thứ ${i + 1} ("${code || ''}") không hợp lệ. Chỉ gồm chữ in hoa, số, dấu gạch dưới và gạch nối (2-50 ký tự).`,
        );
        return false;
      }
    }
    const uniqueSet = new Set(effectiveClassCodes.map((c) => c.trim().toUpperCase()));
    if (uniqueSet.size !== effectiveClassCodes.length) {
      setError('Mã các lớp học không được trùng nhau.');
      return false;
    }
    setError(null);
    return true;
  }

  function handleGoToStep(step: 1 | 2 | 3 | 4) {
    if (step === currentStep) {
      return;
    }
    if (step > currentStep) {
      if (currentStep === 1 && !validateStep1()) {
        return;
      }
      if (currentStep === 2 && !validateStep2()) {
        return;
      }
      if (currentStep === 3 && !validateStep3()) {
        return;
      }
      if (currentStep === 1 && step >= 3 && !validateStep2()) {
        setCurrentStep(2);
        return;
      }
      if (step === 4 && (!validateStep1() || !validateStep2() || !validateStep3())) {
        return;
      }
    }
    setError(null);
    setCurrentStep(step);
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
    if (!validateStep3()) {
      setCurrentStep(3);
      return;
    }

    try {
      await mutation.mutateAsync({
        classes: effectiveClassCodes.map((c) => ({ code: c.trim().toUpperCase() })),
        code: code.trim().toUpperCase(),
        description: description.trim(),
        entryCohortCode: `K${entryCohortNumber}`,
        majorCode,
        name: name.trim(),
        scoringRuleSetVersionIds: versionIds,
        studentsPerClass: Number(targetStudentsPerClass),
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

  if (optionsQuery.isPending) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
          <FormSkeleton />
        </div>
      </main>
    );
  }

  if (!options) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-12 transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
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

  const criteriaCategories = [
    {
      title: '1. TIÊU CHÍ XÉT TUYỂN',
      badge: 'Bắt buộc',
      badgeClass: 'bg-[#ba1a1a]/10 text-[#ba1a1a]',
      versions: admissionVersions,
      emptyMessage: `Chưa có bộ tiêu chí xét tuyển nào khả dụng cho ${selectedFaculty?.name || 'khoa này'}.`,
      emptySubtext: 'Vui lòng tạo và công bố bộ tiêu chí xét tuyển trước khi tạo chương trình.',
      showCreateButton: true,
    },
    {
      title: '2. TIÊU CHÍ XÉT HỌC TIẾP',
      badge: 'Có thể bổ sung sau',
      badgeClass: 'bg-[#747782]/10 text-[#434651]',
      versions: promotionVersions,
      emptyMessage: 'Chưa có bộ tiêu chí xét học tiếp (có thể gắn sau khi tạo chương trình).',
      emptySubtext: null,
      showCreateButton: false,
    },
    {
      title: '3. TIÊU CHÍ HOÀN THÀNH CHƯƠNG TRÌNH',
      badge: 'Có thể bổ sung sau',
      badgeClass: 'bg-[#747782]/10 text-[#434651]',
      versions: completionVersions,
      emptyMessage:
        'Chưa có bộ tiêu chí hoàn thành chương trình (có thể gắn sau khi tạo chương trình).',
      emptySubtext: null,
      showCreateButton: false,
    },
  ];

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] leading-9 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Tạo chương trình
          </h1>
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/programs" />}
            variant="outline"
            className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs hover:bg-[#002b6b]/5"
          >
            <ArrowLeft className="mr-2 size-4" />
            Quay lại danh sách
          </Button>
        </div>

        {/* Stepper Bar */}
        <nav
          aria-label="Các bước tạo chương trình"
          className="no-scrollbar mt-6 overflow-x-auto rounded-xl border border-[#c4c6d2]/60 bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-4 md:p-5"
        >
          <ol className="flex min-w-max items-center justify-between gap-1 sm:min-w-0 sm:justify-center sm:gap-3 md:gap-6">
            {STEPS.map(({ id, title }, idx) => (
              <li key={id} className="flex shrink-0 items-center">
                {idx > 0 && (
                  <ArrowRight
                    className={`mr-2 size-3 sm:mr-4 sm:size-4 ${
                      currentStep > id - 1 ? 'text-[#002b6b]' : 'text-[#c4c6d2]'
                    }`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleGoToStep(id)}
                  className="group flex cursor-pointer items-center gap-1.5 rounded-lg text-left focus:outline-none sm:gap-2"
                >
                  <div
                    className={`flex size-7.5 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all sm:size-9 sm:text-sm ${getStepCircleClass(
                      currentStep,
                      id,
                    )}`}
                  >
                    {currentStep > id ? <Check className="size-3.5 sm:size-4" /> : id}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[10px] font-bold tracking-wider uppercase sm:text-xs ${
                        currentStep === id ? 'text-[#002b6b]' : 'text-[#747782]'
                      }`}
                    >
                      Bước {id}
                    </p>
                    <p
                      className={`hidden truncate text-xs font-semibold sm:text-sm md:block ${
                        currentStep === id ? 'text-[#191c1e]' : 'text-[#434651]'
                      }`}
                    >
                      {title}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* Form or Review Card */}
        {currentStep <= 3 ? (
          <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Form Column */}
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
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors.name) {
                            setFieldErrors((prev) => ({ ...prev, name: false }));
                          }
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
                          if (fieldErrors.facultyCode) {
                            setFieldErrors((prev) => ({ ...prev, facultyCode: false }));
                          }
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
                        onChange={(e) => {
                          setMajorCode(e.target.value);
                          if (fieldErrors.majorCode) {
                            setFieldErrors((prev) => ({ ...prev, majorCode: false }));
                          }
                        }}
                        disabled={!effectiveFacultyCode || availableMajors.length === 0}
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
                      <InputGroup error={fieldErrors.entryCohortNumber}>
                        <InputAddon>K</InputAddon>
                        <InputGroupInput
                          ref={cohortInputRef}
                          required
                          type="number"
                          min="1"
                          value={entryCohortNumber}
                          onChange={(e) => {
                            setEntryCohortNumber(e.target.value);
                            if (fieldErrors.entryCohortNumber) {
                              setFieldErrors((prev) => ({ ...prev, entryCohortNumber: false }));
                            }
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
                          onChange={(e) => {
                            setCode(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                            setIsCodeCustomized(true);
                            if (fieldErrors.code) {
                              setFieldErrors((prev) => ({ ...prev, code: false }));
                            }
                          }}
                          placeholder="Tự sinh sau khi chọn khoa và ngành"
                          className={isCodeCustomized ? 'pr-8' : ''}
                        />
                        {isCodeCustomized && (
                          <button
                            type="button"
                            onClick={resetToAutoCode}
                            title="Đặt lại mã tự động sinh (Khoa_Ngành_K)"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#747782] hover:text-[#002b6b]"
                          >
                            <RefreshCw className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </FormField>

                    <FormField label="MÔ TẢ" className="sm:col-span-2">
                      <Textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
                      />
                    </FormField>
                  </div>

                  <StepActions
                    onNext={() => {
                      if (validateStep1()) {
                        setError(null);
                        setCurrentStep(2);
                      }
                    }}
                    error={error}
                  />
                </div>
              ) : currentStep === 2 ? (
                <div>
                  <div className="border-b border-[#e0e3e6] pb-4">
                    <h2 className="text-lg font-semibold">Bước 2: Lựa chọn bộ tiêu chí</h2>
                  </div>

                  <div className="mt-6 space-y-6">
                    {criteriaCategories.map((cat, idx) => (
                      <div
                        key={cat.title}
                        className={idx > 0 ? 'border-t border-[#e0e3e6] pt-5' : ''}
                      >
                        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-semibold tracking-[0.04em] text-[#191c1e] uppercase">
                              {cat.title}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
                            >
                              {cat.badge}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            nativeButton={false}
                            render={<Link href="/dashboard/scoring" />}
                            className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                          >
                            <Plus className="mr-1.5 size-3.5" />
                            Tạo bộ tiêu chí
                          </Button>
                        </div>

                        {cat.versions.length ? (
                          <div className="grid gap-3">
                            {cat.versions.map((version) => (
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
                          <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-5 text-center">
                            <p className="text-sm font-medium text-[#191c1e]">{cat.emptyMessage}</p>
                            {cat.emptySubtext && (
                              <p className="mt-1 text-xs text-[#747782]">{cat.emptySubtext}</p>
                            )}
                            {cat.showCreateButton && (
                              <Button
                                type="button"
                                nativeButton={false}
                                render={<Link href="/dashboard/scoring" />}
                                className="mt-3 inline-flex h-8 items-center bg-[#002b6b] px-3.5 text-xs font-semibold text-white hover:bg-[#1a428a]"
                              >
                                <Plus className="mr-1.5 size-3.5" />
                                Tạo bộ tiêu chí ngay
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <StepActions
                    onBack={() => {
                      setError(null);
                      setCurrentStep(1);
                    }}
                    onNext={() => {
                      if (validateStep2()) {
                        setError(null);
                        setCurrentStep(3);
                      }
                    }}
                    error={error}
                  />
                </div>
              ) : (
                <div>
                  <div className="border-b border-[#e0e3e6] pb-4">
                    <h2 className="text-lg font-semibold">Bước 3: Quy mô & Phân công</h2>
                  </div>

                  <div className="mt-6 space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormField label="SỐ LỚP HỌC DỰ KIẾN (1–26)" required>
                        <Input
                          type="number"
                          min="1"
                          max="26"
                          value={targetClasses}
                          onChange={(e) => setTargetClasses(e.target.value)}
                          placeholder="Ví dụ: 2"
                        />
                      </FormField>

                      <FormField label="SỐ SINH VIÊN MỖI LỚP" required>
                        <Input
                          type="number"
                          min="1"
                          value={targetStudentsPerClass}
                          onChange={(e) => setTargetStudentsPerClass(e.target.value)}
                          placeholder="Ví dụ: 20"
                        />
                      </FormField>
                    </div>

                    {numStudents > 0 && numClasses > 0 && (
                      <div className="flex items-center gap-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-3.5 text-xs text-[#002b6b]">
                        <Users className="size-4 shrink-0 text-[#395ca5]" />
                        <div>
                          <p className="font-semibold">
                            Tổng quy mô tuyển sinh:{' '}
                            <span className="text-sm font-bold">{numStudents}</span> sinh viên
                          </p>
                          <p className="mt-0.5 text-[#434651]">
                            Dự kiến chia đều cho {numClasses} lớp học (~{avgStudentsPerClass} sinh
                            viên / lớp).
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Class Codes Configuration */}
                    <div className="border-t border-[#e0e3e6] pt-5">
                      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                              DANH SÁCH MÃ LỚP HỌC ({effectiveClassCodes.length})
                            </span>
                            {isClassCodesCustomized && (
                              <span className="rounded bg-[#ffdad6] px-1.5 py-0.5 text-[10px] font-semibold text-[#93000a]">
                                Đã tùy chỉnh
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[#747782]">
                            Hệ thống tự động gợi ý mã lớp theo ngành và khóa. Bạn có thể giữ nguyên
                            hoặc tùy chỉnh từng mã lớp.
                          </p>
                        </div>
                        {isClassCodesCustomized && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleResetClassCodes}
                            className="h-7 shrink-0 cursor-pointer self-start border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5 sm:self-auto"
                          >
                            <RefreshCw className="mr-1.5 size-3" />
                            Đặt lại mã gợi ý
                          </Button>
                        )}
                      </div>

                      {effectiveClassCodes.length > 0 ? (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {effectiveClassCodes.map((classCode, index) => (
                            <div
                              key={index}
                              className="flex flex-col gap-1.5 rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-3 text-xs"
                            >
                              <div className="flex items-center justify-between text-[#747782]">
                                <span className="font-semibold text-[#191c1e]">
                                  Lớp {index + 1}:{' '}
                                  <span className="text-[#002b6b]">{`Lớp ${classCode || '...'}`}</span>
                                </span>
                                <span className="font-mono text-[10px] font-bold text-[#747782]">
                                  #{String.fromCharCode(65 + index)}
                                </span>
                              </div>
                              <Input
                                value={classCode}
                                onChange={(e) => handleClassCodeChange(index, e.target.value)}
                                placeholder={`Ví dụ: ${generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, index)}`}
                                className="h-8 font-mono text-xs font-semibold tracking-wider uppercase"
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-4 text-center text-xs text-[#747782]">
                          {!selectedMajor
                            ? 'Vui lòng chọn ngành áp dụng ở Bước 1 để hiển thị danh sách lớp.'
                            : 'Nhập số lớp hợp lệ (1–26) để hiển thị danh sách mã lớp.'}
                        </div>
                      )}
                    </div>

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
                        {selectedCoordinators.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsCoordinatorModalOpen(true)}
                            className="h-8 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                          >
                            <UserPlus className="mr-1.5 size-3.5" />
                            Thay đổi danh sách ({selectedCoordinators.length})
                          </Button>
                        )}
                      </div>

                      {selectedCoordinators.length > 0 ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {selectedCoordinators.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between rounded-lg border border-[#e0e3e6] bg-white p-2.5 text-xs"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#002b6b] text-[11px] font-bold text-white">
                                  {c.name.charAt(0)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-semibold text-[#191c1e]">{c.name}</p>
                                  <p className="truncate text-[10px] text-[#747782]">
                                    {c.institutionalCode ? `${c.institutionalCode} · ` : ''}
                                    {c.email}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setAssignedCoordinatorIds((prev) =>
                                    prev.filter((id) => id !== c.id),
                                  )
                                }
                                title="Xóa người phụ trách này"
                                className="rounded p-1 text-[#747782] hover:bg-[#f1f3f9] hover:text-[#ba1a1a]"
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
                            Bạn có thể chọn một hoặc nhiều cán bộ cùng ngành để phụ trách hoặc phân
                            công sau.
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

                  <StepActions
                    onBack={() => {
                      setError(null);
                      setCurrentStep(2);
                    }}
                    onNext={() => {
                      if (validateStep3()) {
                        setError(null);
                        setCurrentStep(4);
                      }
                    }}
                    error={error}
                  />
                </div>
              )}
            </form>

            {/* Live Preview Panel */}
            <aside className="sticky top-24 rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)] lg:col-span-5">
              <div className="border-b border-[#e0e3e6] pb-4">
                <h3 className="text-lg font-semibold text-[#191c1e]">Xem trước thông tin</h3>
              </div>

              <div className="mt-5 rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-4">
                <p
                  className={`text-base font-bold sm:text-lg ${
                    name.trim() ? 'text-[#002b6b]' : 'text-[#747782] italic'
                  }`}
                >
                  {name.trim() || 'Chưa nhập tên chương trình...'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  {[`Mã: ${code.trim() || '—'}`, `Khóa K${entryCohortNumber || '—'}`].map(
                    (text) => (
                      <span
                        key={text}
                        className="inline-flex items-center rounded-md bg-white px-2.5 py-1 font-medium text-[#434651] shadow-xs ring-1 ring-[#c4c6d2]/60"
                      >
                        {text}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div className="mt-5 space-y-3.5 text-sm">
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 size-4 shrink-0 text-[#395ca5]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#747782]">Khoa / Đơn vị quản lý</p>
                    <p className="font-semibold text-[#191c1e]">
                      {selectedFaculty?.name || effectiveFacultyCode || 'Chưa chọn'}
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

                {(numStudents > 0 || numClasses > 0) && (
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
                      {effectiveClassCodes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {effectiveClassCodes.slice(0, 6).map((c, i) => (
                            <span
                              key={i}
                              className="rounded bg-[#e8edff] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#002b6b]"
                            >
                              {c}
                            </span>
                          ))}
                          {effectiveClassCodes.length > 6 && (
                            <span className="self-center text-[10px] text-[#747782]">
                              +{effectiveClassCodes.length - 6} lớp khác
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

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

              <div className="mt-6 border-t border-[#e0e3e6] pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold tracking-wider text-[#434651] uppercase">
                    Bộ tiêu chí đã chọn ({selectedVersions.length})
                  </p>
                  {selectedVersions.length > 0 && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#006e33]">
                      <CheckCircle2 className="size-3.5" />
                      Đã chọn
                    </span>
                  )}
                </div>
                <CriteriaVersionList
                  versions={selectedVersions}
                  emptyText="Chưa chọn bộ tiêu chí nào. Bạn sẽ chọn ở Bước 2."
                />
              </div>
            </aside>
          </div>
        ) : (
          /* Step 4 Review Screen */
          <div className="mt-6 rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            <div className="border-b border-[#e0e3e6] pb-4">
              <h2 className="text-lg font-semibold text-[#191c1e]">Bước 4: Xác nhận thông tin</h2>
            </div>

            <div className="mt-6 space-y-5">
              {/* Section 1: Basic Info */}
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
                    className="h-6 cursor-pointer gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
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
                      {selectedFaculty?.name || effectiveFacultyCode || '—'}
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
                    <p className="mt-0.5 text-sm font-bold text-[#191c1e]">
                      K{entryCohortNumber || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-[#747782]">Mã chương trình:</p>
                    <p className="mt-0.5 text-sm font-bold text-[#002b6b]">{code.trim() || '—'}</p>
                  </div>
                </div>

                {description.trim() && (
                  <div className="mt-3 border-t border-[#e0e3e6]/70 pt-2.5">
                    <p className="font-medium text-[#747782]">Mô tả chương trình:</p>
                    <p className="mt-0.5 leading-relaxed text-[#434651]">{description}</p>
                  </div>
                )}
              </div>

              {/* Section 2 & 3 Side by Side */}
              <div className="grid items-start gap-5 lg:grid-cols-2">
                {/* Section 2: Criteria */}
                <div className="flex min-h-full flex-col justify-between space-y-4 rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-4 text-xs">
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
                        className="h-6 cursor-pointer gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
                      >
                        <Edit3 className="size-3" />
                        Chỉnh sửa
                      </Button>
                    </div>
                    <CriteriaVersionList versions={selectedVersions} />
                  </div>

                  <div className="rounded-md border border-[#d2e1ff] bg-[#edf3ff] p-3 text-xs text-[#002b6b]">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#006e33]" />
                      <p className="leading-relaxed">
                        Chương trình sau khi tạo sẽ tự động gắn kết các tiêu chuẩn đánh giá từ các
                        bộ tiêu chí đã chọn.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 3: Quota & Coordinators */}
                <div className="flex min-h-full flex-col justify-between rounded-lg border border-[#e0e3e6] bg-[#fbfcfe] p-4 text-xs">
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
                        className="h-6 cursor-pointer gap-1 px-2 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b]/5"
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

                    {effectiveClassCodes.length > 0 && (
                      <div className="mt-3 border-t border-[#e0e3e6]/70 pt-2.5">
                        <p className="font-medium text-[#747782]">
                          Danh sách {effectiveClassCodes.length} lớp học sẽ được tạo:
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {effectiveClassCodes.map((c, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#d9e2ff] bg-[#f4f7ff] px-2.5 py-1 text-xs font-medium text-[#002b6b]"
                            >
                              <span className="font-semibold">{`Lớp ${c}`}</span>
                              <span className="font-mono text-[10px] text-[#395ca5]">({c})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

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
                              <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#002b6b] text-[10px] font-bold text-white">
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

            {/* Step 4 Footer */}
            <StepActions
              onBack={() => {
                setError(null);
                setCurrentStep(3);
              }}
              onNext={handleFinalSubmit}
              nextLabel="Tạo chương trình"
              isPending={mutation.isPending}
              error={error}
            />
          </div>
        )}
      </div>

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
