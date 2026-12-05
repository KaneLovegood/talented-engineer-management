// @vitest-environment jsdom
import { Shield } from 'lucide-react';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RbacScope, RoleDetail, RoleItem } from '../types/roles.types';
import { MobileRoleSwitcher } from './mobile-role-switcher';
import type { MatrixGroupItem } from './permission-matrix-meta';
import { PermissionMatrixMobileList } from './permission-matrix-mobile-list';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const sampleRoles: RoleItem[] = [
  {
    code: 'FACULTY_ADMINISTRATOR',
    createdAt: '2026-01-01T00:00:00.000Z',
    description: 'Quản trị nghiệp vụ trong phạm vi Khoa',
    isSystem: true,
    name: 'Giáo vụ Khoa',
    permissionCount: 8,
    scopeType: 'FACULTY',
    status: 'ACTIVE',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userCount: 2,
  },
  {
    code: 'MAJOR_HEAD',
    createdAt: '2026-01-01T00:00:00.000Z',
    description: 'Quản lý chương trình trong phạm vi Ngành',
    isSystem: true,
    name: 'Chủ Nhiệm Ngành',
    permissionCount: 28,
    scopeType: 'MAJOR',
    status: 'ACTIVE',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userCount: 1,
  },
];

const sampleRoleDetail: RoleDetail = {
  ...sampleRoles[0],
  permissions: [],
};

const sampleGroups: MatrixGroupItem[] = [
  {
    icon: Shield,
    id: 'org',
    label: 'Cơ cấu tổ chức',
    resources: [
      {
        actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
        description: 'Danh sách sinh viên theo khoa/ngành',
        label: 'Quản lý sinh viên',
        resource: 'STUDENT',
      },
    ],
  },
];

describe('Mobile Permission Matrix UI', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    document.body.style.overflow = '';
  });

  it('switches roles in 1 tap from the horizontal chip rail and opens the bottom sheet picker', () => {
    const onSelectRole = vi.fn();
    act(() => {
      root.render(
        createElement(MobileRoleSwitcher, {
          canCreateRole: true,
          canDeleteRole: false,
          canEditCurrentRole: true,
          dirtyRoleCodes: new Set(['MAJOR_HEAD']),
          isLoading: false,
          isOwnRole: false,
          onCloneRole: vi.fn(),
          onCreateRole: vi.fn(),
          onDeleteRole: vi.fn(),
          onEditRole: vi.fn(),
          onOpenMembers: vi.fn(),
          onScopeFilterChange: vi.fn(),
          onSelectRole,
          roleDetail: sampleRoleDetail,
          roles: sampleRoles,
          scopeFilter: 'ALL_ROLES',
          scopeTabs: [{ key: 'ALL_ROLES', label: 'Tất cả' }],
          selectedRoleCode: 'FACULTY_ADMINISTRATOR',
        }),
      );
    });

    const majorTab = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      (btn) => btn.textContent?.includes('Chủ Nhiệm Ngành'),
    );
    expect(majorTab).toBeDefined();
    act(() => {
      majorTab?.click();
    });
    expect(onSelectRole).toHaveBeenCalledWith('MAJOR_HEAD');

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
    expect(trigger).not.toBeNull();
    act(() => {
      trigger?.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Chọn vai trò (2)');
    expect(dialog?.textContent).toContain('Chưa lưu');
  });

  it('renders only available action pills, toggles permissions, and collapses groups', () => {
    const onToggleAction = vi.fn();
    const onRowSelectAll = vi.fn();
    const onRowDeselectAll = vi.fn();

    act(() => {
      root.render(
        createElement(PermissionMatrixMobileList, {
          canEditCurrentRole: true,
          filteredGroups: sampleGroups,
          isLoading: false,
          matrixState: new Map<string, RbacScope>([['STUDENT_READ', 'FACULTY']]),
          onRowDeselectAll,
          onRowSelectAll,
          onToggleAction,
          totalFilteredResources: 1,
        }),
      );
    });

    expect(container.textContent).toContain('1/4');
    const checkboxes = container.querySelectorAll<HTMLButtonElement>('[role="checkbox"]');
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes[0].getAttribute('aria-checked')).toBe('true');
    expect(checkboxes[1].getAttribute('aria-checked')).toBe('false');

    act(() => {
      checkboxes[1].click();
    });
    expect(onToggleAction).toHaveBeenCalledWith('STUDENT', 'CREATE');

    const selectAllBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Chọn tất cả quyền cho Quản lý sinh viên"]',
    );
    expect(selectAllBtn).not.toBeNull();
    act(() => {
      selectAllBtn?.click();
    });
    expect(onRowSelectAll).toHaveBeenCalledWith('STUDENT');

    const groupToggle = container.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
    expect(groupToggle).not.toBeNull();
    act(() => {
      groupToggle?.click();
    });
    expect(container.querySelectorAll('[role="checkbox"]')).toHaveLength(0);
  });
});
