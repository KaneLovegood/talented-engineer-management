import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getRole,
  getUserEffectivePermissions,
  listPermissionsCatalog,
  listRoleMembers,
  listRoles,
} from '../api/roles.api';

export const rolesQueryKeys = {
  all: ['roles'] as const,
  lists: () => [...rolesQueryKeys.all, 'list'] as const,
  detail: (code: string) => [...rolesQueryKeys.all, 'detail', code] as const,
  permissionsCatalog: () => [...rolesQueryKeys.all, 'permissionsCatalog'] as const,
  effectivePermissions: (userId: string) =>
    [...rolesQueryKeys.all, 'effectivePermissions', userId] as const,
  members: (code: string, page: number) => [...rolesQueryKeys.all, 'members', code, page] as const,
};

export const rolesQueryOptions = () =>
  queryOptions({
    queryKey: rolesQueryKeys.lists(),
    queryFn: listRoles,
    placeholderData: keepPreviousData,
  });

export const roleDetailQueryOptions = (code: string) =>
  queryOptions({
    queryKey: rolesQueryKeys.detail(code),
    queryFn: () => getRole(code),
    enabled: Boolean(code),
    placeholderData: keepPreviousData,
  });

export const roleMembersQueryOptions = (code: string, page: number) =>
  queryOptions({
    queryKey: rolesQueryKeys.members(code, page),
    queryFn: () => listRoleMembers(code, page),
    enabled: Boolean(code),
    placeholderData: keepPreviousData,
  });

export const permissionsCatalogQueryOptions = (role?: string) =>
  queryOptions({
    queryKey: role
      ? ([...rolesQueryKeys.permissionsCatalog(), role] as const)
      : rolesQueryKeys.permissionsCatalog(),
    queryFn: () => listPermissionsCatalog(role),
  });

export const userEffectivePermissionsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: rolesQueryKeys.effectivePermissions(userId),
    queryFn: () => getUserEffectivePermissions(userId),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
