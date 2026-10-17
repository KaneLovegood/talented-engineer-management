import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getRole,
  getUserEffectivePermissions,
  listPermissionsCatalog,
  listRoles,
} from '../api/roles.api';

export const rolesQueryKeys = {
  all: ['roles'] as const,
  lists: () => [...rolesQueryKeys.all, 'list'] as const,
  detail: (code: string) => [...rolesQueryKeys.all, 'detail', code] as const,
  permissionsCatalog: () => [...rolesQueryKeys.all, 'permissionsCatalog'] as const,
  effectivePermissions: (userId: string) =>
    [...rolesQueryKeys.all, 'effectivePermissions', userId] as const,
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

export const permissionsCatalogQueryOptions = () =>
  queryOptions({
    queryKey: rolesQueryKeys.permissionsCatalog(),
    queryFn: listPermissionsCatalog,
  });

export const userEffectivePermissionsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: rolesQueryKeys.effectivePermissions(userId),
    queryFn: () => getUserEffectivePermissions(userId),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
