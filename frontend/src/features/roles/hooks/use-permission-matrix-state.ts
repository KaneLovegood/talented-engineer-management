import { useCallback, useMemo, useState } from 'react';

import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification } from '@/lib/notification';

import type { DynamicResourceItem } from '../components/permission-matrix-meta';
import type {
  RbacAction,
  RbacResource,
  RbacScope,
  RoleDetail,
  RoleItem,
  RolePermissionAssignment,
} from '../types/roles.types';

export interface DirtyRoleSummary {
  permissionCount: number;
  roleCode: string;
  roleName: string;
}

export interface PendingRolePermissionSave {
  assignments: RolePermissionAssignment[];
  roleCode: string;
  roleName: string;
}

interface RoleDraftEntry {
  baseline: Map<string, RbacScope>;
  baselineMultiScopes: Map<string, RbacScope[]>;
  draft: Map<string, RbacScope>;
  roleCode: string;
  roleName: string;
  roleScope: RbacScope;
}

interface UsePermissionMatrixStateOptions {
  dynamicResources: DynamicResourceItem[];
  roleDetail?: RoleDetail | null;
  roles?: RoleItem[];
  selectedRoleCode: string;
}

function normalizeScope(scopeType?: string): RbacScope {
  if (scopeType === 'PROGRAM') {
    return 'MAJOR';
  }
  if (
    scopeType === 'ALL' ||
    scopeType === 'FACULTY' ||
    scopeType === 'MAJOR' ||
    scopeType === 'OWN'
  ) {
    return scopeType;
  }
  return 'ALL';
}

function buildPermissionMap(permissions: RolePermissionAssignment[] = []): Map<string, RbacScope> {
  const map = new Map<string, RbacScope>();
  for (const p of permissions) {
    if (p.permissionCode.startsWith('ACHIEVEMENT_')) {
      continue;
    }
    map.set(p.permissionCode, normalizeScope(p.scope));
  }
  return map;
}

function buildPermissionScopesMap(
  permissions: RolePermissionAssignment[] = [],
): Map<string, RbacScope[]> {
  const map = new Map<string, RbacScope[]>();
  for (const p of permissions) {
    if (p.permissionCode.startsWith('ACHIEVEMENT_')) {
      continue;
    }
    const scopes = p.scopes?.length
      ? p.scopes.map((s) => normalizeScope(s))
      : [normalizeScope(p.scope)];
    map.set(p.permissionCode, scopes);
  }
  return map;
}

function syncDerivedPermissions(
  draft: Map<string, RbacScope>,
  baseline: Map<string, RbacScope>,
  roleScope: RbacScope,
) {
  const incrementCode = 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR';
  if (draft.has('PROGRAM_UPDATE')) {
    draft.set(incrementCode, baseline.get(incrementCode) ?? roleScope);
    return;
  }
  if (!draft.has('PROGRAM_READ') || baseline.has('PROGRAM_UPDATE')) {
    draft.delete(incrementCode);
    return;
  }
  const baselineIncrementScope = baseline.get(incrementCode);
  if (baselineIncrementScope) {
    draft.set(incrementCode, baselineIncrementScope);
  }
}

function arePermissionMapsEqual(
  left: Map<string, RbacScope>,
  right: Map<string, RbacScope>,
): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const [key, value] of left.entries()) {
    if (right.get(key) !== value) {
      return false;
    }
  }
  return true;
}

interface SerializedRoleDraftEntry {
  baseline: Array<[string, RbacScope]>;
  baselineMultiScopes: Array<[string, RbacScope[]]>;
  draft: Array<[string, RbacScope]>;
  roleCode: string;
  roleName: string;
  roleScope: RbacScope;
}

