export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const RBAC_ACTIONS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'APPLICATION',
  'CYCLE',
  'COORDINATOR',
  'USER',
  'ROLE',
  'FACULTY',
  'MAJOR',
  'REPORT',
] as const;
export type RbacResource = (typeof RBAC_RESOURCES)[number];

export interface RoleItem {
  code: string;
  createdAt: string;
  description: string;
  isSystem: boolean;
  name: string;
  permissionCount: number;
  scope?: RbacScope;
  status: 'ACTIVE' | 'INACTIVE';
  updatedAt: string;
  userCount: number;
}

export interface PermissionDefinition {
  action: RbacAction;
  code: string;
  description: string;
  name: string;
  resource: RbacResource;
}

export interface RolePermissionAssignment {
  permissionCode: string;
  scope?: RbacScope;
  scopes?: RbacScope[];
}

export interface RoleDetail extends RoleItem {
  permissions: RolePermissionAssignment[];
}

export interface CreateRoleInput {
  code: string;
  description?: string;
  name: string;
  preset?: 'EMPTY' | 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS';
  scope?: RbacScope;
}

export interface UpdateRoleInput {
  description?: string;
  name?: string;
  scope?: RbacScope;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface CloneRoleInput {
  description?: string;
  newCode: string;
  newName: string;
  scope?: RbacScope;
}

export interface EffectivePermissionItem {
  action: string;
  description: string;
  name: string;
  permissionCode: string;
  resource: string;
  scope: RbacScope;
  scopes?: RbacScope[];
}

export interface EffectivePermissionsResponse {
  permissions: EffectivePermissionItem[];
  role: {
    code: string;
    name: string;
  };
  user: {
    email: string;
    facultyCodes: string[];
    id: string;
    institutionalCode: string;
    majorCodes: string[];
    name: string;
    programIds: string[];
    role: string;
    status: string;
  };
}
