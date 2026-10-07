import { apiClient } from '@/features/auth/api/auth.api';
import type {
  ClassStudent,
  CreatedProgram,
  CreateProgramClassInput,
  CreateProgramInput,
  ListClassStudentsParams,
  ListClassStudentsResponse,
  ListProgramsParams,
  MoveEnrollmentInput,
  MyClassInfo,
  PaginatedProgramsResponse,
  ProgramClass,
  ProgramCreationOptions,
  ProgramDeletionImpact,
  ProgramSummary,
  StudentProfile,
  UpdateClassStudentInput,
  UpdateMyProfileInput,
  UpdateProgramClassInput,
  UpdateProgramInput,
} from '@/features/programs/types/programs.types';

export async function getProgramCreationOptions(): Promise<ProgramCreationOptions> {
  return (await apiClient.get<ProgramCreationOptions>('/programs/creation-options')).data;
}

export async function getPrograms(): Promise<ProgramSummary[]> {
  return (await apiClient.get<ProgramSummary[]>('/programs')).data;
}

export async function getArchivedPrograms(): Promise<ProgramSummary[]> {
  return (await apiClient.get<ProgramSummary[]>('/programs', { params: { archived: true } })).data;
}

export async function getPaginatedPrograms(
  params: ListProgramsParams = {},
): Promise<PaginatedProgramsResponse> {
  return (
    await apiClient.get<PaginatedProgramsResponse>('/programs', {
      params: {
        archived: params.archived ? 'true' : undefined,
        cohort: params.cohort,
        facultyCode: params.facultyCode,
        limit: params.limit ?? 20,
        page: params.page ?? 1,
        q: params.q,
        status: params.status,
        year: params.year,
      },
    })
  ).data;
}

export async function setProgramArchived(id: string, archived: boolean): Promise<void> {
  await apiClient.patch(`/programs/${id}/${archived ? 'archive' : 'restore'}`);
}

export async function getProgram(programId: string): Promise<ProgramSummary | null> {
  const programs = await getPrograms();
  return (
    programs.find((p) => p.id === programId) ??
    (await getArchivedPrograms()).find((p) => p.id === programId) ??
    null
  );
}

export async function createProgram(input: CreateProgramInput): Promise<CreatedProgram> {
  return (await apiClient.post<CreatedProgram>('/programs', input)).data;
}

export async function updateProgram(
  programId: string,
  input: UpdateProgramInput,
): Promise<ProgramSummary> {
  return (await apiClient.patch<ProgramSummary>(`/programs/${programId}`, input)).data;
}

export async function updateProgramStatus(
  id: string,
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE',
): Promise<void> {
  await apiClient.patch(`/programs/${id}/status`, { status });
}

export async function updateTalentedEngineerYear(
  programId: string,
  talentedEngineerYear: number,
): Promise<{ id: string; talentedEngineerYear: number }> {
  return (
    await apiClient.patch<{ id: string; talentedEngineerYear: number }>(
      `/programs/${programId}/talented-engineer-year`,
      { talentedEngineerYear },
    )
  ).data;
}

export async function incrementTalentedEngineerYear(
  programId: string,
): Promise<{ id: string; talentedEngineerYear: number }> {
  return (
    await apiClient.patch<{ id: string; talentedEngineerYear: number }>(
      `/programs/${programId}/talented-engineer-year/increment`,
    )
  ).data;
}

export async function deleteProgram(
  id: string,
  password: string,
  adminReason?: string,
): Promise<{ message: string }> {
  const trimmedReason = adminReason?.trim();
  return (
    await apiClient.delete<{ message: string }>(`/programs/${id}`, {
      data: { password, ...(trimmedReason ? { adminReason: trimmedReason } : {}) },
    })
  ).data;
}

export async function getProgramDeletionImpact(id: string): Promise<ProgramDeletionImpact> {
  return (await apiClient.get<ProgramDeletionImpact>(`/programs/${id}/deletion-impact`)).data;
}

// ----------------------------------------------------
// Program Classes API
// ----------------------------------------------------

export async function listProgramClasses(programId: string): Promise<ProgramClass[]> {
  const response = await apiClient.get<Array<ProgramClass & { _id?: string }>>(
    `/programs/${programId}/classes`,
  );
  return response.data.map((item) => ({
    ...item,
    id: item.id || item._id || '',
  }));
}