export function usePermissionMatrixState({
  selectedRoleCode,
  roleDetail,
  roles = [],
  dynamicResources,
}: UsePermissionMatrixStateOptions) {
  const [draftsByRole, setDraftsByRole] = useState<Map<string, RoleDraftEntry>>(() => new Map());

  const serializedDrafts = useMemo<SerializedRoleDraftEntry[]>(() => {
    const list: SerializedRoleDraftEntry[] = [];
    for (const entry of draftsByRole.values()) {
      list.push({
        baseline: Array.from(entry.baseline.entries()),
        baselineMultiScopes: Array.from(entry.baselineMultiScopes.entries()),
        draft: Array.from(entry.draft.entries()),
        roleCode: entry.roleCode,
        roleName: entry.roleName,
        roleScope: entry.roleScope,
      });
    }
    return list;
  }, [draftsByRole]);

  useWorkspaceFormDraft<SerializedRoleDraftEntry[]>({
    formKey: 'permissions-edit',
    enabled: true,
    isDirty: serializedDrafts.length > 0,
    value: serializedDrafts,
    onRestore: (saved) => {
      if (!Array.isArray(saved) || saved.length === 0) {
        return;
      }
      const next = new Map<string, RoleDraftEntry>();
      for (const item of saved) {
        next.set(item.roleCode, {
          baseline: new Map(item.baseline),
          baselineMultiScopes: new Map(item.baselineMultiScopes),
          draft: new Map(item.draft),
          roleCode: item.roleCode,
          roleName: item.roleName,
          roleScope: item.roleScope,
        });
      }
      setDraftsByRole(next);
    },
  });

  const isActiveDetailReady = Boolean(roleDetail && roleDetail.code === selectedRoleCode);

  const serverBaseline = useMemo(() => {
    if (!isActiveDetailReady || !roleDetail) {
      return new Map<string, RbacScope>();
    }
    return buildPermissionMap(roleDetail.permissions);
  }, [isActiveDetailReady, roleDetail]);

  const serverBaselineMultiScopes = useMemo(() => {
    if (!isActiveDetailReady || !roleDetail) {
      return new Map<string, RbacScope[]>();
    }
    return buildPermissionScopesMap(roleDetail.permissions);
  }, [isActiveDetailReady, roleDetail]);

  const currentDraftEntry = selectedRoleCode ? draftsByRole.get(selectedRoleCode) : undefined;

  const matrixState = useMemo(() => {
    if (currentDraftEntry) {
      return currentDraftEntry.draft;
    }
    return serverBaseline;
  }, [currentDraftEntry, serverBaseline]);

  const activeRoleMeta = useMemo(() => {
    if (isActiveDetailReady && roleDetail) {
      return {
        baseline: serverBaseline,
        baselineMultiScopes: serverBaselineMultiScopes,
        roleCode: roleDetail.code,
        roleName: roleDetail.name,
        roleScope: normalizeScope(roleDetail.scopeType),
      };
    }
    if (currentDraftEntry) {
      return {
        baseline: currentDraftEntry.baseline,
        baselineMultiScopes: currentDraftEntry.baselineMultiScopes,
        roleCode: currentDraftEntry.roleCode,
        roleName: currentDraftEntry.roleName,
        roleScope: currentDraftEntry.roleScope,
      };
    }
    return null;
  }, [
    currentDraftEntry,
    isActiveDetailReady,
    roleDetail,
    serverBaseline,
    serverBaselineMultiScopes,
  ]);

  const mutateCurrentRole = useCallback(
    (updater: (next: Map<string, RbacScope>, roleScope: RbacScope) => void) => {
      if (!activeRoleMeta) {
        return;
      }
      const { baseline, baselineMultiScopes, roleCode, roleName, roleScope } = activeRoleMeta;
      setDraftsByRole((prev) => {
        const existingEntry = prev.get(roleCode);
        const baseForComparison = existingEntry ? existingEntry.baseline : baseline;
        const baseMultiScopes = existingEntry
          ? existingEntry.baselineMultiScopes
          : baselineMultiScopes;
        const nextDraft = new Map(existingEntry ? existingEntry.draft : baseline);
        updater(nextDraft, roleScope);
        syncDerivedPermissions(nextDraft, baseForComparison, roleScope);

        const nextMap = new Map(prev);
        if (arePermissionMapsEqual(nextDraft, baseForComparison)) {
          nextMap.delete(roleCode);
        } else {
          nextMap.set(roleCode, {
            baseline: baseForComparison,
            baselineMultiScopes: baseMultiScopes,
            draft: nextDraft,
            roleCode,
            roleName,
            roleScope,
          });
        }
        return nextMap;
      });
    },
    [activeRoleMeta],
  );

  const handleToggleAction = (resource: RbacResource, action: RbacAction) => {
    const code = `${resource}_${action}`;
    mutateCurrentRole((next, roleScope) => {
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.set(code, roleScope);
      }
    });
  };

  const handleRowSelectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    mutateCurrentRole((next, roleScope) => {
      for (const act of actions) {
        next.set(`${resource}_${act}`, roleScope);
      }
    });
  };

  const handleRowSelectCrud = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const crudActions: readonly string[] = ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const availableCrud = actions.filter((a) => crudActions.includes(a));
    mutateCurrentRole((next, roleScope) => {
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
      for (const act of availableCrud) {
        next.set(`${resource}_${act}`, roleScope);
      }
    });
  };

  const handleRowDeselectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    mutateCurrentRole((next) => {
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
    });
  };

  const handleApplyPreset = (preset: 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS' | 'CLEAR') => {
    mutateCurrentRole((next, roleScope) => {
      next.clear();
      if (preset === 'CLEAR') {
        return;
      }

      for (const resMeta of dynamicResources) {
        const { resource: resKey, actions } = resMeta;
        let actionsToAdd: RbacAction[] = [];

        if (preset === 'VIEWER') {
          actionsToAdd = actions.filter((a) => a === 'READ');
        } else if (preset === 'EDITOR') {
          actionsToAdd = actions.filter((a) => ['READ', 'CREATE', 'UPDATE'].includes(a));
        } else if (preset === 'MANAGER') {
          actionsToAdd = actions.filter((a) => ['READ', 'CREATE', 'UPDATE', 'DELETE'].includes(a));
        } else if (preset === 'FULL_ACCESS') {
          actionsToAdd = actions;
        }

        for (const act of actionsToAdd) {
          next.set(`${resKey}_${act}`, roleScope);
        }
      }
    });
  };

  const dirtyRoleCodes = useMemo(() => new Set(draftsByRole.keys()), [draftsByRole]);

  const visiblePermissionCodes = useMemo(() => {
    const codes = new Set<string>();
    for (const item of dynamicResources) {
      for (const action of item.actions) {
        codes.add(`${item.resource}_${action}`);
      }
    }
    return codes;
  }, [dynamicResources]);

  const dirtyRoles = useMemo<DirtyRoleSummary[]>(() => {
    const orderMap = new Map(roles.map((r, index) => [r.code, index]));
    const nameMap = new Map(roles.map((r) => [r.code, r.name]));
    return Array.from(draftsByRole.values())
      .map((entry) => ({
        permissionCount:
          visiblePermissionCodes.size > 0
            ? Array.from(entry.draft.keys()).filter((code) => visiblePermissionCodes.has(code))
                .length
            : entry.draft.size,
        roleCode: entry.roleCode,
        roleName: nameMap.get(entry.roleCode) ?? entry.roleName,
      }))
      .sort((a, b) => (orderMap.get(a.roleCode) ?? 999) - (orderMap.get(b.roleCode) ?? 999));
  }, [draftsByRole, roles, visiblePermissionCodes]);

  const isDirty = draftsByRole.size > 0;

  const warnings = useMemo(() => {
    const list: Array<{ message: string; resource: RbacResource }> = [];
    for (const resMeta of dynamicResources) {
      const { resource: resKey, label, actions } = resMeta;
      const hasRead = matrixState.has(`${resKey}_READ`);
      const hasMutations = actions.some((a) => a !== 'READ' && matrixState.has(`${resKey}_${a}`));
      if (hasMutations && !hasRead) {
        list.push({
          resource: resKey,
          message: `Tài nguyên "${label}" có quyền thao tác nhưng chưa có quyền Xem (READ). Người dùng có thể không nhìn thấy menu tương ứng.`,
        });
      }
    }
    return list;
  }, [matrixState, dynamicResources]);

  const handleReset = useCallback(() => {
    const count = draftsByRole.size;
    setDraftsByRole(new Map());
    if (count > 1) {
      notification.info(`Đã hoàn tác thay đổi chưa lưu của ${count} vai trò`);
    } else {
      notification.info('Đã hoàn tác các thay đổi chưa lưu');
    }
  }, [draftsByRole.size]);

  const clearDrafts = useCallback((roleCodes: readonly string[]) => {
    if (roleCodes.length === 0) {
      return;
    }
    setDraftsByRole((prev) => {
      const next = new Map(prev);
      for (const code of roleCodes) {
        next.delete(code);
      }
      return next;
    });
  }, []);

  const getPendingSaves = useCallback((): PendingRolePermissionSave[] => {
    const roleMap = new Map(roles.map((r) => [r.code, r]));
    return Array.from(draftsByRole.values()).map((entry) => {
      const latestRole = roleMap.get(entry.roleCode);
      const effectiveScope = normalizeScope(latestRole?.scopeType ?? entry.roleScope);
      return {
        assignments: Array.from(entry.draft.entries())
          .filter(([code]) => !code.startsWith('ACHIEVEMENT_'))
          .map(([code, draftScope]) => {
            const resolvedScope = normalizeScope(draftScope ?? effectiveScope);
            const preservedScopes =
              entry.baseline.get(code) === draftScope
                ? entry.baselineMultiScopes.get(code)
                : undefined;
            return {
              permissionCode: code,
              scope: resolvedScope,
              scopes: preservedScopes?.length ? preservedScopes : [resolvedScope],
            };
          }),
        roleCode: entry.roleCode,
        roleName: latestRole?.name ?? entry.roleName,
      };
    });
  }, [draftsByRole, roles]);

  return {
    clearDrafts,
    dirtyRoleCodes,
    dirtyRoles,
    getPendingSaves,
    handleApplyPreset,
    handleReset,
    handleRowDeselectAll,
    handleRowSelectAll,
    handleRowSelectCrud,
    handleToggleAction,
    isActiveDetailReady: isActiveDetailReady || Boolean(currentDraftEntry),
    isDirty,
    matrixState,
    warnings,
  };
}
