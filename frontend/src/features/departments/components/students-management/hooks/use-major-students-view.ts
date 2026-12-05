'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  createStudent,
  deleteStudent,
  exportStudentsExcel,
  importStudentsExcel,
  updateStudent,
} from '@/features/departments/api/departments.api';
import { formatStudentCohort } from '@/features/departments/components/major-students-table';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
  studentsQueryOptions,
} from '@/features/departments/hooks/departments.queries';
import { evaluateUserDepartmentScope } from '@/features/departments/lib/department-scope';
import type {
  CreateStudentInput,
  Student,
  UpdateStudentInput,
} from '@/features/departments/types/departments.types';
import { useDebounce } from '@/hooks/use-debounce';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import { DEFAULT_COHORT_OPTIONS, type MajorStudentSortField } from '../lib/students-view-constants';

export function useMajorStudentsView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();
  const userFacultyCodes = useMemo(() => user?.facultyCodes ?? [], [user?.facultyCodes]);
  const userMajorCodes = useMemo(() => user?.majorCodes ?? [], [user?.majorCodes]);

  const {
    canCreateStudents,
    canDeleteStudents,
    canManageStudents,
    canUpdateStudents,
    isAllScope,
    isFacultyScope,
    isMajorScope,
  } = useMemo(() => evaluateUserDepartmentScope(user, isSystemAdmin), [isSystemAdmin, user]);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = useMemo(() => facultiesQuery.data ?? [], [facultiesQuery.data]);

  const availableFaculties = useMemo(() => {
    if (isAllScope) {
      return faculties;
    }
    if (userFacultyCodes.length > 0) {
      const filtered = faculties.filter((f) => userFacultyCodes.includes(f.code));
      if (filtered.length > 0) {
        return filtered;
      }
      return userFacultyCodes.map((code) => ({ code, isActive: true, name: code }));
    }
    return faculties;
  }, [faculties, isAllScope, userFacultyCodes]);

  const isFacultyLocked = !isAllScope && availableFaculties.length <= 1;

  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('ALL');
  const [selectedMajorCode, setSelectedMajorCode] = useState<string>('ALL');
  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<MajorStudentSortField>('studentCode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_majors_students', 'list');

  // Modal states
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const effectiveSelectedFacultyCode = useMemo(() => {
    if (isFacultyLocked) {
      return availableFaculties[0]?.code ?? userFacultyCodes[0] ?? 'ALL';
    }
    if (
      selectedFacultyCode !== 'ALL' &&
      availableFaculties.some((f) => f.code === selectedFacultyCode)
    ) {
      return selectedFacultyCode;
    }
    return 'ALL';
  }, [availableFaculties, isFacultyLocked, selectedFacultyCode, userFacultyCodes]);

  const apiFacultyCode =
    effectiveSelectedFacultyCode !== 'ALL' ? effectiveSelectedFacultyCode : undefined;

  const majorsQuery = useQuery(majorsQueryOptions(apiFacultyCode));
  const availableMajors = useMemo(() => {
    const majors = majorsQuery.data ?? [];
    if (isAllScope || isFacultyScope) {
      return majors;
    }
    return majors.filter((major) => userMajorCodes.includes(major.code));
  }, [isAllScope, isFacultyScope, majorsQuery.data, userMajorCodes]);

  const isMajorLocked = !isAllScope && !isFacultyScope && availableMajors.length <= 1;

  const effectiveSelectedMajorCode = useMemo(() => {
    if (isMajorLocked) {
      return availableMajors[0]?.code ?? userMajorCodes[0] ?? 'ALL';
    }
    if (selectedMajorCode !== 'ALL' && availableMajors.some((m) => m.code === selectedMajorCode)) {
      return selectedMajorCode;
    }
    return 'ALL';
  }, [availableMajors, isMajorLocked, selectedMajorCode, userMajorCodes]);

  const apiMajorCode =
    effectiveSelectedMajorCode !== 'ALL' ? effectiveSelectedMajorCode : undefined;

  const studentsQuery = useQuery(
    studentsQueryOptions({
      cohort: selectedCohort !== 'ALL' ? selectedCohort : undefined,
      facultyCode: apiFacultyCode,
      limit: pageSize,
      majorCode: apiMajorCode,
      page,
      search: debouncedSearch.trim() || undefined,
    }),
  );

  const students = useMemo(() => studentsQuery.data?.items ?? [], [studentsQuery.data?.items]);
  const pagination = studentsQuery.data?.pagination;
  const error = studentsQuery.error ? getApiErrorMessage(studentsQuery.error) : null;

  const facultyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const faculty of faculties) {
      map.set(faculty.code, faculty.name);
    }
    for (const faculty of availableFaculties) {
      if (!map.has(faculty.code)) {
        map.set(faculty.code, faculty.name);
      }
    }
    return map;
  }, [availableFaculties, faculties]);

  const majorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const major of majorsQuery.data ?? []) {
      map.set(major.code, major.name);
    }
    for (const major of availableMajors) {
      if (!map.has(major.code)) {
        map.set(major.code, major.name);
      }
    }
    return map;
  }, [availableMajors, majorsQuery.data]);

  const cohortOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_COHORT_OPTIONS);
    for (const student of students) {
      const cohort = formatStudentCohort(student);
      if (cohort && cohort !== '-') {
        set.add(cohort);
      }
    }
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [students]);

  const isStudentInScope = useCallback(
    (student: Student) => {
      if (isSystemAdmin || isAllScope) {
        return true;
      }
      if (isFacultyScope) {
        return (
          Boolean(student.facultyCode && userFacultyCodes.includes(student.facultyCode)) ||
          availableMajors.some((m) => m.code === student.majorCode)
        );
      }
      return userMajorCodes.includes(student.majorCode);
    },
    [availableMajors, isAllScope, isFacultyScope, isSystemAdmin, userFacultyCodes, userMajorCodes],
  );

  const canEditStudent = useCallback(
    (student: Student) => canUpdateStudents && isStudentInScope(student),
    [canUpdateStudents, isStudentInScope],
  );

  const canDeleteStudent = useCallback(
    (student: Student) => canDeleteStudents && isStudentInScope(student),
    [canDeleteStudents, isStudentInScope],
  );

  const canManageStudent = useCallback(
    (student: Student) => canEditStudent(student) || canDeleteStudent(student),
    [canDeleteStudent, canEditStudent],
  );

  const manageableMajors = useMemo(() => {
    if (isSystemAdmin) {
      return availableMajors;
    }
    if (!canCreateStudents) {
      return [];
    }
    if (isAllScope || isFacultyScope) {
      return availableMajors;
    }
    return availableMajors.filter((m) => userMajorCodes.includes(m.code));
  }, [
    availableMajors,
    canCreateStudents,
    isAllScope,
    isFacultyScope,
    isSystemAdmin,
    userMajorCodes,
  ]);

  const defaultManageMajorCode = useMemo(() => {
    if (
      effectiveSelectedMajorCode !== 'ALL' &&
      manageableMajors.some((m) => m.code === effectiveSelectedMajorCode)
    ) {
      return effectiveSelectedMajorCode;
    }
    return manageableMajors[0]?.code ?? '';
  }, [effectiveSelectedMajorCode, manageableMajors]);

  const exportableMajor = useMemo(() => {
    if (effectiveSelectedMajorCode !== 'ALL') {
      return availableMajors.find((m) => m.code === effectiveSelectedMajorCode) ?? null;
    }
    return availableMajors.length === 1 ? availableMajors[0] : null;
  }, [availableMajors, effectiveSelectedMajorCode]);

  const handleSort = (field: MajorStudentSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'studentCode') {
        cmp = a.studentCode.localeCompare(b.studentCode, 'vi');
      } else if (sortField === 'fullName') {
        cmp = a.fullName.localeCompare(b.fullName, 'vi');
      } else if (sortField === 'cohort') {
        cmp = formatStudentCohort(a).localeCompare(formatStudentCohort(b), 'vi');
      } else if (sortField === 'major') {
        cmp = (a.majorName || a.majorCode).localeCompare(b.majorName || b.majorCode, 'vi');
      } else if (sortField === 'dateOfBirth') {
        cmp = (a.dateOfBirth || '').localeCompare(b.dateOfBirth || '');
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [students, sortField, sortDirection]);

  const invalidateStudents = () =>
    queryClient.invalidateQueries({ queryKey: departmentQueryKeys.all });

  const createMutation = useMutation({
    mutationFn: ({ input, majorCode }: { input: CreateStudentInput; majorCode: string }) =>
      createStudent(majorCode, input),
    onSuccess: () => {
      void invalidateStudents();
      notification.success('Đã thêm sinh viên vào ngành thành công.');
      setIsCreateModalOpen(false);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể thêm sinh viên.' }));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      input,
      majorCode,
      studentCode,
    }: {
      input: UpdateStudentInput;
      majorCode: string;
      studentCode: string;
    }) => updateStudent(majorCode, studentCode, input),
    onSuccess: () => {
      void invalidateStudents();
      notification.success('Đã cập nhật thông tin sinh viên.');
      setEditingStudent(null);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể cập nhật sinh viên.' }));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ majorCode, studentCode }: { majorCode: string; studentCode: string }) =>
      deleteStudent(majorCode, studentCode),
    onSuccess: () => {
      void invalidateStudents();
      notification.success('Đã xóa sinh viên khỏi ngành.');
      setDeletingStudent(null);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xóa sinh viên.' }));
    },
  });

  const importMutation = useMutation({
    mutationFn: ({ file, majorCode }: { file: File; majorCode: string }) =>
      importStudentsExcel(majorCode, file),
    onSuccess: (result) => {
      void invalidateStudents();
      if (result.errors.length === 0) {
        notification.success(`Đã nhập ${result.importedCount}/${result.totalRows} sinh viên.`);
      } else {
        notification.warning(
          `Đã nhập ${result.importedCount}/${result.totalRows} sinh viên (${result.errors.length} dòng lỗi).`,
        );
      }
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể nhập file Excel.' }));
    },
  });

  const handleExportExcel = async () => {
    if (!exportableMajor) {
      notification.info('Vui lòng chọn 1 ngành cụ thể để xuất danh sách Excel.');
      return;
    }
    try {
      setIsExporting(true);
      await exportStudentsExcel(exportableMajor.code, exportableMajor.name);
      notification.success(`Đã xuất danh sách sinh viên ngành ${exportableMajor.name}.`);
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xuất file Excel.' }));
    } finally {
      setIsExporting(false);
    }
  };

  const isFilterActive =
    Boolean(search.trim()) ||
    (!isFacultyLocked && effectiveSelectedFacultyCode !== 'ALL') ||
    (!isMajorLocked && effectiveSelectedMajorCode !== 'ALL') ||
    selectedCohort !== 'ALL';

  const handleResetFilters = () => {
    setSearch('');
    if (!isFacultyLocked) {
      setSelectedFacultyCode('ALL');
    }
    if (!isMajorLocked) {
      setSelectedMajorCode('ALL');
    }
    setSelectedCohort('ALL');
    setPage(1);
  };

  return {
    availableFaculties,
    availableMajors,
    canCreateStudents,
    canDeleteStudent,
    canDeleteStudents,
    canEditStudent,
    canManageStudent,
    canManageStudents,
    canUpdateStudents,
    cohortOptions,
    createMutation,
    defaultManageMajorCode,
    deleteMutation,
    deletingStudent,
    editingStudent,
    effectiveSelectedFacultyCode,
    effectiveSelectedMajorCode,
    error,
    exportableMajor,
    facultyNameMap,
    handleExportExcel,
    handleResetFilters,
    handleSort,
    importMutation,
    isAllScope,
    isCreateModalOpen,
    isExporting,
    isFacultyLocked,
    isFacultyScope,
    isFetching: studentsQuery.isFetching,
    isFilterActive,
    isImportModalOpen,
    isLoading: studentsQuery.isLoading,
    isMajorLocked,
    isMajorScope,
    majorNameMap,
    manageableMajors,
    page,
    pageSize,
    pagination,
    refetch: () => void studentsQuery.refetch(),
    search,
    selectedCohort,
    setDeletingStudent,
    setEditingStudent,
    setIsCreateModalOpen,
    setIsImportModalOpen,
    setPage,
    setPageSize,
    setSearch: (val: string) => {
      setSearch(val);
      setPage(1);
    },
    setSelectedCohort: (val: string) => {
      setSelectedCohort(val);
      setPage(1);
    },
    setSelectedFacultyCode: (code: string) => {
      setSelectedFacultyCode(code);
      setSelectedMajorCode('ALL');
      setPage(1);
    },
    setSelectedMajorCode: (code: string) => {
      setSelectedMajorCode(code);
      setPage(1);
    },
    setViewMode,
    setViewingStudent,
    sortDirection,
    sortField,
    students: sortedStudents,
    updateMutation,
    viewMode,
    viewingStudent,
  };
}

export type MajorStudentsViewModel = ReturnType<typeof useMajorStudentsView>;
