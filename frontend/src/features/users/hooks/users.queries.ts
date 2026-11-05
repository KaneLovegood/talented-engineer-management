import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getUser,
  getUserCreationOptions,
  listAssignablePermissions,
  listCoordinators,
  listPaginatedCoordinators,
  listUsers,
} from '../api/users.api';
import type { ListCoordinatorsQuery, ListUsersQuery } from '../types/users.types';

export const usersQueryKeys = {
  all: ['users'] as const,
  assignablePermissions: () => [...usersQueryKeys.all, 'assignable-permissions'] as const,
  lists: () => [...usersQueryKeys.all, 'list'] as const,
  list: (query: ListUsersQuery) => [...usersQueryKeys.lists(), query] as const,
  details: () => [...usersQueryKeys.all, 'detail'] as const,
  detail: (id: string) => [...usersQueryKeys.details(), id] as const,
  options: () => [...usersQueryKeys.all, 'options'] as const,
  coordinators: () => [...usersQueryKeys.all, 'coordinators'] as const,
};

export function assignablePermissionsQueryOptions() {
  return queryOptions({
    queryKey: usersQueryKeys.assignablePermissions(),
    queryFn: listAssignablePermissions,
    staleTime: 60_000,
  });
}

export function usersQueryOptions(query: ListUsersQuery = {}) {
  return queryOptions({
    placeholderData: keepPreviousData,
    queryKey: usersQueryKeys.list(query),
    queryFn: () => listUsers(query),
    staleTime: 30_000,
  });
}

export function userDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: usersQueryKeys.detail(id),
    queryFn: () => getUser(id),
    enabled: Boolean(id),
  });
}

export function userCreationOptionsQueryOptions() {
  return queryOptions({
    queryKey: usersQueryKeys.options(),
    queryFn: () => getUserCreationOptions(),
    staleTime: 60_000,
  });
}

export function coordinatorsQueryOptions() {
  return queryOptions({
    queryKey: usersQueryKeys.coordinators(),
    queryFn: () => listCoordinators(),
    staleTime: 30_000,
  });
}

export function paginatedCoordinatorsQueryOptions(
  query: ListCoordinatorsQuery = {},
  enabled = true,
) {
  return queryOptions({
    placeholderData: keepPreviousData,
    queryKey: [...usersQueryKeys.coordinators(), query],
    queryFn: () => listPaginatedCoordinators(query),
    enabled,
    staleTime: 30_000,
  });
}
