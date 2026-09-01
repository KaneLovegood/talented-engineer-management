import { queryOptions } from '@tanstack/react-query';

import {
  getCriteriaProfile,
  getCriteriaProfiles,
  getMyStudentProfile,
  getProgram,
  getProgramCreationOptions,
  getPrograms,
  listClassStudents,
  listProgramClasses,
} from '@/features/programs/api/programs.api';
import type { ListClassStudentsParams } from '@/features/programs/types/programs.types';

export const programQueryKeys = {
  all: ['programs'] as const,
  classes: (programId: string) => ['programs', programId, 'classes'] as const,
  classStudents: (
    programId: string,
    classId: string,
    params?: ListClassStudentsParams,
  ) =>
    params !== undefined
      ? (['programs', programId, 'classes', classId, 'students', params] as const)
      : (['programs', programId, 'classes', classId, 'students'] as const),
  creationOptions: () => ['programs', 'creation-options'] as const,
  criteriaProfiles: () => ['programs', 'criteria-profiles'] as const,
  detail: (programId: string) => ['programs', 'detail', programId] as const,
  list: () => ['programs', 'list'] as const,
  myProfile: () => ['programs', 'student-profiles', 'me'] as const,
};

export const criteriaProfileQueryOptions = (profileId: string) =>
  queryOptions({
    enabled: false && Boolean(profileId),
    queryFn: () => getCriteriaProfile(profileId),
    queryKey: ['programs', 'removed-criteria-profile', profileId] as const,
  });
export const criteriaProfilesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getCriteriaProfiles,
    queryKey: programQueryKeys.criteriaProfiles(),
  });

export const programsQueryOptions = () =>
  queryOptions({
    queryFn: getPrograms,
    queryKey: programQueryKeys.list(),
  });

export const programCreationOptionsQueryOptions = () =>
  queryOptions({
    queryFn: getProgramCreationOptions,
    queryKey: programQueryKeys.creationOptions(),
  });

export const programDetailQueryOptions = (programId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(programId),
    queryFn: () => getProgram(programId),
    queryKey: programQueryKeys.detail(programId),
  });

export const programClassesQueryOptions = (programId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(programId),
    queryFn: () => listProgramClasses(programId),
    queryKey: programQueryKeys.classes(programId),
  });

export const classStudentsQueryOptions = (
  programId: string,
  classId: string,
  params?: ListClassStudentsParams,
  enabled = true,
) =>
  queryOptions({
    enabled: enabled && Boolean(programId) && Boolean(classId),
    queryFn: () => listClassStudents(programId, classId, params),
    queryKey: programQueryKeys.classStudents(programId, classId, params),
  });

export const myProfileQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getMyStudentProfile,
    queryKey: programQueryKeys.myProfile(),
  });
