import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { getFaculties, getLecturers, getMajors, getStudents } from '../api/departments.api';
import type { ListLecturersParams, ListStudentsParams } from '../types/departments.types';

export const departmentQueryKeys = {
  all: ['departments'] as const,
  faculties: () => ['departments', 'faculties'] as const,
  lecturers: (params: ListLecturersParams = {}) => ['departments', 'lecturers', params] as const,
  majors: (facultyCode?: string) => ['departments', 'majors', facultyCode] as const,
  students: (params: ListStudentsParams = {}) => ['departments', 'students', params] as const,
};

export const facultiesQueryOptions = () =>
  queryOptions({
    queryFn: getFaculties,
    queryKey: departmentQueryKeys.faculties(),
    staleTime: 1000 * 60 * 5,
  });

export const majorsQueryOptions = (facultyCode?: string) =>
  queryOptions({
    queryFn: () => getMajors(facultyCode),
    queryKey: departmentQueryKeys.majors(facultyCode),
    staleTime: 1000 * 60 * 5,
  });

export const lecturersQueryOptions = (params: ListLecturersParams = {}) =>
  queryOptions({
    placeholderData: keepPreviousData,
    queryFn: () => getLecturers(params),
    queryKey: departmentQueryKeys.lecturers(params),
  });

export const studentsQueryOptions = (params: ListStudentsParams = {}) =>
  queryOptions({
    placeholderData: keepPreviousData,
    queryFn: () => getStudents(params),
    queryKey: departmentQueryKeys.students(params),
  });
