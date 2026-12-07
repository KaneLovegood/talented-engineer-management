export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const RBAC_ACTIONS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'PROGRAM_CYCLE',
  'PROPOSAL',
  'COORDINATOR',
  'FACULTY',
  'MAJOR',
  'STUDENT',
  'SYSTEM_CONFIG',
  'SEO_CONFIG',
  'USER',
  'ROLE',
] as const;
export type RbacResource = (typeof RBAC_RESOURCES)[number];

export interface RoleItem {
  code: string;
  createdAt: string;
  description: string;
  isSystem: boolean;
  name: string;
  permissionCount: number;
  scopeType?: RbacScope | 'PROGRAM';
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
  scope: RbacScope;
  scopes?: RbacScope[];
}

export interface RoleDetail extends RoleItem {
  permissions: RolePermissionAssignment[];
}

export interface RoleMember {
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface RoleMembersResponse {
  items: RoleMember[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
  role: { code: string; name: string };
}

export interface CreateRoleInput {
  code: string;
  description?: string;
  name: string;
  preset?: 'EMPTY' | 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS';
  scopeType?: RbacScope;
}

export interface UpdateRoleInput {
  description?: string;
  name?: string;
  scopeType?: RbacScope;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface CloneRoleInput {
  description?: string;
  newCode: string;
  newName: string;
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
    permissionGrants?: string[];
    permissionRevocations?: string[];
    institutionalCode: string;
    majorCodes: string[];
    name: string;
    programIds: string[];
    role: string;
    status: string;
  };
}
