import type { RoleCode } from '@/features/auth/types/auth.types';

export type UserStatus = 'ACTIVE' | 'DISABLED' | 'BUSY';

export interface User {
  createdAt: string;
  directPermissions: string[];
  permissionGrants: string[];
  permissionRevocations: string[];
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  programIds: string[];
  role: RoleCode;
  status: UserStatus;
}

export interface ListUsersQuery {
  facultyCode?: string;
  limit?: number;
  majorCode?: string;
  page?: number;
  role?: RoleCode;
  search?: string;
  status?: UserStatus;
}

export interface ListUsersResponse {
  items: User[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateUserInput {
  facultyCodes?: string[];
  institutionalCode: string;
  institutionalEmail: string;
  majorCodes?: string[];
  name: string;
  password?: string;
  programIds?: string[];
  role: RoleCode;
  status?: UserStatus;
}

export interface UpdateUserInput {
  directPermissions?: string[];
  permissionGrants?: string[];
  permissionRevocations?: string[];
  facultyCodes?: string[];
  institutionalEmail?: string;
  majorCodes?: string[];
  name?: string;
  password?: string;
  programIds?: string[];
  role?: RoleCode;
  status?: UserStatus;
}

export interface CoordinatorDelegation extends User {
  assignedPrograms: Array<{ code: string; id: string; name: string }>;
  delegatedRuleSets: Array<{ id: string; name: string; entryCohortCode: string | null }>;
}

export interface ListCoordinatorsQuery {
  limit?: number;
  majorCode?: string;
  page?: number;
  search?: string;
}

export interface PaginatedCoordinatorsResponse {
  items: CoordinatorDelegation[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
}

export interface AssignCoordinatorDelegationInput {
  programIds?: string[];
  scoringRuleSetIds?: string[];
}

export interface AddCoordinatorInput {
  email?: string;
  facultyCodes?: string[];
  institutionalCode?: string;
  majorCodes?: string[];
  name?: string;
  password?: string;
  programIds?: string[];
  scoringRuleSetIds?: string[];
  userId?: string;
}

export interface AvailableUserOption {
  code: string;
  email: string;
  id: string;
  majorCodes: string[];
  name: string;
  role: string;
}

export interface UserCreationOptions {
  availableUsers?: AvailableUserOption[];
  faculties: Array<{ code: string; name: string }>;
  majors: Array<{ code: string; facultyCode: string; name: string }>;
  programs: Array<{
    code: string;
    facultyCode: string;
    id: string;
    majorCode: string;
    name: string;
  }>;
  ruleSets: Array<{
    id: string;
    majorCode?: string;
    name: string;
    entryCohortCode: string | null;
  }>;
}
