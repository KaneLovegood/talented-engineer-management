import { useMemo, useState } from 'react';

import { notification } from '@/lib/notification';

import type { DynamicResourceItem } from '../components/permission-matrix-meta';
import type {
  RbacAction,
  RbacResource,
  RbacScope,
  RoleDetail,
  RolePermissionAssignment,
} from '../types/roles.types';

interface UsePermissionMatrixStateOptions {
  dynamicResources: DynamicResourceItem[];
  roleDetail?: RoleDetail | null;
  selectedRoleCode: string;
}

export function usePermissionMatrixState({
  selectedRoleCode,
  roleDetail,
  dynamicResources,
}: UsePermissionMatrixStateOptions) {
  const [activeRoleCode, setActiveRoleCode] = useState<string>('');
  const [matrixState, setMatrixState] = useState<Map<string, RbacScope>>(new Map());

  // Synchronously initialize matrix state when roleDetail for the selected role arrives
  if (roleDetail && roleDetail.code !== activeRoleCode) {
    setActiveRoleCode(roleDetail.code);
    const nextMap = new Map<string, RbacScope>();
    for (const p of roleDetail.permissions) {
      nextMap.set(p.permissionCode, p.scope);
    }
    setMatrixState(nextMap);
  }

  const handleToggleAction = (resource: RbacResource, action: RbacAction) => {
    const code = `${resource}_${action}`;
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.set(code, roleScope);
      }
      return next;
    });
  };

  const handleRowSelectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.set(`${resource}_${act}`, roleScope);
      }
      return next;
    });
  };

  const handleRowSelectCrud = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const crudActions: readonly string[] = ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    const availableCrud = actions.filter((a) => crudActions.includes(a));
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
      for (const act of availableCrud) {
        next.set(`${resource}_${act}`, roleScope);
      }
      return next;
    });
  };

  const handleRowDeselectAll = (resource: RbacResource) => {
    const target = dynamicResources.find((r) => r.resource === resource);
    const actions = target ? target.actions : ['READ', 'CREATE', 'UPDATE', 'DELETE'];
    setMatrixState((prev) => {
      const next = new Map(prev);
      for (const act of actions) {
        next.delete(`${resource}_${act}`);
      }
      return next;
    });
  };

  const handleApplyPreset = (preset: 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS' | 'CLEAR') => {
    if (preset === 'CLEAR') {
      setMatrixState(new Map());
      return;
    }

    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    const next = new Map<string, RbacScope>();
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
    setMatrixState(next);
  };

  const isDirty = useMemo(() => {
    if (roleDetail?.code !== selectedRoleCode || activeRoleCode !== selectedRoleCode) {
      return false;
    }
    if (matrixState.size !== roleDetail.permissions.length) {
      return true;
    }

    for (const p of roleDetail.permissions) {
      if (matrixState.get(p.permissionCode) !== p.scope) {
        return true;
      }
    }

    return false;
  }, [roleDetail, selectedRoleCode, activeRoleCode, matrixState]);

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

  const handleReset = () => {
    if (roleDetail) {
      const nextMap = new Map<string, RbacScope>();
      for (const p of roleDetail.permissions) {
        nextMap.set(p.permissionCode, p.scope);
      }
      setMatrixState(nextMap);
      setActiveRoleCode(roleDetail.code);
      notification.info('Đã hoàn tác các thay đổi chưa lưu');
    }
  };

  const getAssignments = (): RolePermissionAssignment[] => {
    const roleScope = (roleDetail?.scopeType as RbacScope) || 'ALL';
    return Array.from(matrixState.keys())
      .filter((code) => !code.startsWith('ACHIEVEMENT_'))
      .map((code) => ({
        permissionCode: code,
        scope: roleScope,
        scopes: [roleScope],
      }));
  };

  return {
    matrixState,
    isDirty,
    warnings,
    handleToggleAction,
    handleRowSelectAll,
    handleRowSelectCrud,
    handleRowDeselectAll,
    handleApplyPreset,
    handleReset,
    getAssignments,
  };
}