export async function createProgramClass(
  programId: string,
  input: CreateProgramClassInput,
): Promise<ProgramClass> {
  const response = await apiClient.post<ProgramClass & { _id?: string }>(
    `/programs/${programId}/classes`,
    input,
  );
  return {
    ...response.data,
    id: response.data.id || response.data._id || '',
  };
}

export async function updateProgramClass(
  programId: string,
  classId: string,
  input: UpdateProgramClassInput,
): Promise<ProgramClass> {
  const response = await apiClient.patch<ProgramClass & { _id?: string }>(
    `/programs/${programId}/classes/${classId}`,
    input,
  );
  return {
    ...response.data,
    id: response.data.id || response.data._id || '',
  };
}

export async function deleteProgramClass(
  programId: string,
  classId: string,
  adminReason?: string,
): Promise<{ id: string }> {
  return (
    await apiClient.delete<{ id: string }>(`/programs/${programId}/classes/${classId}`, {
      data: adminReason ? { adminReason } : undefined,
    })
  ).data;
}

export async function announceProgramClass(
  programId: string,
  classId: string,
): Promise<{ announced: boolean; announcedAt: string; classId: string; studentCount: number }> {
  return (await apiClient.post(`/programs/${programId}/classes/${classId}/announce`)).data;
}

export async function listClassStudents(
  programId: string,
  classId: string,
  params: ListClassStudentsParams = {},
): Promise<ListClassStudentsResponse> {
  const response = await apiClient.get<ListClassStudentsResponse>(
    `/programs/${programId}/classes/${classId}/students`,
    {
      params: {
        limit: params.limit ?? 20,
        page: params.page ?? 1,
        q: params.q?.trim() || undefined,
      },
    },
  );
  return response.data;
}

export async function fetchAllClassStudents(
  programId: string,
  classId: string,
): Promise<ClassStudent[]> {
  const firstPage = await listClassStudents(programId, classId, { limit: 100, page: 1 });
  const allStudents = [...firstPage.items];
  if (firstPage.pagination.totalPages > 1) {
    for (let p = 2; p <= firstPage.pagination.totalPages; p++) {
      const nextPage = await listClassStudents(programId, classId, { limit: 100, page: p });
      allStudents.push(...nextPage.items);
    }
  }
  return allStudents;
}

export async function getClassStudent(
  programId: string,
  classId: string,
  studentId: string,
): Promise<ClassStudent> {
  const response = await apiClient.get<ClassStudent>(
    `/programs/${programId}/classes/${classId}/students/${studentId}`,
  );
  return response.data;
}

export async function updateClassStudent(
  programId: string,
  classId: string,
  studentId: string,
  input: UpdateClassStudentInput,
): Promise<ClassStudent> {
  const response = await apiClient.patch<ClassStudent>(
    `/programs/${programId}/classes/${classId}/students/${studentId}`,
    input,
  );
  return response.data;
}

export async function moveEnrollmentClass(
  programId: string,
  enrollmentId: string,
  input: MoveEnrollmentInput,
): Promise<unknown> {
  return (await apiClient.patch(`/programs/${programId}/enrollments/${enrollmentId}/class`, input))
    .data;
}

// ----------------------------------------------------
// Student Profile API
// ----------------------------------------------------

export async function getMyStudentProfile(): Promise<StudentProfile> {
  return (await apiClient.get<StudentProfile>('/student-profiles/me')).data;
}

export async function updateMyStudentProfile(input: UpdateMyProfileInput): Promise<StudentProfile> {
  return (await apiClient.patch<StudentProfile>('/student-profiles/me', input)).data;
}

// ----------------------------------------------------
// Student Own Class API (no admin endpoints)
// ----------------------------------------------------

export async function getMyClass(): Promise<MyClassInfo> {
  return (await apiClient.get<MyClassInfo>('/student/me/class')).data;
}

export async function listMyClassMembers(
  params: ListClassStudentsParams = {},
): Promise<ListClassStudentsResponse> {
  const response = await apiClient.get<ListClassStudentsResponse>('/student/me/class/members', {
    params: {
      limit: params.limit ?? 20,
      page: params.page ?? 1,
      q: params.q?.trim() || undefined,
    },
  });
  return response.data;
}
