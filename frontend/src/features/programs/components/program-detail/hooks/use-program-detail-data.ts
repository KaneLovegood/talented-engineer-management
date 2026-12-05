'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getCycleProposal } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCyclesQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  programClassesQueryOptions,
  programCreationOptionsQueryOptions,
  programDetailQueryOptions,
} from '@/features/programs/hooks/programs.queries';

// Queries + quyền + dữ liệu dẫn xuất của màn hình chi tiết chương trình,
// tách từ program-detail-view.tsx (không đổi logic).
export function useProgramDetailData(programId: string) {
  const { canCreate, canRead, canUpdate, canDelete, hasAnyPermission, user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const roleCodes = user?.roleCodes ?? [];
  const hasProposalApprove =
    isSystemAdmin || hasAnyPermission('PROPOSAL_APPROVE', 'PROGRAM_APPROVE');
  const canReadProposal = isSystemAdmin || hasAnyPermission('PROPOSAL_READ', 'PROPOSAL_APPROVE');
  const canReadCycles = isSystemAdmin || canRead('PROGRAM_CYCLE');
  const isSchoolLeadership =
    isSystemAdmin || (roleCodes.includes('SCHOOL_LEADERSHIP') && hasProposalApprove);
  // These roles receive ended cycles from the existing cycle list API.
  const canViewCycleHistory = roleCodes.some((role) =>
    [
      'MAJOR_HEAD',
      'KSTN_PROGRAM_COORDINATOR',
      'FACULTY_ADMINISTRATOR',
      'FACULTY_LEADERSHIP_REPRESENTATIVE',
      'SYSTEM_ADMINISTRATOR',
      'SCHOOL_LEADERSHIP',
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    ].includes(role),
  );
  const isAcademicAffairs =
    isSystemAdmin || (!roleCodes.includes('SCHOOL_LEADERSHIP') && hasProposalApprove);
  const isFaculty =
    roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') ||
    roleCodes.includes('MAJOR_HEAD') ||
    roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
    roleCodes.includes('FACULTY_ADMINISTRATOR') ||
    isSystemAdmin;

  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));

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
  const canSubmitProposal =
    !!program &&
    (isSystemAdmin ||
      canCreate('PROPOSAL', {
        facultyCode: program.facultyCode,
        majorCode: program.majorCode,
      }));
  const canCreateCycle = canCreate('PROGRAM_CYCLE', {
    facultyCode: program?.facultyCode,
    majorCode: program?.majorCode,
  });
  const hasAnyAction = canEditProgram || canCreateCycle || canDeleteProgram;

  // Cycles for this program
  const cyclesQuery = useQuery(
    admissionCyclesQueryOptions({ programId: program?.id }, Boolean(program?.id) && canReadCycles),
  );
  const programCycles = useMemo(
    () => (cyclesQuery.data ?? []).filter((cycle) => cycle.programId === program?.id),
    [cyclesQuery.data, program?.id],
  );

  const activeProgramCycles = useMemo(
    () => programCycles.filter((c) => c.status !== 'ENDED'),
    [programCycles],
  );

  // Find active admission cycle (new admission or supplementary admission)
  const activeAdmissionCycle = useMemo(() => {
    return (
      programCycles.find(
        (c) => c.type === 'ADMISSION' && (c.status === 'IN_PROGRESS' || c.status === 'DRAFT'),
      ) ?? null
    );
  }, [programCycles]);

  const primaryCycle = activeAdmissionCycle ?? activeProgramCycles[0] ?? null;

  // Proposal query & Program-level approval workflow states
  const proposalQuery = useQuery({
    enabled: Boolean(primaryCycle?.id) && canReadProposal,
    queryKey: ['program-cycles', primaryCycle?.id, 'proposal'],
    queryFn: () => getCycleProposal(primaryCycle!.id),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  // Capabilities
  const canManageClasses = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (!canEditProgram) {
      return false;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      return user.programIds?.length
        ? user.programIds.includes(program.id)
        : Boolean(user.majorCodes?.includes(program.majorCode));
    }
    return false;
  }, [canEditProgram, user, program]);

  // Options Query for faculties and majors (System Admin)
  const optionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: isSystemAdmin,
  });

  const faculties = optionsQuery.data?.faculties;

  const majors = optionsQuery.data?.majors;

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

  const hasEnrolledStudents = useMemo(
    () => classes.some((cls) => (cls.memberCount ?? 0) > 0),
    [classes],
  );

  return {
    activeAdmissionCycle,
    canCreateCycle,
    canDeleteProgram,
    canEditProgram,
    canManageClasses,
    canReadProposal,
    canSubmitProposal,
    canViewCycleHistory,
    capacityStats,
    classes,
    classesQuery,
    cyclesQuery,
    faculties,
    hasAnyAction,
    hasEnrolledStudents,
    isAcademicAffairs,
    isActive,
    isFaculty,
    isSchoolLeadership,
    isStudent,
    isSystemAdmin,
    majors,
    optionsQuery,
    primaryCycle,
    program,
    programCycles,
    programQuery,
    proposalDetail,
    proposalQuery,
    proposalStatus,
    roleCodes,
    user,
  };
}

export type ProgramDetailData = ReturnType<typeof useProgramDetailData>;
