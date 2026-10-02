import { queryOptions } from '@tanstack/react-query';

import {
  getArchivedPrograms,
  getMyClass,
  getMyStudentProfile,
  getPaginatedPrograms,
  getProgram,
  getProgramCreationOptions,
  getPrograms,
  listClassStudents,
  listMyClassMembers,
  listProgramClasses,
} from '@/features/programs/api/programs.api';
import type {
  ListClassStudentsParams,
  ListProgramsParams,
} from '@/features/programs/types/programs.types';

export const programQueryKeys = {
  all: ['programs'] as const,
  classes: (programId: string) => ['programs', programId, 'classes'] as const,
  classStudents: (programId: string, classId: string, params?: ListClassStudentsParams) =>
    params !== undefined
      ? (['programs', programId, 'classes', classId, 'students', params] as const)
      : (['programs', programId, 'classes', classId, 'students'] as const),
  creationOptions: () => ['programs', 'creation-options'] as const,
  detail: (programId: string) => ['programs', 'detail', programId] as const,
  list: (archived = false) => ['programs', 'list', archived] as const,
  myClass: () => ['programs', 'student-me', 'class'] as const,
  myClassMembers: (params?: ListClassStudentsParams) =>
    params !== undefined
      ? (['programs', 'student-me', 'class', 'members', params] as const)
      : (['programs', 'student-me', 'class', 'members'] as const),
  myProfile: () => ['programs', 'student-profiles', 'me'] as const,
};

export const programsQueryOptions = (archived = false) =>
  queryOptions({
    queryFn: archived ? getArchivedPrograms : getPrograms,
    queryKey: programQueryKeys.list(archived),
  });

export const paginatedProgramsQueryOptions = (params: ListProgramsParams = {}) =>
  queryOptions({
    queryFn: () => getPaginatedPrograms(params),
    queryKey: ['programs', 'paginated', params] as const,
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

export const myClassQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getMyClass,
    queryKey: programQueryKeys.myClass(),
  });

export const myClassMembersQueryOptions = (params?: ListClassStudentsParams, enabled = true) =>
  queryOptions({
    enabled,
    queryFn: () => listMyClassMembers(params),
    queryKey: programQueryKeys.myClassMembers(params),
  });
