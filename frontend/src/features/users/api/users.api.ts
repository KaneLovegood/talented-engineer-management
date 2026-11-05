import { apiClient } from '@/features/auth/api/auth.api';
import type { PermissionDefinition } from '@/features/roles/types/roles.types';

import type {
  AddCoordinatorInput,
  AssignCoordinatorDelegationInput,
  CoordinatorDelegation,
  CreateUserInput,
  ListCoordinatorsQuery,
  ListUsersQuery,
  ListUsersResponse,
  PaginatedCoordinatorsResponse,
  UpdateUserInput,
  User,
  UserCreationOptions,
} from '../types/users.types';

export async function listUsers(query: ListUsersQuery = {}): Promise<ListUsersResponse> {
  return (
    await apiClient.get<ListUsersResponse>('/users', {
      params: {
        facultyCode: query.facultyCode,
        limit: query.limit ?? 20,
        majorCode: query.majorCode,
        page: query.page ?? 1,
        role: query.role,
        search: query.search,
        status: query.status,
      },
    })
  ).data;
}

export async function getUser(id: string): Promise<User> {
  return (await apiClient.get<User>(`/users/${id}`)).data;
}

export async function createUser(input: CreateUserInput): Promise<User> {
  return (await apiClient.post<User>('/users', input)).data;
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  return (await apiClient.put<User>(`/users/${id}`, input)).data;
}

export async function listAssignablePermissions(): Promise<PermissionDefinition[]> {
  return (await apiClient.get<PermissionDefinition[]>('/users/permissions/catalog')).data;
}

export async function resetUserPassword(id: string): Promise<{ message: string }> {
  return (await apiClient.post<{ message: string }>(`/users/${id}/reset-password`)).data;
}

export async function listCoordinators(): Promise<CoordinatorDelegation[]> {
  return (await apiClient.get<CoordinatorDelegation[]>('/users/coordinators')).data;
}

export async function listPaginatedCoordinators(
  query: ListCoordinatorsQuery = {},
): Promise<PaginatedCoordinatorsResponse> {
  return (
    await apiClient.get<PaginatedCoordinatorsResponse>('/users/coordinators', {
      params: query,
    })
  ).data;
}

export async function addCoordinator(input: AddCoordinatorInput): Promise<CoordinatorDelegation> {
  return (await apiClient.post<CoordinatorDelegation>('/users/coordinators', input)).data;
}

export async function assignCoordinatorDelegation(
  coordinatorId: string,
  input: AssignCoordinatorDelegationInput,
): Promise<CoordinatorDelegation> {
  return (
    await apiClient.put<CoordinatorDelegation>(
      `/users/coordinators/${coordinatorId}/delegation`,
      input,
    )
  ).data;
}

export async function revokeCoordinatorDelegation(
  coordinatorId: string,
): Promise<{ message: string }> {
  return (
    await apiClient.delete<{ message: string }>(`/users/coordinators/${coordinatorId}/delegation`)
  ).data;
}

export async function getUserCreationOptions(): Promise<UserCreationOptions> {
  return (await apiClient.get<UserCreationOptions>('/users/creation-options')).data;
}
