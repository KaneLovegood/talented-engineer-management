'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import type { AuthUser } from '@/features/auth/types/auth.types';
import { getFaculties, getMajors } from '@/features/departments/api/departments.api';
import { buildTemplateScopes } from '@/features/template-library/components/template-builder.types';

interface UseTemplateBuilderScopeParams {
  canCreateTemplate: boolean;
  isSystemAdmin: boolean;
  scopeValue: string;
  setMajorCode: (code: string) => void;
  setManagingDepartment: (code: string) => void;
  setPublicationScope: (scope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR') => void;
  setScopeValue: (value: string) => void;
  user: AuthUser | null;
  validType: boolean;
}

/**
 * Tải danh sách Khoa/Ngành và tự động gán phạm vi mặc định theo vai trò của người tạo mẫu.
 */
export function useTemplateBuilderScope({
  canCreateTemplate,
  isSystemAdmin,
  scopeValue,
  setMajorCode,
  setManagingDepartment,
  setPublicationScope,
  setScopeValue,
  user,
  validType,
}: UseTemplateBuilderScopeParams) {
  const roles = useMemo(() => user?.roleCodes ?? [], [user?.roleCodes]);
  const isMajorOnly =
    (roles.includes('MAJOR_HEAD') || roles.includes('KSTN_PROGRAM_COORDINATOR')) &&
    !isSystemAdmin &&
    !roles.includes('SCHOOL_LEADERSHIP') &&
    !roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') &&
    !roles.includes('FACULTY_ADMINISTRATOR') &&
    !roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE');

  const isFacultyOnly =
    (roles.includes('FACULTY_ADMINISTRATOR') ||
      roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')) &&
    !isSystemAdmin &&
    !roles.includes('SCHOOL_LEADERSHIP') &&
    !roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');

  const facultiesQuery = useQuery({
    queryKey: ['departments', 'faculties'],
    queryFn: () => getFaculties(),
    staleTime: 5 * 60 * 1000,
  });

  const majorsQuery = useQuery({
    queryKey: ['departments', 'majors'],
    queryFn: () => getMajors(),
    staleTime: 5 * 60 * 1000,
  });

  const faculties = facultiesQuery.data ?? [];
  const majors = useMemo(() => majorsQuery.data ?? [], [majorsQuery.data]);

  useEffect(() => {
    if (isMajorOnly && user?.majorCodes?.[0]) {
      const code = user.majorCodes[0];
      setMajorCode(code);
      setPublicationScope('SECTOR');
      const foundMajor = majors.find((m) => m.code === code);
      if (foundMajor?.facultyCode) {
        setManagingDepartment(foundMajor.facultyCode);
      }
    } else if (isFacultyOnly && user?.facultyCodes?.[0]) {
      const code = user.facultyCodes[0];
      setManagingDepartment(code);
      setPublicationScope('DEPARTMENT');
      const firstMajor = majors.find((m) => m.facultyCode === code);
      if (firstMajor) {
        setMajorCode(firstMajor.code);
      }
    } else if (isSystemAdmin || roles.includes('SCHOOL_LEADERSHIP')) {
      setPublicationScope('SCHOOL_WIDE');
    }
  }, [
    user,
    isMajorOnly,
    isFacultyOnly,
    isSystemAdmin,
    roles,
    majors,
    setMajorCode,
    setManagingDepartment,
    setPublicationScope,
  ]);

  const scopes = useMemo(
    () =>
      validType && canCreateTemplate
        ? buildTemplateScopes({
            isSystemAdmin,
            roles,
            isMajorOnly,
            isFacultyOnly,
            faculties: facultiesQuery.data ?? [],
            majors: majorsQuery.data ?? [],
            userFacultyCodes: user?.facultyCodes,
            userMajorCodes: user?.majorCodes,
          })
        : [],
    [
      validType,
      canCreateTemplate,
      isSystemAdmin,
      roles,
      isMajorOnly,
      isFacultyOnly,
      facultiesQuery.data,
      majorsQuery.data,
      user?.facultyCodes,
      user?.majorCodes,
    ],
  );

  useEffect(() => {
    if (scopes.length === 0) {
      return;
    }
    if (!scopeValue || !scopes.some((s) => s.value === scopeValue)) {
      if (isMajorOnly && user?.majorCodes?.[0]) {
        const majorScope = scopes.find((s) => s.majorCode === user.majorCodes[0]);
        if (majorScope) {
          setScopeValue(majorScope.value);
          return;
        }
      }
      if (isFacultyOnly && user?.facultyCodes?.[0]) {
        const facultyScope = scopes.find((s) => s.facultyCode === user.facultyCodes[0]);
        if (facultyScope) {
          setScopeValue(facultyScope.value);
          return;
        }
      }
      setScopeValue(scopes[0].value);
    }
  }, [scopes, scopeValue, isMajorOnly, isFacultyOnly, user, setScopeValue]);

  return {
    faculties,
    isFacultyOnly,
    isLoadingScopes: facultiesQuery.isLoading || majorsQuery.isLoading,
    isMajorOnly,
    majors,
    scopes,
    selectedScope: scopes.find((scope) => scope.value === scopeValue),
  };
}
