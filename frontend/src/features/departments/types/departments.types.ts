export interface Faculty {
  code: string;
  createdAt?: string;
  isActive: boolean;
  name: string;
  updatedAt?: string;
}

export interface Major {
  code: string;
  createdAt?: string;
  facultyCode: string;
  isActive: boolean;
  name: string;
  updatedAt?: string;
}

export interface Lecturer {
  permissionGrants: string[];
  permissionRevocations: string[];
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  role: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface Student {
  avatarUrl?: string | null;
  className: string;
  cohort?: string;
  dateOfBirth: string;
  email?: string;
  facultyCode?: string;
  facultyName?: string;
  fullName: string;
  gender: string;
  id: string;
  majorCode: string;
  majorName: string;
  phone: string;
  placeOfBirth: string;
  status?: 'ACTIVE' | 'DISABLED';
  stt: number;
  studentCode: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
}

export interface ListLecturersParams {
  facultyCode?: string;
  limit?: number;
  majorCode?: string;
  page?: number;
  role?: string;
  search?: string;
}

export interface ListStudentsParams {
  cohort?: string;
  facultyCode?: string;
  limit?: number;
  majorCode?: string;
  page?: number;
  search?: string;
}

export interface CreateStudentInput {
  className?: string;
  cohort?: string;
  dateOfBirth?: string;
  fullName: string;
  gender?: string;
  phone?: string;
  placeOfBirth?: string;
  studentCode: string;
}

export interface UpdateStudentInput {
  className?: string;
  cohort?: string;
  dateOfBirth?: string;
  fullName?: string;
  gender?: string;
  phone?: string;
  placeOfBirth?: string;
}

export interface CreateFacultyInput {
  code: string;
  name: string;
}

export interface UpdateFacultyInput {
  name: string;
}

export interface CreateMajorInput {
  code: string;
  facultyCode: string;
  name: string;
}

export interface UpdateMajorInput {
  name: string;
}

export interface ImportStudentRow {
  className?: string;
  cohort?: string;
  dateOfBirth?: string;
  fullName: string;
  gender?: string;
  phone?: string;
  placeOfBirth?: string;
  studentCode: string;
}
