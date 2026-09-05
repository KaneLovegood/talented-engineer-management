import { apiClient } from '@/features/auth/api/auth.api';

import type {
  CloneRoleInput,
  CreateRoleInput,
  EffectivePermissionsResponse,
  PermissionDefinition,
  RoleDetail,
  RoleItem,
  RolePermissionAssignment,
  UpdateRoleInput,
} from '../types/roles.types';

export async function listRoles(): Promise<RoleItem[]> {
  return (await apiClient.get<RoleItem[]>('/roles')).data;
}

export async function getRole(code: string): Promise<RoleDetail> {
  return (await apiClient.get<RoleDetail>(`/roles/${code}`)).data;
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

export async function listPermissionsCatalog(): Promise<PermissionDefinition[]> {
  return (await apiClient.get<PermissionDefinition[]>('/roles/permissions/catalog')).data;
}

export async function updateRolePermissions(
  code: string,
  permissions: string[] | RolePermissionAssignment[],
): Promise<RoleDetail> {
  const payload =
    permissions.length > 0 && typeof permissions[0] === 'string'
      ? { permissionCodes: permissions as string[] }
      : { permissions: permissions as RolePermissionAssignment[] };

  return (await apiClient.put<RoleDetail>(`/roles/${code}/permissions`, payload)).data;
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
