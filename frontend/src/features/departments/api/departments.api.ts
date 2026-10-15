import { apiClient } from '@/features/auth/api/auth.api';

import type {
  CreateFacultyInput,
  CreateMajorInput,
  CreateStudentInput,
  Faculty,
  ImportStudentRow,
  Lecturer,
  ListLecturersParams,
  ListStudentsParams,
  Major,
  PaginatedResponse,
  Student,
  UpdateFacultyInput,
  UpdateMajorInput,
  UpdateStudentInput,
} from '../types/departments.types';

// ---------------- Faculties ----------------
export async function getFaculties(): Promise<Faculty[]> {
  return (await apiClient.get<Faculty[]>('/academic-units/faculties')).data;
}

export async function createFaculty(input: CreateFacultyInput): Promise<Faculty> {
  return (await apiClient.post<Faculty>('/academic-units/faculties', input)).data;
}

export async function updateFaculty(code: string, input: UpdateFacultyInput): Promise<Faculty> {
  return (await apiClient.put<Faculty>(`/academic-units/faculties/${code}`, input)).data;
}

export async function deleteFaculty(code: string): Promise<{ success: boolean }> {
  return (await apiClient.delete<{ success: boolean }>(`/academic-units/faculties/${code}`)).data;
}

// ---------------- Majors ----------------
export async function getMajors(facultyCode?: string): Promise<Major[]> {
  return (
    await apiClient.get<Major[]>('/academic-units/majors', {
      params: facultyCode ? { facultyCode } : undefined,
    })
  ).data;
}

export async function createMajor(input: CreateMajorInput): Promise<Major> {
  return (await apiClient.post<Major>('/academic-units/majors', input)).data;
}

export async function updateMajor(code: string, input: UpdateMajorInput): Promise<Major> {
  return (await apiClient.put<Major>(`/academic-units/majors/${code}`, input)).data;
}

export async function deleteMajor(code: string): Promise<{ success: boolean }> {
  return (await apiClient.delete<{ success: boolean }>(`/academic-units/majors/${code}`)).data;
}

// ---------------- Lecturers ----------------
export async function getLecturers(
  params: ListLecturersParams = {},
): Promise<PaginatedResponse<Lecturer>> {
  return (await apiClient.get<PaginatedResponse<Lecturer>>('/academic-units/lecturers', { params }))
    .data;
}

// ---------------- Students ----------------
export async function getStudents(
  params: ListStudentsParams = {},
): Promise<PaginatedResponse<Student>> {
  return (await apiClient.get<PaginatedResponse<Student>>('/academic-units/students', { params }))
    .data;
}

export async function createStudent(
  majorCode: string,
  input: CreateStudentInput,
): Promise<Student> {
  return (await apiClient.post<Student>(`/academic-units/majors/${majorCode}/students`, input))
    .data;
}

export async function updateStudent(
  majorCode: string,
  studentCode: string,
  input: UpdateStudentInput,
): Promise<Student> {
  return (
    await apiClient.put<Student>(
      `/academic-units/majors/${majorCode}/students/${studentCode}`,
      input,
    )
  ).data;
}

export async function deleteStudent(
  majorCode: string,
  studentCode: string,
): Promise<{ success: boolean }> {
  return (
    await apiClient.delete<{ success: boolean }>(
      `/academic-units/majors/${majorCode}/students/${studentCode}`,
    )
  ).data;
}

// ---------------- Excel Import / Export ----------------
export async function importStudentsExcel(
  majorCode: string,
  file: File,
): Promise<{ errors: string[]; importedCount: number; totalRows: number }> {
  const formData = new FormData();
  formData.append('file', file);
  return (
    await apiClient.post<{ errors: string[]; importedCount: number; totalRows: number }>(
      `/academic-units/majors/${majorCode}/students/import-excel`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
  ).data;
}

export async function importStudentsJson(
  majorCode: string,
  students: ImportStudentRow[],
): Promise<{ errors: string[]; importedCount: number; totalRows: number }> {
  return (
    await apiClient.post<{ errors: string[]; importedCount: number; totalRows: number }>(
      `/academic-units/majors/${majorCode}/students/import-json`,
      { students },
    )
  ).data;
}

export async function exportStudentsExcel(majorCode: string, majorName?: string): Promise<void> {
  const response = await apiClient.get<Blob>(
    `/academic-units/majors/${majorCode}/students/export`,
    {
      responseType: 'blob',
    },
  );
  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = (majorName ?? majorCode).replace(/\s+/g, '_');
  a.download = `Danh_sach_sinh_vien_${safeName}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
