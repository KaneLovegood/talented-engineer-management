import { apiClient } from '@/features/auth/api/auth.api';

import type {
  CloneRoleInput,
  CreateRoleInput,
  EffectivePermissionsResponse,
  PermissionDefinition,
  RoleDetail,
  RoleItem,
  RoleMembersResponse,
  RolePermissionAssignment,
  UpdateRoleInput,
} from '../types/roles.types';

export async function listRoles(): Promise<RoleItem[]> {
  return (await apiClient.get<RoleItem[]>('/roles')).data;
}

export async function getRole(code: string): Promise<RoleDetail> {
  return (await apiClient.get<RoleDetail>(`/roles/${code}`)).data;
}

export async function listRoleMembers(
  code: string,
  page = 1,
  limit = 20,
): Promise<RoleMembersResponse> {
  return (
    await apiClient.get<RoleMembersResponse>(`/roles/${code}/members`, {
      params: { limit, page },
    })
  ).data;
}

export async function createRole(input: CreateRoleInput): Promise<RoleDetail> {
  return (await apiClient.post<RoleDetail>('/roles', input)).data;
}

export async function updateRole(code: string, input: UpdateRoleInput): Promise<RoleDetail> {
  return (await apiClient.put<RoleDetail>(`/roles/${code}`, input)).data;
}

export async function cloneRole(code: string, input: CloneRoleInput): Promise<RoleDetail> {
  return (await apiClient.post<RoleDetail>(`/roles/${code}/clone`, input)).data;
}

export async function deleteRole(code: string): Promise<{ message: string }> {
  return (await apiClient.delete<{ message: string }>(`/roles/${code}`)).data;
}

export async function listPermissionsCatalog(role?: string): Promise<PermissionDefinition[]> {
  return (
    await apiClient.get<PermissionDefinition[]>('/roles/permissions/catalog', {
      params: role ? { role } : undefined,
    })
  ).data;
}

export async function updateRolePermissions(
  code: string,
  permissions: RolePermissionAssignment[],
): Promise<RoleDetail> {
  return (
    await apiClient.put<RoleDetail>(`/roles/${code}/permissions`, {
      permissions,
    })
  ).data;
}

export async function getUserEffectivePermissions(
  userId: string,
): Promise<EffectivePermissionsResponse> {
  return (
    await apiClient.get<EffectivePermissionsResponse>(
      `/roles/users/${userId}/effective-permissions`,
    )
  ).data;
}
