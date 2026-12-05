// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';

import type { DynamicResourceItem } from '../components/permission-matrix-meta';
import type { RoleDetail, RoleItem } from '../types/roles.types';
import { usePermissionMatrixState } from './use-permission-matrix-state';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function mountHook<T>(useHookFn: () => T) {
  const container = document.createElement('div');
  const root = createRoot(container);
  const currentRef: { value: T | undefined } = { value: undefined };

  function Probe() {
    currentRef.value = useHookFn();
    return null;
  }

  act(() => {
    root.render(React.createElement(Probe));
  });

  return {
    get current(): T {
      return currentRef.value as T;
    },
    unmount() {
      act(() => {
        root.unmount();
      });
    },
  };
}

const DYNAMIC_RESOURCES: DynamicResourceItem[] = [
  {
    actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
    description: 'Chương trình KSTN',
    label: 'Chương trình đào tạo',
    resource: 'PROGRAM',
  },
  {
    actions: ['READ', 'CREATE', 'APPROVE'],
    description: 'Tờ trình phê duyệt',
    label: 'Phê duyệt',
    resource: 'PROPOSAL',
  },
];

const ROLES: RoleItem[] = [
  {
    code: 'KSTN_PROGRAM_COORDINATOR',
    createdAt: '2026-01-01T00:00:00.000Z',
    description: 'Người phụ trách KSTN',
    isSystem: true,
    name: 'Người phụ trách chương trình',
    permissionCount: 3,
    scopeType: 'MAJOR',
    status: 'ACTIVE',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userCount: 2,
  },
];

describe('usePermissionMatrixState', () => {
  it('ignores hidden ACHIEVEMENT_* permissions, preserves coordinator increment year, and counts visible permissions accurately', () => {
    const roleDetail: RoleDetail = {
      ...ROLES[0],
      permissions: [
        { permissionCode: 'PROGRAM_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
        {
          permissionCode: 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
          scope: 'OWN',
          scopes: ['OWN'],
        },
        { permissionCode: 'PROPOSAL_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
        { permissionCode: 'ACHIEVEMENT_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
      ],
    };

    const hook = mountHook(() =>
      usePermissionMatrixState({
        dynamicResources: DYNAMIC_RESOURCES,
        roleDetail,
        roles: ROLES,
        selectedRoleCode: 'KSTN_PROGRAM_COORDINATOR',
      }),
    );

    expect(hook.current.isDirty).toBe(false);

    act(() => {
      hook.current.handleToggleAction('PROPOSAL', 'CREATE');
    });

    expect(hook.current.isDirty).toBe(true);
    expect(hook.current.dirtyRoles[0]?.permissionCount).toBe(3);

    const pending = hook.current.getPendingSaves();
    const savedCodes = pending[0]?.assignments.map((item) => item.permissionCode) ?? [];
    expect(savedCodes).toContain('PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR');
    expect(savedCodes).not.toContain('ACHIEVEMENT_READ');

    act(() => {
      hook.current.handleToggleAction('PROPOSAL', 'CREATE');
    });
    expect(hook.current.isDirty).toBe(false);
    hook.unmount();
  });

  it('auto-attaches and detaches PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR with PROGRAM_UPDATE', () => {
    const roleDetail: RoleDetail = {
      ...ROLES[0],
      code: 'MAJOR_HEAD',
      name: 'Chủ Nhiệm Ngành',
      permissions: [
        { permissionCode: 'PROGRAM_READ', scope: 'MAJOR', scopes: ['MAJOR'] },
        { permissionCode: 'PROGRAM_UPDATE', scope: 'MAJOR', scopes: ['MAJOR'] },
        {
          permissionCode: 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
          scope: 'MAJOR',
          scopes: ['MAJOR'],
        },
      ],
    };

    const hook = mountHook(() =>
      usePermissionMatrixState({
        dynamicResources: DYNAMIC_RESOURCES,
        roleDetail,
        roles: [{ ...ROLES[0], code: 'MAJOR_HEAD', name: 'Chủ Nhiệm Ngành' }],
        selectedRoleCode: 'MAJOR_HEAD',
      }),
    );

    act(() => {
      hook.current.handleToggleAction('PROGRAM', 'UPDATE');
    });

    const savedAfterRemove =
      hook.current.getPendingSaves()[0]?.assignments.map((item) => item.permissionCode) ?? [];
    expect(savedAfterRemove).not.toContain('PROGRAM_UPDATE');
    expect(savedAfterRemove).not.toContain('PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR');
    hook.unmount();
  });
});
