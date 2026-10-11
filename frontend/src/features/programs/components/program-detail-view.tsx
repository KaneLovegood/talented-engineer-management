'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CalendarPlus,
  CheckCircle,
  Clock,
  Edit,
  ExternalLink,
  FileCheck,
  FileDown,
  GraduationCap,
  Info,
  Lightbulb,
  LoaderCircle,
  Menu,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  decideCycleProposal,
  forwardCycleProposal,
  getCycleProposal,
  publishCycleProposal,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  admissionCyclesQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  RejectProposalModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalAppendixPdfDialog } from '@/features/final-results/components/proposal-appendix-pdf-dialog';
import {
  createProgramClass,
  deleteProgram,
  deleteProgramClass,
  updateProgram,
  updateProgramClass,
  updateProgramStatus,
} from '@/features/programs/api/programs.api';
import { ClassEditModal } from '@/features/programs/components/class-edit-modal';
import { CoordinatorModal } from '@/features/programs/components/coordinator-modal';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';
import {
  programClassesQueryOptions,
  programCreationOptionsQueryOptions,
  programDetailQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type {
  CreateProgramClassInput,
  ProgramClass,
  UpdateProgramClassInput,
  UpdateProgramInput,
} from '@/features/programs/types/programs.types';
import { deriveProgramSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { assignCoordinatorDelegation } from '@/features/users/api/users.api';
import { coordinatorsQueryOptions, usersQueryKeys } from '@/features/users/hooks/users.queries';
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

function deriveNextClassCode(
  program: { majorName?: string; entryCohortCode: string },
  existingClasses: ProgramClass[],
): string {
  const usedLetters = new Set<string>();
  let prefix = '';
  let suffix = '';

  for (const cls of existingClasses) {
    const match = cls.code.match(/^(.*?[0-9]+)([A-Z])(.*)$/);
    if (match) {
      prefix = match[1];
      usedLetters.add(match[2].toUpperCase());
      suffix = match[3];
    }
  }

  if (!prefix) {
    const classCodePrefix = deriveClassCodePrefix(program.majorName);
    const cohortNum = program.entryCohortCode.replace(/^K/i, '');
    prefix = `${classCodePrefix}${cohortNum}`;
    suffix = 'KSTN';
  }

  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    const candidate = `${prefix}${letter}${suffix}`.toUpperCase();
    if (
      !usedLetters.has(letter) &&
      !existingClasses.some((c) => c.code.toUpperCase() === candidate)
    ) {
      return candidate;
    }
  }

  return `${prefix}${existingClasses.length + 1}${suffix}`.toUpperCase();
}

export function ProgramDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const programId = (params?.programId as string) || '';

  const { canCreate, canUpdate, canDelete, user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const roleCodes = user?.roleCodes ?? [];
  const isSchoolLeadership = roleCodes.includes('SCHOOL_LEADERSHIP') || isSystemAdmin;
  const isAcademicAffairs =
    roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    user?.permissions?.includes('PROGRAM_APPROVE') ||
    isSystemAdmin;
  const isFaculty =
    roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') ||
    roleCodes.includes('MAJOR_HEAD') ||
    roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
    roleCodes.includes('FACULTY_ADMINISTRATOR') ||
    isSystemAdmin;

  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));
  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());

  const program = programQuery.data;
  const isActive = program?.status === 'ACTIVE';
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const canEditProgram =
    !!program &&
    canUpdate('PROGRAM', {
      facultyCode: program.facultyCode,
      majorCode: program.majorCode,
    });
  const canDeleteProgram =
    !!program &&
    canDelete('PROGRAM', {
      facultyCode: program.facultyCode,
      majorCode: program.majorCode,
    });
  const canCreateCycle =
    canCreate('PROGRAM_CYCLE', {
      facultyCode: program?.facultyCode,
      majorCode: program?.majorCode,
    }) ||
    canCreate('PROGRAM', {
      facultyCode: program?.facultyCode,
      majorCode: program?.majorCode,
    });
  const hasAnyAction = canEditProgram || canCreateCycle || canDeleteProgram;

  const [isEditing, setIsEditing] = useState(false);

  // Editable Form States
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [entryCohortNumber, setEntryCohortNumber] = useState('21');
  const [talentedEngineerYear, setTalentedEngineerYear] = useState('1');
  const [description, setDescription] = useState('');
  const [selectedFacultyCode, setSelectedFacultyCode] = useState('');
  const [selectedMajorCode, setSelectedMajorCode] = useState('');
  const [assignedCoordinatorIds, setAssignedCoordinatorIds] = useState<string[]>([]);
  const [isCoordinatorModalOpen, setIsCoordinatorModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Dialog states for Add / Edit / Delete class
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [newClassCode, setNewClassCode] = useState('');
  const [newClassCapacity, setNewClassCapacity] = useState('20');
  const [classToEdit, setClassToEdit] = useState<ProgramClass | null>(null);
  const [classToDelete, setClassToDelete] = useState<ProgramClass | null>(null);

  // Cycles for this program
  const cyclesQuery = useQuery(
    admissionCyclesQueryOptions({ programId: program?.id }, Boolean(program?.id)),
  );
  const programCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  // Find active admission cycle (new admission or supplementary admission)
  const activeAdmissionCycle = useMemo(() => {
    return (
      programCycles.find(
        (c) => c.type === 'ADMISSION' && (c.status === 'IN_PROGRESS' || c.status === 'DRAFT'),
      ) ??
      programCycles.find((c) => c.type === 'ADMISSION') ??
      null
    );
  }, [programCycles]);

  const primaryCycle = activeAdmissionCycle ?? programCycles[0];

  // Proposal query & Program-level approval workflow states
  const proposalQuery = useQuery({
    enabled: Boolean(primaryCycle?.id),
    queryKey: ['program-cycles', primaryCycle?.id, 'proposal'],
    queryFn: () => getCycleProposal(primaryCycle!.id),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';
  const [isProposalPdfModalOpen, setIsProposalPdfModalOpen] = useState(false);
  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);

  const forwardProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trình.');
      }
      return forwardCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      notification.success('Phòng Đào tạo đã thẩm định và trình Ban Giám hiệu phê duyệt!');
      setIsForwardModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trình Ban Giám hiệu.');
    },
  });

  const decideProposalMutation = useMutation({
    mutationFn: (input: any) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để xử lý.');
      }
      return decideCycleProposal(targetCycleId, input);
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
          ? 'Ban Giám hiệu đã phê duyệt danh sách trúng tuyển!'
          : 'Đã gửi yêu cầu điều chỉnh lại danh sách.',
      );
      setIsRectorModalOpen(false);
      setIsRejectModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi xử lý phê duyệt.');
    },
  });

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để gửi.');
      }
      return submitCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
      }
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      notification.success('Đã gửi danh sách sinh viên toàn chương trình lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi gửi lên Phòng Đào tạo.');
    },
  });

  const publishProposalMutation = useMutation({
    mutationFn: () => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để công bố.');
      }
      return publishCycleProposal(targetCycleId);
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success(
        'Đã công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên!',
      );
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi công bố kết quả trúng tuyển.');
    },
  });

  // Dialog states for Delete program
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteAdminReason, setDeleteAdminReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Capabilities
  const canManageClasses = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
      user.programIds?.includes(program.id)
    ) {
      return true;
    }
    return false;
  }, [user, program]);

  const assignedCoordinators = useMemo(() => {
    if (!program || !coordinatorsQuery.data) {
      return [];
    }
    return coordinatorsQuery.data.filter((c) => c.programIds?.includes(program.id));
  }, [program, coordinatorsQuery.data]);

  // Options Query for faculties and majors (System Admin)
  const optionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: isSystemAdmin,
  });

  const faculties = optionsQuery.data?.faculties;
  const facultyOptions = useMemo(
    () =>
      faculties?.map((f) => ({
        label: f.name,
        sublabel: f.code,
        value: f.code,
      })) ?? [],
    [faculties],
  );

  const majors = optionsQuery.data?.majors;
  const availableMajors = useMemo(() => {
    if (!majors) {
      return [];
    }
    const faculty = selectedFacultyCode || program?.facultyCode;
    if (!faculty) {
      return majors;
    }
    return majors.filter((m) => m.facultyCode === faculty);
  }, [majors, selectedFacultyCode, program?.facultyCode]);

  // Available coordinators for the assigned major / faculty
  const availableCoordinators = useMemo(() => {
    if (!coordinatorsQuery.data) {
      return [];
    }
    const targetMajor = selectedMajorCode || program?.majorCode;
    const targetFaculty = selectedFacultyCode || program?.facultyCode;
    return coordinatorsQuery.data.filter((coord) => {
      if (targetMajor && coord.majorCodes?.length) {
        return coord.majorCodes.includes(targetMajor);
      }
      if (targetFaculty && coord.facultyCodes?.length) {
        return coord.facultyCodes.includes(targetFaculty);
      }
      return true;
    });
  }, [coordinatorsQuery.data, selectedMajorCode, selectedFacultyCode, program]);

  // Coordinator objects for currently selected coordinator IDs in edit mode
  const currentEditCoordinators = useMemo(() => {
    if (!coordinatorsQuery.data) {
      return [];
    }
    return coordinatorsQuery.data.filter((c) => assignedCoordinatorIds.includes(c.id));
  }, [coordinatorsQuery.data, assignedCoordinatorIds]);

  // Initialize form states when entering edit mode or when program loads
  const initFormStates = () => {
    if (!program) {
      return;
    }
    setName(program.name);
    setCode(program.code);
    setEntryCohortNumber(
      program.entryCohortCode ? program.entryCohortCode.replace(/^K/i, '') : '21',
    );
    setTalentedEngineerYear(
      program.talentedEngineerYear ? String(program.talentedEngineerYear) : '1',
    );
    setDescription(program.description ?? '');
    setSelectedFacultyCode(program.facultyCode);
    setSelectedMajorCode(program.majorCode);
    setAssignedCoordinatorIds(assignedCoordinators.map((c) => c.id));
    setFormError(null);
  };

  useEffect(() => {
    if (program && !isEditing) {
      initFormStates();
    }
  }, [program, isEditing]);

  const handleStartEdit = () => {
    initFormStates();
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    initFormStates();
    setIsEditing(false);
  };

  // Deep-link intents from the programs list row menu (?edit=1 / ?delete=1).
  const searchParams = useSearchParams();
  useEffect(() => {
    if (program && searchParams.get('edit') === '1' && canEditProgram && !isEditing) {
      handleStartEdit();
      router.replace(`/dashboard/programs/${program.id}`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, canEditProgram, searchParams]);
  useEffect(() => {
    if (
      program &&
      searchParams.get('delete') === '1' &&
      canDeleteProgram &&
      program.status !== 'ACTIVE' &&
      !isDeleteModalOpen
    ) {
      setDeletePassword('');
      setDeleteAdminReason('');
      setDeleteError(null);
      setIsDeleteModalOpen(true);
      router.replace(`/dashboard/programs/${program.id}`, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, canDeleteProgram, searchParams]);

  const handleFacultyChange = (newFaculty: string) => {
    setSelectedFacultyCode(newFaculty);
    if (majors) {
      const isCurrentMajorInFaculty = majors.some(
        (m) => m.facultyCode === newFaculty && m.code === selectedMajorCode,
      );
      if (!isCurrentMajorInFaculty) {
        const firstMajorInFaculty = majors.find((m) => m.facultyCode === newFaculty);
        setSelectedMajorCode(firstMajorInFaculty?.code ?? '');
      }
    }
  };

  // Auto-generate program code
  const autoGeneratedCode = useMemo(() => {
    const fac = selectedFacultyCode || program?.facultyCode;
    const maj = selectedMajorCode || program?.majorCode;
    const cohort = isEditing
      ? entryCohortNumber.trim().replace(/^K/i, '')
      : program?.entryCohortCode?.replace(/^K/i, '');
    return fac && maj && cohort ? `${fac}_${maj}_K${cohort}` : '';
  }, [selectedFacultyCode, selectedMajorCode, entryCohortNumber, program, isEditing]);

  const resetToAutoCode = () => {
    if (autoGeneratedCode) {
      setCode(autoGeneratedCode);
    }
  };

  const [isSyncingClasses, setIsSyncingClasses] = useState(false);
  const [isConfirmSaveModalOpen, setIsConfirmSaveModalOpen] = useState(false);

  const suggestions = useMemo(() => {
    if (!isEditing || !program) {
      return {
        mismatchedClasses: [],
      };
    }
    const nextSuggestions = deriveProgramSuggestions({
      cohortInput: entryCohortNumber,
      code,
      name,
      classes,
      facultyCode: selectedFacultyCode || program.facultyCode,
      majorCode: selectedMajorCode || program.majorCode,
      initialCohort: program.entryCohortCode,
      initialCode: program.code,
      initialName: program.name,
    });
    return isActive ? { ...nextSuggestions, suggestedCode: undefined } : nextSuggestions;
  }, [
    isEditing,
    isActive,
    program,
    entryCohortNumber,
    code,
    name,
    classes,
    selectedFacultyCode,
    selectedMajorCode,
  ]);

  const handleSyncAllClassCodes = async () => {
    if (!suggestions.mismatchedClasses?.length || isSyncingClasses) {
      return;
    }
    setIsSyncingClasses(true);
    try {
      await Promise.all(
        suggestions.mismatchedClasses.map((cls) =>
          updateClassMutation.mutateAsync({
            classId: cls.id,
            data: {
              adminReason: isSystemAdmin ? 'Đồng bộ mã lớp theo khóa' : undefined,
              code: cls.suggestedCode,
              name: cls.suggestedCode,
            },
          }),
        ),
      );
      notification.success(
        `Đã đồng bộ mã ${suggestions.mismatchedClasses.length} lớp học theo khóa.`,
      );
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể đồng bộ mã lớp.' }));
    } finally {
      setIsSyncingClasses(false);
    }
  };

  const updateProgramMutation = useMutation({
    mutationFn: (input: UpdateProgramInput) => updateProgram(programId, input),
  });

  const statusMutation = useMutation({
    mutationFn: (newStatus: 'ACTIVE' | 'INACTIVE') => updateProgramStatus(programId, newStatus),
    onSuccess: (_, newStatus) => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success(
        newStatus === 'ACTIVE'
          ? 'Đã kích hoạt chương trình thành công.'
          : 'Đã tạm dừng chương trình thành công.',
      );
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật trạng thái chương trình.' }),
      );
    },
  });

  const capacityStats = useMemo(() => {
    const totalEnrolled = classes.reduce((sum, c) => sum + (c.memberCount || 0), 0);
    const classesCapacity = classes.reduce((sum, c) => sum + (c.capacity || 0), 0);
    const totalCapacity = classesCapacity;
    const availableSeats =
      totalCapacity !== null ? Math.max(0, totalCapacity - totalEnrolled) : null;
    return {
      availableSeats,
      totalCapacity,
      totalEnrolled,
    };
  }, [classes]);

  const createClassMutation = useMutation({
    mutationFn: (input: CreateProgramClassInput) => createProgramClass(programId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã tạo lớp KSTN mới thành công.');
      setIsAddClassModalOpen(false);
      setNewClassCode('');
      setNewClassCapacity('20');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể tạo lớp mới.' }));
    },
  });

  const updateClassMutation = useMutation({
    mutationFn: (input: { classId: string; data: UpdateProgramClassInput }) =>
      updateProgramClass(programId, input.classId, input.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã cập nhật thông tin lớp.');
      setClassToEdit(null);
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể cập nhật lớp.' }));
    },
  });

  const deleteClassMutation = useMutation({
    mutationFn: (input: { classId: string; reason?: string }) =>
      deleteProgramClass(programId, input.classId, input.reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã xóa lớp thành công.');
      setClassToDelete(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, {
          fallback: 'Không thể xóa lớp. Vui lòng đảm bảo lớp không còn sinh viên.',
        }),
      );
    },
  });

  const deleteProgramMutation = useMutation({
    mutationFn: () =>
      deleteProgram(
        programId,
        deletePassword,
        isSystemAdmin ? deleteAdminReason.trim() : undefined,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã xóa chương trình thành công.');
      setIsDeleteModalOpen(false);
      router.push('/dashboard/programs');
    },
    onError: (error) => {
      const msg = getApiErrorMessage(error, { fallback: 'Không thể xóa chương trình.' });
      setDeleteError(msg);
      notification.error(msg);
    },
  });

  if (programQuery.isLoading) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin chương trình..." />
        </div>
      </main>
    );
  }

  if (!program) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy chương trình</h2>
            <p className="mt-1 text-xs text-slate-500">
              Chương trình không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/programs">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách chương trình
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const isDraft = program.status === 'DRAFT';

  function handleOpenAddClassModal() {
    if (!program) {
      return;
    }
    const nextCode = deriveNextClassCode(program, classes);
    setNewClassCode(nextCode);
    setNewClassCapacity('20');
    setIsAddClassModalOpen(true);
  }

  function handleAddClassSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newClassCode.trim()) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }
    const capacity = Number(newClassCapacity);
    if (!newClassCapacity.trim() || !Number.isInteger(capacity) || capacity < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }
    createClassMutation.mutate({
      adminReason: isSystemAdmin ? 'Add class via edit form' : undefined,
      capacity,
      code: newClassCode.trim().toUpperCase(),
      name: newClassCode.trim().toUpperCase(),
    });
  }

  function openEditClassModal(cls: ProgramClass) {
    setClassToEdit(cls);
  }

  async function handleSaveProgram(
    e?: React.FormEvent,
    skipSuggestionCheck = false,
    overrides?: {
      name?: string;
      code?: string;
      entryCohortNumber?: string;
    },
  ) {
    if (e) {
      e.preventDefault();
    }
    if (!isEditing || isSaving) {
      return;
    }
    setFormError(null);

    const trimmedName = (overrides?.name ?? name).trim();
    const trimmedCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const parsedYear = talentedEngineerYear.trim()
      ? parseInt(talentedEngineerYear.trim(), 10)
      : null;

    if (!trimmedName) {
      setFormError('Vui lòng nhập tên chương trình.');
      return;
    }

    if (!trimmedCode) {
      setFormError('Vui lòng nhập mã chương trình.');
      return;
    }

    if (isDraft && (!targetCohort || !/^[1-9][0-9]*$/.test(targetCohort))) {
      setFormError('Vui lòng nhập khóa áp dụng hợp lệ (số nguyên dương).');
      return;
    }

    if (!skipSuggestionCheck) {
      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== trimmedName) ||
        (suggestions.suggestedCode && suggestions.suggestedCode !== trimmedCode) ||
        (isDraft && suggestions.suggestedCohort && suggestions.suggestedCohort !== targetCohort) ||
        (suggestions.mismatchedClasses && suggestions.mismatchedClasses.length > 0),
      );

      if (hasUnsynced) {
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    if (parsedYear !== null && (isNaN(parsedYear) || parsedYear <= 0 || parsedYear > 10)) {
      setFormError('Năm KSTN phải từ 1 đến 10.');
      return;
    }

    setIsSaving(true);

    try {
      // 1. Update Program Info (including cohort if draft, and year)
      const updateInput: UpdateProgramInput = {
        description: description.trim(),
        name: trimmedName,
        ...(!isActive ? { code: trimmedCode } : {}),
        ...(isDraft && targetCohort ? { entryCohortCode: `K${targetCohort}` } : {}),
        ...(parsedYear !== null ? { talentedEngineerYear: parsedYear } : {}),
      };

      if (isSystemAdmin && !isActive) {
        if (selectedFacultyCode) {
          updateInput.facultyCode = selectedFacultyCode;
        }
        if (selectedMajorCode) {
          updateInput.majorCode = selectedMajorCode;
        }
      }

      await updateProgramMutation.mutateAsync(updateInput);

      // 3. Sync Coordinators delegation
      const initialCoordIds = assignedCoordinators.map((c) => c.id);
      const addedCoordIds = assignedCoordinatorIds.filter((id) => !initialCoordIds.includes(id));
      const removedCoordIds = initialCoordIds.filter((id) => !assignedCoordinatorIds.includes(id));

      if (addedCoordIds.length > 0 || removedCoordIds.length > 0) {
        const promises = [
          ...addedCoordIds.map(async (coordId) => {
            const coord = coordinatorsQuery.data?.find((c) => c.id === coordId);
            const currentProgramIds = coord?.programIds ?? [];
            await assignCoordinatorDelegation(coordId, {
              programIds: Array.from(new Set([...currentProgramIds, programId])),
            });
          }),
          ...removedCoordIds.map(async (coordId) => {
            const coord = coordinatorsQuery.data?.find((c) => c.id === coordId);
            const currentProgramIds = coord?.programIds ?? [];
            await assignCoordinatorDelegation(coordId, {
              programIds: currentProgramIds.filter((id) => id !== programId),
            });
          }),
        ];
        await Promise.allSettled(promises);
      }

      await queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.list() });
      await queryClient.invalidateQueries({ queryKey: usersQueryKeys.coordinators() });

      notification.success('Đã cập nhật chương trình thành công.');
      setIsEditing(false);
    } catch (err) {
      setFormError(getApiErrorMessage(err, { fallback: 'Không thể cập nhật chương trình.' }));
    } finally {
      setIsSaving(false);
    }
  }

  const selectedMajorName =
    majors?.find((m) => m.code === (selectedMajorCode || program.majorCode))?.name ??
    program.majorName;

  return (
    <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            {!isEditing && (
              <BackButton
                fallbackUrl="/dashboard/programs"
                title="Quay lại danh sách chương trình"
              />
            )}
            <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
              <GraduationCap className="size-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                  {isEditing ? 'Chỉnh sửa chương trình' : program.name}
                </h1>
                <ProgramStatusBadge status={program.status} />
                {isEditing ? (
                  <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    <span>Năm KSTN:</span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={talentedEngineerYear}
                      onChange={(e) => {
                        setTalentedEngineerYear(e.target.value);
                        setFormError(null);
                      }}
                      className="text-accent focus:border-accent h-5 w-10 rounded border border-slate-300 bg-white px-1 text-center font-mono text-xs font-bold outline-none"
                      aria-label="Năm KSTN"
                    />
                  </div>
                ) : null}
                {/* Trạng thái xét tuyển của toàn chương trình */}
                {!isEditing && activeAdmissionCycle && proposalDetail && (
                  <>
                    {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        <Clock className="size-3 text-amber-600" />
                        <span>Chờ PĐT thẩm định</span>
                      </span>
                    )}
                    {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        <Clock className="size-3 text-amber-600" />
                        <span>Chờ BGH phê duyệt</span>
                      </span>
                    )}
                    {proposalStatus === 'APPROVED_BY_RECTOR' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle className="size-3 text-emerald-600" />
                        <span>
                          {proposalDetail.proposal.publishedAt ? 'Đã công bố' : 'Đã phê duyệt'}
                        </span>
                      </span>
                    )}
                    {proposalStatus === 'REJECTED' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        <AlertCircle className="size-3 text-rose-600" />
                        <span>Yêu cầu điều chỉnh</span>
                      </span>
                    )}
                    {proposalStatus === 'DRAFT' && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                        <Clock className="size-3 text-blue-600" />
                        <span>Đang tuyển sinh</span>
                      </span>
                    )}
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {program.code} · Khoa {program.facultyName || program.majorName || 'KSTN'} · Năm
                KSTN: {program.talentedEngineerYear ?? 1}
              </p>
            </div>
          </div>
          {!isEditing ? (
            <div key="view-mode-actions" className="flex shrink-0 items-center gap-2">
              {/* Thao tác đề xuất / duyệt trúng tuyển theo vai trò */}
              {activeAdmissionCycle && (
                <>
                  {/* Nút Xuất danh sách */}
                  {proposalDetail && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsProposalPdfModalOpen(true)}
                      disabled={(proposalDetail?.candidates?.length ?? 0) === 0}
                      className="h-8.5 border-rose-200 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
                      title={
                        (proposalDetail?.candidates?.length ?? 0) === 0
                          ? 'Chưa có sinh viên nào được đưa vào lớp để xuất danh sách'
                          : 'Xuất danh sách sinh viên trúng tuyển toàn chương trình'
                      }
                    >
                      <FileDown className="mr-1.5 size-3.5 text-rose-600" />
                      Xuất danh sách
                    </Button>
                  )}

                  {!isStudent && (
                    <>
                      {/* Ban Giám hiệu */}
                      {isSchoolLeadership && (
                        <>
                          {(proposalStatus === 'SUBMITTED_TO_RECTOR' ||
                            proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setIsRectorModalOpen(true)}
                                className="h-8.5 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 sm:h-9"
                                title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
                              >
                                <ShieldCheck className="mr-1.5 size-4" />
                                Phê duyệt danh sách
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setIsRejectModalOpen(true)}
                                className="h-8.5 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-9"
                                title="Yêu cầu điều chỉnh lại danh sách"
                              >
                                <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                                Yêu cầu điều chỉnh
                              </Button>
                            </>
                          )}
                          {proposalStatus === 'APPROVED_BY_RECTOR' &&
                            (!proposalDetail?.proposal?.publishedAt ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => publishProposalMutation.mutate()}
                                disabled={publishProposalMutation.isPending}
                                className="bg-accent hover:bg-accent-strong h-8.5 px-3 text-xs font-semibold text-white shadow-2xs sm:h-9"
                                title="Công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên"
                              >
                                <Award className="mr-1.5 size-4" />
                                {publishProposalMutation.isPending
                                  ? 'Đang công bố...'
                                  : 'Công bố Quyết định trúng tuyển'}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                disabled
                                className="h-8.5 cursor-not-allowed border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs sm:h-9"
                                title="Quyết định trúng tuyển đã được công bố chính thức"
                              >
                                <CheckCircle className="mr-1.5 size-4 text-emerald-600" />
                                Đã công bố quyết định
                              </Button>
                            ))}
                        </>
                      )}

                      {/* Phòng Đào tạo (nếu không phải BGH) */}
                      {isAcademicAffairs && !isSchoolLeadership && (
                        <>
                          {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setIsForwardModalOpen(true)}
                                className="h-8.5 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 sm:h-9"
                                title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                              >
                                <FileCheck className="mr-1.5 size-4" />
                                Trình BGH phê duyệt
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setIsRejectModalOpen(true)}
                                className="h-8.5 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-9"
                                title="Yêu cầu điều chỉnh lại danh sách"
                              >
                                <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                                Yêu cầu điều chỉnh
                              </Button>
                            </>
                          )}
                          {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                            <Button
                              type="button"
                              size="sm"
                              disabled
                              className="h-8.5 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-2xs sm:h-9"
                              title="Đã trình Ban Giám hiệu, đang chờ BGH phê duyệt"
                            >
                              <Clock className="mr-1.5 size-4 text-amber-600" />
                              Đã trình BGH (Chờ duyệt)
                            </Button>
                          )}
                          {proposalStatus === 'APPROVED_BY_RECTOR' &&
                            (!proposalDetail?.proposal?.publishedAt ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => publishProposalMutation.mutate()}
                                disabled={publishProposalMutation.isPending}
                                className="bg-accent hover:bg-accent-strong h-8.5 px-3 text-xs font-semibold text-white shadow-2xs sm:h-9"
                                title="Công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên"
                              >
                                <Award className="mr-1.5 size-4" />
                                {publishProposalMutation.isPending
                                  ? 'Đang công bố...'
                                  : 'Công bố Quyết định trúng tuyển'}
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                disabled
                                className="h-8.5 cursor-not-allowed border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs sm:h-9"
                                title="Quyết định trúng tuyển đã được công bố chính thức"
                              >
                                <CheckCircle className="mr-1.5 size-4 text-emerald-600" />
                                Đã công bố quyết định
                              </Button>
                            ))}
                        </>
                      )}

                      {/* Khoa / Đơn vị đào tạo (nếu không phải BGH hoặc PĐT) */}
                      {isFaculty && !isSchoolLeadership && !isAcademicAffairs && (
                        <>
                          {proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED' ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setIsSubmitProposalModalOpen(true)}
                              disabled={
                                submitProposalMutation.isPending ||
                                (proposalDetail?.candidates?.length ?? 0) === 0
                              }
                              className="bg-accent hover:bg-accent-strong h-8.5 px-3 text-xs font-semibold text-white shadow-2xs sm:h-9"
                              title={
                                (proposalDetail?.candidates?.length ?? 0) === 0
                                  ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                                  : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                              }
                            >
                              <Send className="mr-1.5 size-4" />
                              Gửi danh sách lên phòng đào tạo
                            </Button>
                          ) : proposalStatus === 'APPROVED_BY_RECTOR' ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled
                              className="h-8.5 cursor-not-allowed border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs sm:h-9"
                            >
                              <CheckCircle className="mr-1.5 size-4 text-emerald-600" />
                              {proposalDetail?.proposal?.publishedAt
                                ? 'Đã công bố quyết định'
                                : 'BGH đã phê duyệt'}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled
                              className="h-8.5 cursor-not-allowed border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-500 shadow-2xs sm:h-9"
                              title="Danh sách đã được gửi lên Phòng Đào tạo (Đang đợi duyệt)"
                            >
                              <Clock className="mr-1.5 size-4 text-slate-500" />
                              Đang đợi duyệt
                            </Button>
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}

              {hasAnyAction && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    type="button"
                    className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 grid size-8 place-items-center rounded-lg border shadow-2xs transition-colors focus:outline-hidden"
                    title="Danh sách thao tác"
                    aria-label="Danh sách thao tác"
                  >
                    <Menu className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="bottom" align="end" className="w-56">
                    {canEditProgram && (
                      <DropdownMenuItem
                        title="Chỉnh sửa thông tin, mã chương trình, năm học hoặc cán bộ phụ trách"
                        onClick={(e) => {
                          e.preventDefault();
                          handleStartEdit();
                        }}
                      >
                        <Edit className="size-4 text-slate-500" />
                        <span>Chỉnh sửa chương trình</span>
                      </DropdownMenuItem>
                    )}
                    {canEditProgram && (
                      <DropdownMenuItem
                        disabled={statusMutation.isPending}
                        title={
                          isActive
                            ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                            : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          statusMutation.mutate(isActive ? 'INACTIVE' : 'ACTIVE');
                        }}
                      >
                        {statusMutation.isPending ? (
                          <>
                            <LoaderCircle className="size-4 animate-spin text-slate-400" />
                            <span>Đang cập nhật...</span>
                          </>
                        ) : isActive ? (
                          <>
                            <PauseCircle className="size-4 text-amber-600" />
                            <span>Tạm dừng chương trình</span>
                          </>
                        ) : (
                          <>
                            <PlayCircle className="size-4 text-emerald-600" />
                            <span>Kích hoạt chương trình</span>
                          </>
                        )}
                      </DropdownMenuItem>
                    )}
                    {canCreateCycle && (
                      <DropdownMenuItem
                        disabled={!isActive}
                        title={
                          isActive
                            ? 'Tạo đợt xét tuyển hoặc đánh giá mới cho chương trình này'
                            : 'Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt'
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          router.push(`/dashboard/admission-cycles/new?programId=${program.id}`);
                        }}
                      >
                        <CalendarPlus className="text-primary size-4" />
                        <span>Thêm đợt xét duyệt</span>
                      </DropdownMenuItem>
                    )}
                    {canDeleteProgram && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          destructive
                          disabled={isActive || deleteProgramMutation.isPending}
                          title={
                            isActive
                              ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
                              : 'Xóa vĩnh viễn chương trình và toàn bộ dữ liệu liên quan'
                          }
                          onClick={(e) => {
                            e.preventDefault();
                            if (isActive) {
                              notification.warning(
                                'Hãy ngừng hoạt động chương trình trước khi xóa.',
                              );
                              return;
                            }
                            setDeletePassword('');
                            setDeleteAdminReason('');
                            setDeleteError(null);
                            setIsDeleteModalOpen(true);
                          }}
                        >
                          <Trash2 className="size-4 shrink-0 text-rose-600" />
                          <span>Xóa chương trình</span>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          ) : (
            <div key="edit-mode-actions" className="flex shrink-0 items-center gap-2">
              <Button
                key="btn-edit-cancel"
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={(e) => {
                  e.preventDefault();
                  handleCancelEdit();
                }}
                className="h-8.5 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
              >
                Hủy
              </Button>
              <Button
                key="btn-edit-save-submit"
                type="button"
                disabled={isSaving}
                onClick={(e) => {
                  e.preventDefault();
                  const form = document.getElementById(
                    'program-edit-form',
                  ) as HTMLFormElement | null;
                  if (form && !form.reportValidity()) {
                    return;
                  }
                  handleSaveProgram(e as unknown as React.FormEvent);
                }}
                className="bg-accent hover:bg-accent-strong h-8.5 px-3.5 text-xs font-semibold text-white shadow-2xs sm:h-9 sm:px-4 sm:text-sm"
              >
                {isSaving && <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />}
                {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </div>
          )}
        </div>

        {isEditing && formError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2 text-xs font-medium text-rose-700 sm:text-sm"
          >
            {formError}
          </div>
        )}

        {/* Thông báo lý do điều chỉnh hoặc quyết định phê duyệt */}
        {!isEditing && proposalDetail && proposalStatus === 'REJECTED' && (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <div>
              <strong className="font-semibold">Yêu cầu điều chỉnh danh sách:</strong>
              <p className="mt-0.5 leading-relaxed text-slate-700">
                {proposalDetail.proposal.rectorNotes ||
                  proposalDetail.proposal.academicAffairsNotes ||
                  'Vui lòng rà soát và cập nhật lại danh sách sinh viên theo ý kiến chỉ đạo.'}
              </p>
            </div>
          </div>
        )}
        {!isEditing &&
          proposalDetail &&
          proposalStatus === 'APPROVED_BY_RECTOR' &&
          proposalDetail.proposal.rectorDecisionNo && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <Award className="size-4.5 shrink-0 text-emerald-700" />
                <div>
                  <strong>Quyết định phê duyệt của Ban Giám hiệu:</strong> Số{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {proposalDetail.proposal.rectorDecisionNo}
                  </span>{' '}
                  • Người ký:{' '}
                  <strong>{proposalDetail.proposal.rectorSignerName || 'Hiệu trưởng'}</strong>
                  {proposalDetail.proposal.rectorDecisionDate
                    ? ` (${new Date(proposalDetail.proposal.rectorDecisionDate).toLocaleDateString('vi-VN')})`
                    : ''}
                  {proposalDetail.proposal.rectorNotes && (
                    <span className="mt-0.5 block text-emerald-800 italic">
                      &quot;{proposalDetail.proposal.rectorNotes}&quot;
                    </span>
                  )}
                </div>
              </div>
              {proposalDetail.proposal.publishedAt && (
                <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
                  Đã công bố chính thức
                </span>
              )}
            </div>
          )}

        {/* 2-Column Form / View */}
        <form
          id="program-edit-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (isEditing) {
              handleSaveProgram(e);
            }
          }}
          className="mt-4"
        >
          <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Column: Thông tin chương trình (7 cols) */}
            <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
              <div className="flex flex-1 flex-col justify-between gap-4 sm:gap-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  <FormField
                    label="TÊN CHƯƠNG TRÌNH"
                    required={isEditing}
                    className="sm:col-span-2"
                  >
                    {isEditing ? (
                      <div className="relative">
                        <Input
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setFormError(null);
                          }}
                          placeholder="Ví dụ: Chương trình KSTN Kỹ thuật Phần mềm K21"
                          className={`h-10 text-sm font-semibold transition-colors ${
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
                                    setFormError(null);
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
                    ) : (
                      <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-semibold text-slate-900">
                        {program.name}
                      </div>
                    )}
                  </FormField>

                  <FormField
                    label="KHOA / ĐƠN VỊ QUẢN LÝ"
                    required={isEditing && isSystemAdmin && !isActive}
                    error={
                      isEditing && isSystemAdmin && !isActive && optionsQuery.error
                        ? getApiErrorMessage(optionsQuery.error)
                        : null
                    }
                  >
                    {isEditing && isSystemAdmin && !isActive ? (
                      <SearchableSelect
                        options={facultyOptions}
                        value={selectedFacultyCode}
                        onChange={handleFacultyChange}
                        placeholder="Chọn khoa / viện"
                        searchPlaceholder="Tìm kiếm khoa / viện..."
                        required
                      />
                    ) : (
                      <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                        {program.facultyName} ({program.facultyCode})
                      </div>
                    )}
                  </FormField>

                  <FormField
                    label="NGÀNH ÁP DỤNG"
                    required={isEditing && isSystemAdmin && !isActive}
                  >
                    {isEditing && isSystemAdmin && !isActive ? (
                      <Select
                        required
                        value={selectedMajorCode}
                        onChange={(e) => {
                          setSelectedMajorCode(e.target.value);
                          setFormError(null);
                        }}
                        disabled={!selectedFacultyCode || availableMajors.length === 0}
                        className="h-10 text-sm"
                      >
                        <option
                          value=""
                          disabled={!selectedFacultyCode || availableMajors.length === 0}
                        >
                          {availableMajors.length === 0
                            ? 'Không có ngành thuộc khoa này'
                            : 'Chọn ngành'}
                        </option>
                        {availableMajors.map((major) => (
                          <option key={major.code} value={major.code}>
                            {major.name} ({major.code})
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                        {program.majorName} ({program.majorCode})
                      </div>
                    )}
                  </FormField>

                  <FormField
                    label="KHÓA ÁP DỤNG"
                    required={isEditing}
                    helper={
                      isEditing && !isDraft
                        ? 'Chỉ có thể chỉnh sửa khóa khi chương trình ở bản nháp'
                        : undefined
                    }
                  >
                    {isEditing ? (
                      <div className="relative">
                        <InputGroup
                          className={`transition-colors ${
                            isDraft &&
                            suggestions.suggestedCohort &&
                            suggestions.suggestedCohort !== entryCohortNumber
                              ? 'border-slate-300 bg-amber-50/20'
                              : ''
                          }`}
                        >
                          <InputAddon className="text-sm font-semibold">K</InputAddon>
                          <InputGroupInput
                            type="number"
                            min="1"
                            required
                            disabled={!isDraft}
                            value={entryCohortNumber}
                            onChange={(e) => {
                              setEntryCohortNumber(e.target.value);
                              setFormError(null);
                            }}
                            placeholder="21"
                            aria-label="Khóa áp dụng"
                            className={`h-10 text-sm font-semibold ${
                              !isDraft ? 'bg-bg cursor-not-allowed text-slate-500' : ''
                            } ${
                              isDraft &&
                              suggestions.suggestedCohort &&
                              suggestions.suggestedCohort !== entryCohortNumber
                                ? 'bg-transparent pr-9'
                                : ''
                            }`}
                          />
                        </InputGroup>
                        {isDraft &&
                          suggestions.suggestedCohort &&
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
                                      setFormError(null);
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
                    ) : (
                      <div className="bg-bg flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                        {program.entryCohortCode}
                      </div>
                    )}
                  </FormField>

                  <FormField label="MÃ CHƯƠNG TRÌNH" required={isEditing && !isActive}>
                    {isEditing ? (
                      <div className="relative">
                        <Input
                          required
                          disabled={isActive}
                          value={code}
                          onChange={(e) => {
                            setCode(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                            setFormError(null);
                          }}
                          placeholder="Mã chương trình"
                          className={`text-accent h-10 font-mono text-sm font-bold tracking-wider transition-colors ${
                            suggestions.suggestedCode && suggestions.suggestedCode !== code
                              ? 'focus:border-accent border-slate-300 bg-amber-50/20 focus:bg-white'
                              : ''
                          } ${
                            code !== autoGeneratedCode && Boolean(autoGeneratedCode)
                              ? suggestions.suggestedCode && suggestions.suggestedCode !== code
                                ? 'pr-16'
                                : 'pr-9'
                              : suggestions.suggestedCode && suggestions.suggestedCode !== code
                                ? 'pr-9'
                                : ''
                          }`}
                        />
                        <div className="absolute top-1/2 right-2 z-20 flex -translate-y-1/2 items-center gap-0.5">
                          {!isActive &&
                            code !== autoGeneratedCode &&
                            Boolean(autoGeneratedCode) && (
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
                                      setCode(suggestions.suggestedCode);
                                      setFormError(null);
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
                    ) : (
                      <div className="bg-bg text-accent flex h-10 items-center rounded-lg border border-slate-200/80 px-3 font-mono text-sm font-bold tracking-wider">
                        {program.code}
                      </div>
                    )}
                  </FormField>
                </div>

                <FormField label="MÔ TẢ" className="flex flex-1 flex-col">
                  {isEditing ? (
                    <Textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Mô tả mục tiêu đào tạo, đối tượng tuyển sinh và các yêu cầu cơ bản..."
                      className="min-h-[80px] flex-1 text-sm leading-relaxed"
                    />
                  ) : (
                    <div className="bg-bg min-h-[80px] flex-1 rounded-lg border border-slate-200/80 p-3 text-sm leading-relaxed font-medium whitespace-pre-line text-slate-800">
                      {program.description || (
                        <span className="font-normal text-slate-400 italic">
                          Chưa có mô tả cho chương trình này.
                        </span>
                      )}
                    </div>
                  )}
                </FormField>
              </div>
            </div>

            {/* Right Column: Quy mô & Người phụ trách (5 cols) */}
            <div className="flex h-full flex-col gap-5 lg:col-span-5">
              {/* Section 2: Scale & Classes */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                <div className="space-y-4">
                  {/* Student Notice if no class assigned */}
                  {isStudent && classes.length === 0 && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                      <Info className="mt-0.5 size-4 shrink-0 text-amber-700" />
                      <div>
                        <p className="font-bold">Thông báo xếp lớp:</p>
                        <p className="mt-0.5 leading-relaxed">
                          Bạn đã trúng tuyển vào chương trình KSTN nhưng hiện chưa được xếp lớp. Vui
                          lòng theo dõi thông báo từ Khoa.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Class List & Actions Header */}
                  <div className="border-t border-slate-100 pt-3">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                        DANH SÁCH LỚP HỌC
                      </span>
                      {isEditing && canManageClasses && (
                        <button
                          type="button"
                          onClick={handleOpenAddClassModal}
                          className="bg-accent hover:bg-accent-strong flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <Plus className="size-3" /> Thêm lớp
                        </button>
                      )}
                    </div>

                    {/* Classes Scrollable List */}
                    {classesQuery.isLoading && (
                      <div className="flex h-24 items-center justify-center text-xs text-slate-500">
                        Đang tải danh sách lớp...
                      </div>
                    )}

                    {!classesQuery.isLoading && classes.length === 0 && (
                      <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
                        Chưa có lớp nào trong chương trình.
                      </div>
                    )}

                    {!classesQuery.isLoading && classes.length > 0 && (
                      <div className="flex max-h-[320px] flex-col gap-2.5 overflow-y-auto pr-1">
                        {classes.map((cls) => {
                          const currentPerClassLimit = cls.capacity;
                          const clsMismatch = suggestions.mismatchedClasses?.find(
                            (m) => m.id === cls.id,
                          );

                          return (
                            <div
                              key={cls.id}
                              className={`flex shrink-0 flex-col gap-2 rounded-xl border p-3 text-xs transition-colors sm:flex-row sm:items-center sm:justify-between ${
                                clsMismatch
                                  ? 'border-slate-300 bg-amber-50/25'
                                  : 'border-slate-200/80 bg-slate-50/60'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-accent font-mono text-xs font-bold">
                                    {cls.code}
                                  </span>
                                  {isStudent && (
                                    <span className="py-0.2 rounded bg-emerald-100 px-1 text-[10px] font-bold text-emerald-800">
                                      Lớp của bạn
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] text-slate-600">
                                  Sĩ số:{' '}
                                  <strong className="text-slate-800">
                                    {cls.memberCount}
                                    {currentPerClassLimit ? ` / ${currentPerClassLimit}` : ''} sinh
                                    viên
                                  </strong>
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                {clsMismatch && isEditing && canManageClasses && (
                                  <div className="group/clsBulb relative flex items-center">
                                    <button
                                      type="button"
                                      className="flex size-7 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                                      title="Xem gợi ý mã lớp"
                                    >
                                      <Lightbulb className="size-3.5" />
                                    </button>
                                    <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex min-w-[220px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                                        <span className="truncate">
                                          Gợi ý:{' '}
                                          <strong className="font-mono font-semibold text-slate-900">
                                            {clsMismatch.suggestedCode}
                                          </strong>
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          updateClassMutation.mutate({
                                            classId: cls.id,
                                            data: {
                                              adminReason: isSystemAdmin
                                                ? 'Đồng bộ mã lớp theo khóa'
                                                : undefined,
                                              code: clsMismatch.suggestedCode,
                                              name: clsMismatch.suggestedCode,
                                            },
                                          });
                                        }}
                                        className="text-accent shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
                                      >
                                        Áp dụng
                                      </button>
                                    </div>
                                  </div>
                                )}
                                {isEditing && canManageClasses && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditClassModal(cls)}
                                      title="Chỉnh sửa mã lớp"
                                      className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                                    >
                                      <Edit className="size-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={cls.memberCount > 0}
                                      onClick={() => {
                                        if (cls.memberCount === 0) {
                                          setClassToDelete(cls);
                                        }
                                      }}
                                      title={
                                        cls.memberCount > 0
                                          ? 'Không thể xóa lớp đã có sinh viên'
                                          : 'Xóa lớp'
                                      }
                                      className={`rounded p-1 ${
                                        cls.memberCount > 0
                                          ? 'cursor-not-allowed text-slate-300'
                                          : 'text-rose-500 hover:bg-rose-100 hover:text-rose-700'
                                      }`}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  </>
                                )}
                                {!isEditing && (
                                  <Link
                                    href={`/dashboard/programs/${program.id}/classes/${cls.id}`}
                                  >
                                    <button
                                      type="button"
                                      title="Danh sách sinh viên"
                                      className="border-accent/30 text-accent hover:bg-accent flex h-7 items-center gap-1 rounded border bg-white px-2.5 text-xs font-semibold hover:text-white"
                                    >
                                      <ExternalLink className="size-3" /> Chi tiết
                                    </button>
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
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
                      NGƯỜI PHỤ TRÁCH
                    </span>
                    {isEditing && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCoordinatorModalOpen(true)}
                        className="text-accent h-7.5 border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50"
                      >
                        <UserPlus className="mr-1 size-3.5" />
                        {currentEditCoordinators.length > 0 ? 'Thay đổi' : '+ Phân công'}
                      </Button>
                    )}
                  </div>

                  {isEditing ? (
                    currentEditCoordinators.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {currentEditCoordinators.map((c) => (
                          <span
                            key={c.id}
                            className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50 py-1 pr-2.5 pl-1.5 text-xs font-medium text-slate-800 shadow-2xs"
                          >
                            <span className="bg-accent flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white">
                              {c.name.charAt(0)}
                            </span>
                            <span className="max-w-[150px] truncate font-semibold" title={c.name}>
                              {c.name}
                            </span>
                            {c.institutionalCode && (
                              <span className="py-0.2 rounded bg-slate-200/80 px-1 font-mono text-[10px] text-slate-700">
                                {c.institutionalCode}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setAssignedCoordinatorIds((prev) =>
                                  prev.filter((id) => id !== c.id),
                                )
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
                    )
                  ) : assignedCoordinators.length > 0 ? (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
                      {assignedCoordinators.map((c) => (
                        <li key={c.id} className="flex items-center gap-3 px-3.5 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {c.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-slate-500">
                              {[c.institutionalCode, c.email].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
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

              {/* Section 4: Đợt xét duyệt & Hồ sơ */}
              {!isEditing && (
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      ĐỢT XÉT DUYỆT
                    </span>
                    {canCreateCycle && (
                      <Link href={`/dashboard/admission-cycles/new?programId=${program.id}`}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-accent h-7.5 border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50"
                        >
                          <Plus className="mr-1 size-3.5" /> Thêm đợt
                        </Button>
                      </Link>
                    )}
                  </div>

                  {cyclesQuery.isLoading && (
                    <div className="py-4 text-center text-xs text-slate-500">
                      Đang tải danh sách đợt xét duyệt...
                    </div>
                  )}

                  {!cyclesQuery.isLoading && programCycles.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500">
                      Chưa có đợt xét duyệt nào cho chương trình này.
                    </div>
                  )}

                  {!cyclesQuery.isLoading && programCycles.length > 0 && (
                    <div className="flex max-h-[220px] flex-col gap-2 overflow-y-auto pr-1">
                      {programCycles.map((cycle) => (
                        <div
                          key={cycle.id}
                          className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs transition-colors hover:bg-slate-100/60"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-900" title={cycle.name}>
                              {cycle.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Năm học: {cycle.academicYear}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Link href={`/dashboard/admission-cycles/${cycle.id}/applications`}>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                              >
                                <ExternalLink className="mr-1 size-3" /> Đến đợt xét tuyển
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Add Class Modal */}
        {isAddClassModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setIsAddClassModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Thêm lớp KSTN mới</h3>
                <button
                  type="button"
                  onClick={() => setIsAddClassModalOpen(false)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleAddClassSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    MÃ LỚP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newClassCode}
                    onChange={(e) =>
                      setNewClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))
                    }
                    placeholder="VD: DHKTPM21AKSTN"
                    className="focus:border-accent mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm uppercase focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Mã lớp được tạo trực tiếp vào chương trình hiện tại.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SĨ SỐ TỐI ĐA <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={newClassCapacity}
                    onChange={(e) => setNewClassCapacity(e.target.value)}
                    placeholder="Ví dụ: 20"
                    className="focus:border-accent mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddClassModalOpen(false)}
                    disabled={createClassMutation.isPending}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={createClassMutation.isPending}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    {createClassMutation.isPending ? 'Đang tạo...' : 'Tạo lớp'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit / Customize Class Modal */}
        <ClassEditModal
          isOpen={Boolean(classToEdit)}
          onClose={() => setClassToEdit(null)}
          programId={programId}
          classItem={classToEdit}
          targetCohort={suggestions.targetCohort}
          isSystemAdmin={isSystemAdmin}
        />

        {/* Warning Modal Before Save if suggestions unresolved */}
        <ConfirmationModal
          isOpen={isConfirmSaveModalOpen}
          onClose={() => setIsConfirmSaveModalOpen(false)}
          onConfirm={() => {
            setIsConfirmSaveModalOpen(false);
            void handleSaveProgram(undefined, true);
          }}
          isLoading={isSaving}
          variant="warning"
          title="Lưu ý đồng bộ thông tin"
          description="Một số thông tin tên, mã hoặc lớp học chưa đồng bộ theo khóa tuyển sinh KSTN. Bạn có muốn tiếp tục lưu mà không áp dụng gợi ý?"
          confirmText="Vẫn lưu thay đổi"
          cancelText="Quay lại chỉnh sửa"
          maxWidth="md"
        >
          <div className="mt-3.5 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs text-slate-700">
            <div className="font-semibold text-slate-800">Chi tiết các mục chưa đồng bộ:</div>
            <ul className="space-y-2.5">
              {suggestions.suggestedName && suggestions.suggestedName !== name && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Tên chương trình: </span>
                    <strong className="text-slate-900">{name}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                      <strong className="font-semibold text-slate-700">
                        {suggestions.suggestedName}
                      </strong>
                    </div>
                  </div>
                </li>
              )}
              {suggestions.suggestedCode && suggestions.suggestedCode !== code && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Mã chương trình: </span>
                    <strong className="font-mono text-slate-900">{code}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                      <strong className="font-mono font-semibold text-slate-700">
                        {suggestions.suggestedCode}
                      </strong>
                    </div>
                  </div>
                </li>
              )}
              {isDraft &&
                suggestions.suggestedCohort &&
                suggestions.suggestedCohort !== entryCohortNumber && (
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
              {suggestions.mismatchedClasses && suggestions.mismatchedClasses.length > 0 && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Mã lớp học: </span>
                    <strong className="text-slate-900">
                      {suggestions.mismatchedClasses.length} lớp
                    </strong>{' '}
                    chưa đồng bộ theo khóa K{suggestions.targetCohort} (
                    <span className="font-mono font-medium text-slate-800">
                      {suggestions.mismatchedClasses.map((c) => c.code).join(', ')}
                    </span>
                    )
                  </div>
                </li>
              )}
            </ul>

            <div className="border-t border-slate-200/80 pt-3">
              <button
                type="button"
                onClick={async () => {
                  setIsConfirmSaveModalOpen(false);
                  const newName = suggestions.suggestedName || name;
                  const newCode = suggestions.suggestedCode || code;
                  const newCohort = suggestions.suggestedCohort || entryCohortNumber;
                  if (suggestions.suggestedName) {
                    setName(suggestions.suggestedName);
                  }
                  if (suggestions.suggestedCode) {
                    setCode(suggestions.suggestedCode);
                  }
                  if (isDraft && suggestions.suggestedCohort) {
                    setEntryCohortNumber(suggestions.suggestedCohort);
                  }
                  if (suggestions.mismatchedClasses?.length) {
                    await handleSyncAllClassCodes();
                  }
                  await handleSaveProgram(undefined, true, {
                    name: newName,
                    code: newCode,
                    entryCohortNumber: newCohort,
                  });
                }}
                className="text-accent inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold shadow-2xs transition-colors hover:bg-slate-50"
              >
                <Lightbulb className="size-3.5 text-amber-500" />
                Đồng bộ tất cả & Lưu ngay
              </button>
            </div>
          </div>
        </ConfirmationModal>

        {/* Delete Class Confirmation Modal */}
        <ConfirmationModal
          isOpen={Boolean(classToDelete)}
          onClose={() => setClassToDelete(null)}
          onConfirm={() => {
            if (classToDelete) {
              deleteClassMutation.mutate({
                classId: classToDelete.id,
                reason: isSystemAdmin ? 'Admin delete empty class' : undefined,
              });
            }
          }}
          isLoading={deleteClassMutation.isPending}
          variant="destructive"
          title="Xóa lớp KSTN"
          description={
            classToDelete
              ? `Bạn có chắc chắn muốn xóa lớp "${classToDelete.code}"? Chỉ có thể xóa lớp khi lớp không còn sinh viên nào.`
              : ''
          }
          confirmText="Xác nhận xóa lớp"
        />

        {/* Delete Program Confirmation Modal */}
        <ConfirmationModal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            if (!deleteProgramMutation.isPending) {
              setIsDeleteModalOpen(false);
              setDeletePassword('');
              setDeleteAdminReason('');
              setDeleteError(null);
            }
          }}
          onConfirm={async () => {
            if (!deletePassword.trim()) {
              setDeleteError('Vui lòng nhập mật khẩu xác nhận.');
              return;
            }
            if (isSystemAdmin && !deleteAdminReason.trim()) {
              setDeleteError('Quản trị viên hệ thống phải nhập lý do xóa chương trình.');
              return;
            }
            setDeleteError(null);
            await deleteProgramMutation.mutateAsync();
          }}
          isLoading={deleteProgramMutation.isPending}
          variant="destructive"
          title="Xác nhận xóa chương trình"
          description={
            program
              ? `Bạn có chắc chắn muốn xóa vĩnh viễn chương trình "${program.name}" (${program.code})? Toàn bộ dữ liệu liên quan sẽ bị xóa và hành động này không thể hoàn tác.`
              : ''
          }
          confirmText="Xác nhận xóa vĩnh viễn"
        >
          <div className="mt-4 space-y-3 text-left">
            {deleteError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700"
              >
                {deleteError}
              </div>
            )}
            <div>
              <label
                htmlFor="delete-program-password"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Mật khẩu xác nhận <span className="text-rose-500">*</span>
              </label>
              <Input
                id="delete-program-password"
                type="password"
                value={deletePassword}
                onChange={(e) => {
                  setDeletePassword(e.target.value);
                  setDeleteError(null);
                }}
                placeholder="Nhập mật khẩu tài khoản của bạn để xác thực"
                className="h-9 text-xs"
                disabled={deleteProgramMutation.isPending}
                autoFocus
              />
            </div>
            {isSystemAdmin && (
              <div>
                <label
                  htmlFor="delete-program-reason"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Lý do thực hiện (Quản trị viên) <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="delete-program-reason"
                  type="text"
                  value={deleteAdminReason}
                  onChange={(e) => {
                    setDeleteAdminReason(e.target.value);
                    setDeleteError(null);
                  }}
                  placeholder="Nhập lý do xóa chương trình..."
                  className="h-9 text-xs"
                  disabled={deleteProgramMutation.isPending}
                />
              </div>
            )}
          </div>
        </ConfirmationModal>

        {/* Coordinator Selection Modal */}
        <CoordinatorModal
          isOpen={isCoordinatorModalOpen}
          onClose={() => setIsCoordinatorModalOpen(false)}
          onSave={(ids) => setAssignedCoordinatorIds(ids)}
          selectedIds={assignedCoordinatorIds}
          coordinators={availableCoordinators}
          majorName={selectedMajorName}
        />

        {/* Program Proposal PDF Export */}
        {proposalDetail && (
          <ProposalAppendixPdfDialog
            isOpen={isProposalPdfModalOpen}
            onClose={() => setIsProposalPdfModalOpen(false)}
            detail={proposalDetail}
          />
        )}

        {/* Submit Proposal Modal for the entire program */}
        {(activeAdmissionCycle || primaryCycle) && (
          <SubmitProposalModal
            isOpen={isSubmitProposalModalOpen}
            onClose={() => setIsSubmitProposalModalOpen(false)}
            candidateCount={proposalDetail?.candidates?.length ?? 0}
            onSubmit={(notes) => submitProposalMutation.mutate(notes)}
            isPending={submitProposalMutation.isPending}
          />
        )}

        {/* Rector Decision Modal for BGH approval */}
        <RectorDecisionModal
          isOpen={isRectorModalOpen}
          onClose={() => setIsRectorModalOpen(false)}
          onSubmit={(input) => decideProposalMutation.mutate(input)}
          isPending={decideProposalMutation.isPending}
        />

        {/* Reject Proposal Modal */}
        <RejectProposalModal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          onSubmit={(notes) => decideProposalMutation.mutate({ action: 'REJECT', notes })}
          isPending={decideProposalMutation.isPending}
          roleName={isSchoolLeadership ? 'Ban Giám hiệu' : 'Phòng Đào tạo'}
        />

        {/* Forward Proposal Modal for Academic Affairs */}
        <ForwardProposalModal
          isOpen={isForwardModalOpen}
          onClose={() => setIsForwardModalOpen(false)}
          onSubmit={(notes) => forwardProposalMutation.mutate(notes)}
          isPending={forwardProposalMutation.isPending}
        />
      </div>
    </main>
  );
}
